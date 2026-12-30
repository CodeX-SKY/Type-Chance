import UIKit
import WebKit
import CoreLocation
import UniformTypeIdentifiers
import UserNotifications

@main @MainActor final class App: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    var window: UIWindow?
    private var screen: JournalController? { window?.rootViewController as? JournalController }

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: nil, sessionRole: session.role)
        config.delegateClass = Scene.self
        return config
    }
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner,.sound])
    }
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let weekly = response.notification.request.identifier == "weekly"
        Task { @MainActor in
            if weekly { screen?.openWeekly() }
            completionHandler()
        }
    }
}

@MainActor final class Scene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var screen: JournalController? { window?.rootViewController as? JournalController }
    private var cover: UIView?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        self.window = window
        (UIApplication.shared.delegate as? App)?.window = window
        window.rootViewController = JournalController()
        window.makeKeyAndVisible()
        if options.notificationResponse?.notification.request.identifier == "weekly" { screen?.openWeekly() }
    }
    func sceneDidBecomeActive(_ scene: UIScene) {
        cover?.removeFromSuperview()
        cover = nil
        screen?.reports?.resume()
    }
    func sceneWillResignActive(_ scene: UIScene) {
        screen?.reports?.pause()
        guard let window, cover == nil else { return }
        let mask = UIView(frame: window.bounds)
        mask.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        mask.backgroundColor = .systemBackground
        window.addSubview(mask)
        cover = mask
    }
}

