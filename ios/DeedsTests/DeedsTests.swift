import XCTest
import WebKit
import CryptoKit
import UserNotifications
@testable import Deeds

final class DeedsTests: XCTestCase {
    struct Key: VaultKeyProvider {
        let key = SymmetricKey(size: .bits256)
        func unlock(create: Bool) throws -> SymmetricKey { key }
    }
    @MainActor func testEncryptedArchiveRollbackAndWrongKey() async throws {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: url) }
        let key = Key()
        let vault = try Vault(url: url, provider: key)
        try vault.put("day", "Shaxsiy qayd")
        XCTAssertThrowsError(try vault.transaction {
            try vault.put("day", nil)
            throw Failure.invalid
        })
        XCTAssertEqual(try Vault(url: url, provider: key).get("day"), "Shaxsiy qayd")
        XCTAssertThrowsError(try Vault(url: url, provider: Key()))
        XCTAssertNil(try Data(contentsOf: url).range(of: Data("Shaxsiy qayd".utf8)))
    }

    @MainActor func testScheduleAndDrive() async throws {
        let start = ISO8601DateFormatter().date(from: "2026-01-01T00:00:00Z")!
        let plan = try Reminders.plan([["2026-01-01","04:30","20:45"]], now: start)
        XCTAssertEqual(plan.count, 2)
        XCTAssertTrue(plan[0].trigger!.repeats)
        let parts = (plan[1].trigger as? UNCalendarNotificationTrigger)?.dateComponents
        XCTAssertEqual(parts?.hour, 20)
        XCTAssertEqual(parts?.timeZone?.identifier, "Asia/Tashkent")
        let root: Object = ["id":"first", "appProperties":["format":"1"]]
        let a: Object = ["id":"a", "appProperties":["parent0":"first"]]
        let b: Object = ["id":"b", "appProperties":["parent0":"first"]]
        XCTAssertEqual(try Google.heads([root,a,b]).keys.sorted(), ["a","b"])
        XCTAssertFalse(Google.valid("../bad"))
    }

    @MainActor func testBundledJournalAndWebCrypto() async throws {
        let app = try XCTUnwrap(UIApplication.shared.delegate as? App)
        let controller = try XCTUnwrap(app.window?.rootViewController as? JournalController)
        let web = try XCTUnwrap(controller.web)
        for _ in 0..<120 {
            if (try? await web.evaluateJavaScript("document.querySelectorAll('#nav button').length") as? Int) == 5 { break }
            try await Task.sleep(nanoseconds: 150_000_000)
        }
        let script = """
            if (!native.ios || !crypto.subtle || !crypto.randomUUID) return "environment";
            if (document.querySelectorAll('#nav button').length !== 5) return "navigation";
            const data = JSON.stringify([{text:'Sinov',date:date(-10),cat:'Duo'}]);
            const id = native.archiveWrite(data);
            if (native.archiveRead(id) !== data) return "archive";
            native.archiveDelete(id);
            for(let i=0;i<6;i++) go(i);
            go(4);
            if (document.body.innerText.includes("APK")) return "settings";
            const salt=rnd(16), iv=rnd(12), k=await derive("sinov-parol",salt);
            const bytes=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,enc.encode(data));
            const result=await crypto.subtle.decrypt({name:"AES-GCM",iv},k,bytes);
            return new TextDecoder().decode(result) === data ? "ok" : "backup";
            """
        // The completion-based WebKit overload returns Void. Check the resolved JS value.
        let value: String = try await withCheckedThrowingContinuation { continuation in
            web.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { result in
                switch result {
                case .success(let answer): continuation.resume(returning: String(describing: answer))
                case .failure(let error): continuation.resume(throwing: error)
                }
            }
        }
        XCTAssertEqual(value, "ok")
    }
}
