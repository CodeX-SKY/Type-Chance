import UserNotifications

@MainActor final class Reminders {
    private let center = UNUserNotificationCenter.current()
    private let vault: Vault
    private var generation = 0
    private(set) var enabled: Bool

    init(_ vault: Vault) throws {
        self.vault = vault
        enabled = try vault.get("reminders") == "1"
    }
    func set(_ on: Bool) async throws -> Bool {
        generation += 1
        let epoch = generation
        var allow = false
        if on { allow = try await center.requestAuthorization(options: [.alert, .sound]) }
        guard epoch == generation else { return enabled }
        try vault.put("reminders", allow ? "1":nil)
        enabled = allow
        if !allow {
            center.removeAllPendingNotificationRequests()
            center.removeAllDeliveredNotifications()
        }
        return allow
    }
    static func plan(_ rows: [[String]], now: Date) throws -> [UNNotificationRequest] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Tashkent")!
        func make(_ id: String, _ title: String, _ parts: DateComponents, weekly: Bool = false) -> UNNotificationRequest {
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = weekly ? "Haftalik natijalarni ko‘ring." : title + " vaqti kirdi."
            content.sound = .default
            let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: weekly)
            return UNNotificationRequest(identifier: id, content: content, trigger: trigger)
        }
        let sunday = DateComponents(calendar: calendar, timeZone: calendar.timeZone, hour: 21, minute: 0, weekday: 1)
        var requests = [make("weekly", "Haftalik tahlil", sunday, weekly: true)]
        let parser = ISO8601DateFormatter()
        for row in rows.prefix(30) {
            guard row.count == 3 else { throw Failure.invalid }
            for index in 1...2 {
                guard let date = parser.date(from: row[0]+"T"+row[index]+":00+05:00") else { throw Failure.invalid }
                guard date > now else { continue }
                let parts = calendar.dateComponents([.calendar,.timeZone,.year,.month,.day,.hour,.minute], from: date)
                requests.append(make("\(row[0])-\(index)", index == 1 ? "Bomdod":"Xufton", parts))
            }
        }
        return requests
    }
    func schedule(_ rows: [[String]]) async throws {
        guard enabled else { return }
        let requests = try Self.plan(rows, now: Date())
        generation += 1
        let epoch = generation
        center.removeAllPendingNotificationRequests()
        for request in requests {
            guard generation == epoch else { return }
            try await center.add(request)
        }
    }
}