@MainActor final class JournalController: UIViewController, WKUIDelegate, WKNavigationDelegate,
    WKScriptMessageHandlerWithReply, @preconcurrency CLLocationManagerDelegate, UIDocumentPickerDelegate {
    private(set) var web: WKWebView!
    private(set) var reports: Reports?
    private var vault: Vault!
    private var google: Google!
    private var alerts: Reminders!
    private var file: URL!
    private var weekly = false
    private var dark = true
    private let gps = CLLocationManager()
    private var locating: CheckedContinuation<[Double], Error>?
    private var timeout: Timer?
    private var exportURL: URL?
    override var preferredStatusBarStyle: UIStatusBarStyle { dark ? .lightContent : .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(white: 0.04, alpha: 1)
        do {
            vault = try Vault.open()
            reports = try Reports(vault)
            alerts = try Reminders(vault)
            google = Google(vault, host: self)
            gps.delegate = self
            gps.desiredAccuracy = kCLLocationAccuracyKilometer
            guard let html = Bundle.main.url(forResource: "type_chance", withExtension: "html"),
                  let bridge = Bundle.main.url(forResource: "Bridge", withExtension: "js") else { throw Failure.invalid }
            file = html
            let configuration = WKWebViewConfiguration()
            configuration.websiteDataStore = .nonPersistent()
            let scripts = configuration.userContentController
            scripts.addScriptMessageHandler(self, contentWorld: .page, name: "deeds")
            scripts.addUserScript(WKUserScript(source: try String(contentsOf: bridge, encoding: .utf8),
                                              injectionTime: .atDocumentStart, forMainFrameOnly: true))
            web = WKWebView(frame: .zero, configuration: configuration)
            web.uiDelegate = self
            web.navigationDelegate = self
            web.scrollView.contentInsetAdjustmentBehavior = .never
            web.scrollView.keyboardDismissMode = .interactive
            web.isOpaque = false
            web.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(web)
            view.keyboardLayoutGuide.usesBottomSafeArea = false
            NSLayoutConstraint.activate([
                web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
                web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
                web.topAnchor.constraint(equalTo: view.topAnchor),
                web.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)
            ])
            web.loadFileURL(html, allowingReadAccessTo: html)
        } catch {
            let label = UILabel(frame: view.bounds.insetBy(dx: 24, dy: 0))
            label.textColor = .white
            label.numberOfLines = 0
            label.text = "Xotira ochilmadi. Yozuvlar almashtirilmadi. Telefonni qulfdan chiqarib, qayta urinib ko‘ring."
            view.addSubview(label)
        }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.loadFileURL(file, allowingReadAccessTo: file)
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if action.targetFrame?.isMainFrame == true && url == file { return decisionHandler(.allow) }
        if action.navigationType == .linkActivated, action.sourceFrame.isMainFrame,
           url.scheme == "https", ["github.com","t.me","apps.apple.com","codex-sky.github.io"].contains(url.host ?? "") {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }
    private func trusted(_ frame: WKFrameInfo) -> Bool {
        frame.isMainFrame && frame.request.url?.standardizedFileURL == file.standardizedFileURL
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        guard trusted(frame), prompt == "Deeds.v1", let raw = defaultText,
              let args = try? JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [Any]
        else { return completionHandler(nil) }
        completionHandler(try? local(args))
    }
    private func local(_ args: [Any]) throws -> String {
        switch args.first as? String {
        case "config":
            let store = config("AppStoreID")
            return try json(["drive":google.ready, "reminders":alerts.enabled,
                             "sharing":reports?.enabled ?? false, "reports":reports?.ready ?? false,
                             "storeID":Int(store) != nil ? store : ""] as Object)
        case "get":
            guard args.count == 2, let key = args[1] as? String else { throw Failure.invalid }
            return try vault.get("web." + key) ?? ""
        case "commit":
            guard args.count == 2, let values = args[1] as? Object else { throw Failure.invalid }
            try vault.transaction { try vault.writeWeb(values) }
        case "disconnect":
            let clear = args.last as? Bool == true
            if clear { try reports?.consent(false, "") }
            try vault.transaction {
                try vault.put("oauth", nil)
                for key in ["account","base","time","dirty"] + (clear ? ["state","owner"] : []) {
                    try vault.put("web." + key, nil)
                }
            }
            google.reset()
        default: throw Failure.invalid
        }
        return "ok"
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard trusted(frame), presentedViewController == nil else { return completionHandler(false) }
        let dialog = UIAlertController(title: "Deeds", message: message, preferredStyle: .alert)
        dialog.addAction(UIAlertAction(title: "Bekor qilish", style: .cancel) { _ in completionHandler(false) })
        dialog.addAction(UIAlertAction(title: "Davom etish", style: .default) { _ in completionHandler(true) })
        present(dialog, animated: true)
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard trusted(message.frameInfo), let args = message.body as? [Any] else { return replyHandler(nil,"Invalid") }
        Task {
            do { replyHandler(try await handle(args), nil) }
            catch { replyHandler(nil, "Unavailable") }
        }
    }
    private func handle(_ args: [Any]) async throws -> Any {
        guard let op = args.first as? String, let reports else { throw Failure.invalid }
        let flag = args.dropFirst().first as? Bool == true
        switch op {
        case "pulse":
            if flag { UINotificationFeedbackGenerator().notificationOccurred(.success) }
            else { UISelectionFeedbackGenerator().selectionChanged() }
        case "appearance":
            dark = flag
            view.backgroundColor = flag ? UIColor(white: 0.04, alpha: 1) : .white
            setNeedsStatusBarAppearanceUpdate()
        case "locate": return try await locate()
        case "reminders": return try await alerts.set(flag)
        case "schedule":
            guard let days = args.last as? [[String]] else { throw Failure.invalid }
            try await alerts.schedule(days)
        case "sharing":
            try reports.consent(flag, args.last as? String ?? "")
            return reports.enabled
        case "profile":
            if reports.enabled { try vault.put("label", args.last as? String) }
        case "admin": return try await reports.admin(args.last as? String ?? "")
        case "authorize": return try await google.authorize()
        case "link":
            guard args.count == 3, let mail = args[1] as? String, let values = args[2] as? Object
            else { throw Failure.invalid }
            try google.link(mail, values)
        case "drive": return try await google.drive(args)
        case "choose":
            guard args.count == 3, let heads = args[1] as? [String:String], presentedViewController == nil
            else { throw Failure.invalid }
            return await choose(heads, local: args.last as? Bool == true)
        case "export":
            guard args.count == 3, let raw = args[1] as? String else { throw Failure.invalid }
            try export(raw, share: args.last as? Bool == true)
        case "import":
            guard presentedViewController == nil else { throw Failure.invalid }
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.json], asCopy: true)
            picker.delegate = self
            present(picker, animated: true)
        default: throw Failure.invalid
        }
        return true
    }
    private func choose(_ heads: [String:String], local: Bool) async -> String {
        await withCheckedContinuation { result in
            let dialog = UIAlertController(title: "Qaysi nusxa saqlansin?", message: nil, preferredStyle: .alert)
            for (id,date) in heads.sorted(by: { $0.value > $1.value }) {
                dialog.addAction(UIAlertAction(title: "Drive · " + date, style: .default) { _ in result.resume(returning: id) })
            }
            if local {
                dialog.addAction(UIAlertAction(title: "Shu iPhone", style: .default) { _ in result.resume(returning: "local") })
            }
            dialog.addAction(UIAlertAction(title: "Keyinroq", style: .cancel) { _ in result.resume(returning: "") })
            present(dialog, animated: true)
        }
    }
    func openWeekly() {
        weekly = true
        if web?.isLoading == false { showWeekly() }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { showWeekly() }
    private func showWeekly() {
        guard weekly else { return }
        weekly = false
        web.evaluateJavaScript("if (!document.querySelector('dialog[open]')) window.openHistory?.()")
    }

    private func locate() async throws -> [Double] {
        guard locating == nil else { throw Failure.invalid }
        return try await withCheckedThrowingContinuation { continuation in
            locating = continuation
            timeout = Timer.scheduledTimer(withTimeInterval: 30, repeats: false) { [weak self] _ in
                Task { @MainActor in self?.finish(nil) }
            }
            if gps.authorizationStatus == .notDetermined { gps.requestWhenInUseAuthorization() }
            else { locationManagerDidChangeAuthorization(gps) }
        }
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard locating != nil else { return }
        switch manager.authorizationStatus {
        case .authorizedAlways,.authorizedWhenInUse: manager.requestLocation()
        case .notDetermined: break
        default: finish(nil)
        }
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        finish(locations.last)
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { finish(nil) }
    private func finish(_ location: CLLocation?) {
        timeout?.invalidate()
        gps.stopUpdatingLocation()
        if let coordinate = location?.coordinate { locating?.resume(returning: [coordinate.latitude,coordinate.longitude]) }
        else { locating?.resume(throwing: Failure.permission) }
        locating = nil
    }

    private func export(_ raw: String, share: Bool) throws {
        let data = Data(raw.utf8)
        guard presentedViewController == nil, data.count <= 16_000_000,
              let object = try JSONSerialization.jsonObject(with: data) as? Object,
              object["type"] as? Int == 1, ["iv","salt","data"].allSatisfy({ object[$0] is String })
        else { throw Failure.invalid }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("Deeds-\(UUID()).json")
        try data.write(to: url, options: [.atomic,.completeFileProtection])
        if share {
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = view
            sheet.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: url) }
            present(sheet, animated: true)
        } else {
            exportURL = url
            let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
            picker.delegate = self
            present(picker, animated: true)
        }
    }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        if let url = exportURL { try? FileManager.default.removeItem(at: url) }
        exportURL = nil
    }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        if exportURL != nil { return documentPickerWasCancelled(controller) }
        guard let url = urls.first else { return }
        do {
            let handle = try FileHandle(forReadingFrom: url)
            defer { try? handle.close() }
            guard let data = try handle.read(upToCount: 16_000_001), data.count <= 16_000_000,
                  let raw = String(data: data, encoding: .utf8),
                  let object = try JSONSerialization.jsonObject(with: data) as? Object,
                  object["type"] as? Int == 1 else { throw Failure.invalid }
            web.callAsyncJavaScript("await loadBackup(raw)", arguments: ["raw": raw], in: nil, in: .page, completionHandler: nil)
        } catch { web.evaluateJavaScript("toast('Parolli JSON faylini tekshiring. Limit 16 MB.')") }
    }
}
