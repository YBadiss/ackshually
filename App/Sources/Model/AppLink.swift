import Foundation

/// A link that opens the app: `ackshually://signin/<pass>`, from the website's Open ackshually button.
enum AppLink: Equatable {
    /// Signs in once, within minutes of the tap.
    case signIn(pass: String)

    static let scheme = "ackshually"

    init?(_ url: URL) {
        guard url.scheme?.lowercased() == Self.scheme, url.host() == "signin" else { return nil }
        let pass = url.lastPathComponent
        guard url.pathComponents.count == 2, !pass.isEmpty else { return nil }
        self = .signIn(pass: pass)
    }
}
