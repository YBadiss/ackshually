import Foundation

/// Which build this is, for the Settings footer: "Version 0.3.0 (42) · abc1234 · 28 Nov". The version and build
/// number come from Info.plist; the commit and the build date are build settings that the TestFlight workflow sets
/// (`ACKSHUALLY_COMMIT`, `ACKSHUALLY_BUILD_DATE`); local builds say "dev" and have no date.
struct BuildInfo: Equatable, Sendable {
    var version: String
    var build: String
    var commit: String
    var date: Date?

    /// Reads `CFBundleShortVersionString`, `CFBundleVersion`, `AckshuallyCommit` and `AckshuallyBuildDate`
    /// (yyyy-MM-dd, UTC).
    init(info: [String: Any]) {
        let string = { (key: String) in (info[key] as? String)?.trimmingCharacters(in: .whitespaces) ?? "" }
        version = string("CFBundleShortVersionString")
        build = string("CFBundleVersion")
        commit = string("AckshuallyCommit").isEmpty ? "dev" : string("AckshuallyCommit")
        date = Self.parseDay(string("AckshuallyBuildDate"))
    }

    init(version: String, build: String, commit: String, date: Date?) {
        self.version = version
        self.build = build
        self.commit = commit
        self.date = date
    }

    static let current = BuildInfo(info: Bundle.main.infoDictionary ?? [:])

    /// "Version 0.3.0 (42) · abc1234 · 28 Nov"; parts that are missing are left out.
    func text(locale: Locale = .current) -> String {
        let versionText = build.isEmpty ? version : "\(version) (\(build))"
        var parts = [String(localized: "Version \(versionText)"), commit]
        if let date {
            var style = Date.FormatStyle(date: .omitted, time: .omitted, locale: locale, timeZone: TimeZone(identifier: "UTC")!)
            style = style.day().month(.abbreviated)
            parts.append(date.formatted(style))
        }
        return parts.joined(separator: " · ")
    }

    private static func parseDay(_ s: String) -> Date? {
        guard !s.isEmpty else { return nil }
        let strategy = Date.ISO8601FormatStyle(dateSeparator: .dash, timeZone: TimeZone(identifier: "UTC")!).year().month().day()
        return try? Date(s, strategy: strategy)
    }
}
