import UIKit
import AuthenticationServices
import CryptoKit

typealias Object = [String: Any]
func config(_ key: String) -> String {
    Bundle.main.object(forInfoDictionaryKey: key) as? String ?? ""
}
func json(_ value: Any) throws -> String {
    String(decoding: try JSONSerialization.data(withJSONObject: value), as: UTF8.self)
}
func form(_ items: [String:String]) -> String {
    let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-._~"))
    return items.map { $0.key + "=" + $0.value.addingPercentEncoding(withAllowedCharacters: allowed)! }
        .joined(separator: "&")
}
private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
}
private let session = URLSession(configuration: .ephemeral, delegate: NoRedirect(), delegateQueue: nil)
func request(_ path: String, token: String? = nil, body: String? = nil,
             type: String = "application/x-www-form-urlencoded") async throws -> Object {
    guard let url = URL(string: path), url.scheme == "https" else { throw Failure.invalid }
    var req = URLRequest(url: url, timeoutInterval: 35)
    if let token { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    if let body {
        req.httpMethod = "POST"
        req.httpBody = Data(body.utf8)
        req.setValue(type, forHTTPHeaderField: "Content-Type")
    }
    let (data, response) = try await session.data(for: req)
    guard (response as? HTTPURLResponse)?.statusCode == 200, data.count <= 16_000_000,
          let result = try JSONSerialization.jsonObject(with: data) as? Object else { throw Failure.offline }
    return result
}

@MainActor final class Google: NSObject, ASWebAuthenticationPresentationContextProviding {
    private let vault: Vault
    private unowned let host: UIViewController
    private var auth: ASWebAuthenticationSession?
    private var pending: (mail: String, refresh: String)?
    private var access: (mail: String, token: String, expires: Date)?
    private let client = config("GoogleClient")
    var ready: Bool { client.hasSuffix(".apps.googleusercontent.com") }
    private let files = "https://www.googleapis.com/drive/v3/files"
    private let endpoint = "https://oauth2.googleapis.com/token"

    init(_ vault: Vault, host: UIViewController) {
        self.vault = vault
        self.host = host
    }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        host.view.window!
    }

    func authorize() async throws -> String {
        guard ready, auth == nil else { throw Failure.invalid }
        pending = nil
        let scheme = client.split(separator: ".").reversed().joined(separator: ".")
        let redirect = scheme + ":/oauthredirect"
        let state = UUID().uuidString
        let verifier = UUID().uuidString + UUID().uuidString
        let challenge = Data(SHA256.hash(data: Data(verifier.utf8))).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        let params = form(["client_id":client, "redirect_uri":redirect, "response_type":"code",
                           "scope":"openid email https://www.googleapis.com/auth/drive.appdata",
                           "prompt":"select_account consent", "state":state,
                           "code_challenge_method":"S256", "code_challenge":challenge])
        let url = URL(string: "https://accounts.google.com/o/oauth2/v2/auth?" + params)!
        defer { auth = nil }
        let callback: URL = try await withCheckedThrowingContinuation { continuation in
            let dialog = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { url, _ in
                if let url { continuation.resume(returning: url) }
                else { continuation.resume(throwing: Failure.permission) }
            }
            dialog.presentationContextProvider = self
            auth = dialog
            if !dialog.start() { continuation.resume(throwing: Failure.permission) }
        }
        let query = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems
        guard callback.path == "/oauthredirect", query?.first(where: { $0.name == "state" })?.value == state,
              let code = query?.first(where: { $0.name == "code" })?.value else { throw Failure.permission }
        let tokens = try await request(endpoint, body: form(["client_id":client,"code":code,
            "code_verifier":verifier,"redirect_uri":redirect,"grant_type":"authorization_code"]))
        guard let token = tokens["access_token"] as? String, let refresh = tokens["refresh_token"] as? String
        else { throw Failure.permission }
        let user = try await request("https://openidconnect.googleapis.com/v1/userinfo", token: token)
        guard let email = user["email"] as? String, user["email_verified"] as? Bool == true
        else { throw Failure.permission }
        pending = (email.lowercased(), refresh)
        return email.lowercased()
    }
    func link(_ mail: String, _ values: Object) throws {
        guard let pending, pending.mail == mail, values["account"] as? String == mail,
              values["owner"] as? String == mail else { throw Failure.permission }
        try vault.transaction {
            try vault.put("oauth", pending.refresh)
            try vault.writeWeb(values)
        }
        reset()
    }
    func reset() { pending = nil; access = nil }

    private func bearer(_ mail: String) async throws -> String {
        guard try vault.get("web.account") == mail, let refresh = try vault.get("oauth")
        else { throw Failure.permission }
        if let access, access.mail == mail, access.expires > Date() { return access.token }
        let tokens = try await request(endpoint, body: form(["client_id":client,"refresh_token":refresh,
                                                             "grant_type":"refresh_token"]))
        guard let token = tokens["access_token"] as? String, try vault.get("oauth") == refresh else { throw Failure.stale }
        access = (mail,token,Date().addingTimeInterval(3200))
        return token
    }

    static func valid(_ id: String) -> Bool {
        !id.isEmpty && id.utf8.count < 256 && id.range(of: "[^a-zA-Z0-9_-]", options: .regularExpression) == nil
    }
    static func heads(_ files: [Object]) throws -> [String:String] {
        var all = [String:String](), parents = Set<String>()
        for file in files {
            guard let id = file["id"] as? String, valid(id),
                  let properties = file["appProperties"] as? [String:String] else { throw Failure.invalid }
            all[id] = file["createdTime"] as? String ?? id
            for (key, value) in properties where key.hasPrefix("parent") { parents.insert(value) }
        }
        let result = all.filter { !parents.contains($0.key) }
        if !all.isEmpty && result.isEmpty { throw Failure.invalid }
        return result
    }
    func drive(_ args: [Any]) async throws -> Any {
        guard args.count >= 3, let mail = args[1] as? String, let op = args[2] as? String else { throw Failure.invalid }
        let token = try await bearer(mail)
        let name = "type-chance-v1.json"
        switch op {
        case "heads":
            var list = [Object]()
            var query = ["spaces":"appDataFolder","q":"trashed = false and name = '\(name)'",
                         "fields":"nextPageToken,incompleteSearch,files(id,createdTime,appProperties)", "pageSize":"100"]
            repeat {
                let page = try await request(files + "?" + form(query), token: token)
                guard page["incompleteSearch"] as? Bool != true, let items = page["files"] as? [Object]
                else { throw Failure.invalid }
                list += items
                query["pageToken"] = page["nextPageToken"] as? String
            } while query["pageToken"] != nil
            return try Self.heads(list)
        case "download":
            guard args.count == 4, let id = args[3] as? String, Self.valid(id) else { throw Failure.invalid }
            return try await request(files + "/" + id + "?alt=media", token: token)
        case "publish", "day":
            guard args.count >= 4, let payload = args[3] as? Object else { throw Failure.invalid }
            var metadata: Object = ["name":"journal-\(UUID()).json", "parents":["appDataFolder"]]
            if op == "publish" {
                guard args.count == 5, let parents = args[4] as? [String], parents.allSatisfy(Self.valid)
                else { throw Failure.invalid }
                var props = ["format":"2"]
                for (i,id) in parents.enumerated() { props["parent\(i)"] = id }
                metadata["appProperties"] = props
                metadata["name"] = name
            }
            let raw = try json(payload)
            guard raw.utf8.count <= 16_000_000 else { throw Failure.invalid }
            let boundary = UUID().uuidString
            let part = "--\(boundary)\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"
            let body = try part + json(metadata) + "\r\n" + part + raw + "\r\n--\(boundary)--\r\n"
            let result = try await request("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
                                           token: token, body: body, type: "multipart/related; boundary=" + boundary)
            guard let id = result["id"] as? String, Self.valid(id) else { throw Failure.invalid }
            return id
        default: throw Failure.invalid
        }
    }
}

extension Vault {
    func writeWeb(_ values: Object) throws {
        for (key, value) in values {
            guard value is NSNull || value is String else { throw Failure.invalid }
            try put("web." + key, value as? String)
        }
    }
}
