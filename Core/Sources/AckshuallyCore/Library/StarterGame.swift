import Foundation

/// Chess, which the server puts in a new account (`Server/src/starter.ts`): the same id in every one.
public enum StarterGame {
    public static let id = "c4e55000-0000-4000-8000-000000000001"
}

extension LibraryEntry {
    public var isStarter: Bool { id == StarterGame.id }
}
