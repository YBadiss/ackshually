import Foundation

/// Which cap Settings › Admin opens in a `CapEditor` (value-based navigation, `SettingsView`).
enum AdminEdit: Hashable {
    case total
    case defaultCap
    /// A device's (or developer token's) label and cap, by subject.
    case subject(String)
}
