import Foundation
import CryptoKit
import Security
import SQLite3

enum Failure: Error { case storage, invalid, offline, stale, permission }

// A future biometric gate can authenticate before opening a vault and invalidate it on lock.
protocol VaultKeyProvider {
    func unlock(create: Bool) throws -> SymmetricKey
}

struct DeviceKey: VaultKeyProvider {
    func unlock(create: Bool) throws -> SymmetricKey {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Bundle.main.bundleIdentifier! + ".vault",
            kSecAttrAccount as String: "aes-v1"
        ]
        var result: CFTypeRef?
        var lookup = query
        lookup[kSecReturnData as String] = true
        let status = SecItemCopyMatching(lookup as CFDictionary, &result)
        if status == errSecSuccess, let bytes = result as? Data, bytes.count == 32 {
            return SymmetricKey(data: bytes)
        }
        guard create, status == errSecItemNotFound else { throw Failure.storage }
        let key = SymmetricKey(size: .bits256)
        var item = query
        item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        item[kSecValueData as String] = key.withUnsafeBytes { Data($0) }
        guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else { throw Failure.storage }
        return key
    }
}

// Only accessed on the main actor. Record names are keyed hashes, including archive IDs.
@MainActor final class Vault {
    private let db: OpaquePointer
    private let key: SymmetricKey

    static func open() throws -> Vault {
        let files = FileManager.default
        var folder = try files.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                   appropriateFor: nil, create: true).appendingPathComponent("Deeds")
        try files.createDirectory(at: folder, withIntermediateDirectories: true,
                                  attributes: [.protectionKey: FileProtectionType.complete])
        var options = URLResourceValues()
        options.isExcludedFromBackup = true
        try folder.setResourceValues(options)
        return try Vault(url: folder.appendingPathComponent("journal.sqlite"), provider: DeviceKey())
    }

    init(url: URL, provider: VaultKeyProvider) throws {
        let new = !FileManager.default.fileExists(atPath: url.path)
        key = try provider.unlock(create: new)
        var handle: OpaquePointer?
        guard sqlite3_open(url.path, &handle) == SQLITE_OK, let opened = handle else {
            sqlite3_close(handle)
            throw Failure.storage
        }
        db = opened
        if new {
            try transaction {
                try execute("CREATE TABLE records (id TEXT PRIMARY KEY, body TEXT NOT NULL)")
                try put("check", "Deeds-v1")
            }
        }
        guard try get("check") == "Deeds-v1" else { throw Failure.storage }
    }
    deinit { sqlite3_close(db) }

    private func execute(_ sql: String) throws {
        guard sqlite3_exec(db, sql, nil, nil, nil) == SQLITE_OK else { throw Failure.storage }
    }
    func transaction(_ action: () throws -> Void) throws {
        try execute("BEGIN IMMEDIATE")
        do {
            try action()
            try execute("COMMIT")
        } catch {
            try? execute("ROLLBACK")
            throw error
        }
    }
    private func query(_ sql: String, _ params: [String]) throws -> String? {
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else { throw Failure.storage }
        defer { sqlite3_finalize(stmt) }
        for (i, text) in params.enumerated() {
            guard sqlite3_bind_text(stmt, Int32(i + 1), text, -1,
                                    unsafeBitCast(-1, to: sqlite3_destructor_type.self)) == SQLITE_OK
            else { throw Failure.storage }
        }
        switch sqlite3_step(stmt) {
        case SQLITE_DONE: return nil
        case SQLITE_ROW:
            guard let text = sqlite3_column_text(stmt, 0) else { throw Failure.storage }
            return String(cString: text)
        default: throw Failure.storage
        }
    }
    private func id(_ name: String) -> String {
        Data(HMAC<SHA256>.authenticationCode(for: Data(name.utf8), using: key)).base64EncodedString()
    }
    func get(_ name: String) throws -> String? {
        guard let raw = try query("SELECT body FROM records WHERE id=?", [id(name)]) else { return nil }
        guard let data = Data(base64Encoded: raw) else { throw Failure.storage }
        let bytes = try AES.GCM.open(AES.GCM.SealedBox(combined: data), using: key,
                                     authenticating: Data(name.utf8))
        guard let text = String(data: bytes, encoding: .utf8) else { throw Failure.storage }
        return text
    }
    func put(_ name: String, _ text: String?) throws {
        guard let text else {
            _ = try query("DELETE FROM records WHERE id=?", [id(name)])
            return
        }
        let box = try AES.GCM.seal(Data(text.utf8), using: key, authenticating: Data(name.utf8))
        guard let data = box.combined else { throw Failure.storage }
        _ = try query("INSERT OR REPLACE INTO records VALUES (?,?)", [id(name), data.base64EncodedString()])
    }
}
