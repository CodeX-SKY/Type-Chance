import Foundation

// The existing Firebase endpoint owns administrator authorization and Telegram.
// Only cumulative foreground time and the consented identity fields leave the app.
@MainActor final class Reports {
    private let vault: Vault
    private let key = config("FirebaseKey")
    private let url = config("ReportURL")
    var ready: Bool { key.count >= 12 && url.hasPrefix("https://") }
    private(set) var enabled = false
    private var generation = 0
    private var timer: Timer?
    private var since: Date?
    private var uploading = false
    private var first: String
    private var usage = [String:Int]()
    private let formatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "Asia/Tashkent")
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    init(_ vault: Vault) throws {
        self.vault = vault
        first = ""
        first = try vault.get("first") ?? formatter.string(from: Date())
        try vault.put("first", first)
        enabled = try vault.get("share") == "1" && ready
        if let raw = try vault.get("usage") {
            usage = try JSONDecoder().decode([String:Int].self, from: Data(raw.utf8))
        }
    }
    func consent(_ on: Bool, _ name: String) throws {
        enabled = false
        generation += 1
        since = nil
        timer?.invalidate()
        usage = [:]
        try vault.transaction {
            try vault.put("share", on && ready ? "1" : nil)
            try vault.put("label", on && ready ? name : nil)
            try vault.put("usage", nil)
            if !on { try vault.put("firebase", nil) }
        }
        enabled = on && ready
        if enabled { resume() }
    }
    func resume() {
        guard enabled, since == nil else { return }
        since = Date()
        timer = Timer.scheduledTimer(withTimeInterval: 300, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.record() }
        }
        record()
    }
    func pause() {
        timer?.invalidate()
        record()
        since = nil
    }
    private func record() {
        guard enabled, var start = since else { return }
        let now = Date()
        since = now
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = formatter.timeZone
        start = max(start, now.addingTimeInterval(-86400))
        while start < now {
            let end = min(now, calendar.startOfDay(for: start).addingTimeInterval(86400))
            let day = formatter.string(from: start)
            usage[day] = min(86400000, (usage[day] ?? 0) + Int(end.timeIntervalSince(start)*1000))
            start = end
        }
        try? vault.put("usage", json(usage))
        Task { try? await flush() }
    }
    private func post(_ object: Object, _ epoch: Int) async throws -> Object {
        guard ready, generation == epoch else { throw Failure.stale }
        let refresh = try vault.get("firebase")
        let response: Object
        if let refresh {
            response = try await request("https://securetoken.googleapis.com/v1/token?key=" + key,
                body: form(["grant_type":"refresh_token", "refresh_token":refresh]))
        } else {
            response = try await request("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + key,
                                         body: "{\"returnSecureToken\":true}", type: "application/json")
        }
        guard epoch == generation,
              let token = response[refresh == nil ? "idToken":"id_token"] as? String,
              let next = response[refresh == nil ? "refreshToken":"refresh_token"] as? String
        else { throw Failure.stale }
        try vault.put("firebase", next)
        return try await request(url, token: token, body: json(object), type: "application/json")
    }
    private func flush() async throws {
        guard enabled, !uploading else { return }
        uploading = true
        defer { uploading = false }
        let today = formatter.string(from: Date())
        var batch = Dictionary(uniqueKeysWithValues: usage.sorted { $0.key < $1.key }.prefix(29).map { ($0.key,$0.value) })
        batch[today] = usage[today] ?? 0
        let epoch = generation
        let body: Object = ["action":"activity", "usage":batch, "first":first,
                            "email":try vault.get("web.account") ?? "", "name":try vault.get("label") ?? ""]
        let result = try await post(body, epoch)
        guard enabled, epoch == generation, result["ok"] as? Bool == true else { return }
        for (day,total) in batch where day != today && usage[day] == total { usage[day] = nil }
        try vault.put("usage", json(usage))
    }
    func admin(_ pin: String) async throws -> String {
        guard pin.range(of: "^[0-9]{6,12}$", options: .regularExpression) != nil else { throw Failure.invalid }
        let epoch = generation
        let result = try await post(["action":"admin","pin":pin], epoch)
        guard epoch == generation, let text = result["report"] as? String else { throw Failure.permission }
        return text
    }
}
