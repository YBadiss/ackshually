import Foundation

/// The credential in use, for Settings ("Answers by …").
enum ActiveCredential: Equatable, Sendable {
    /// The account this device is signed in to.
    case account
    /// Debug builds: the developer token built in, or one saved in Settings → Developer.
    case devToken, tokenOverride, none
}
