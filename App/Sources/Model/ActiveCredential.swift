import Foundation

/// The credential in use, for Settings ("Answers by …").
enum ActiveCredential: Equatable, Sendable {
    /// App Attest on this device.
    case appAttest
    /// Debug builds: the developer token built in, or one saved in Settings → Developer.
    case devToken, tokenOverride, none
}
