import Foundation

/// The credential in use, for Settings ("Answers by …").
enum ActiveCredential: Equatable, Sendable {
    /// App Attest on this device (a bundled token, if any, is only its rollout fallback).
    case appAttest
    case bundledToken, tokenOverride, none
}
