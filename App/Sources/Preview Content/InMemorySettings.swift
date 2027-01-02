import Foundation
import Synchronization
import AckshuallyCore

/// Settings kept in memory (previews, unit tests).
final class InMemorySettings: AppSettings {
    let demoAnswers: Bool
    private let stored: Mutex<AppearanceSetting>
    private let mode = Mutex(GameMode.talk)
    let demoAnswer: Answer?
    let demoPace: Double

    init(demoAnswers: Bool = false, demoAnswer: Answer? = nil, demoPace: Double = 1, appearance: AppearanceSetting = .system) {
        self.demoAnswers = demoAnswers
        stored = Mutex(appearance)
        self.demoAnswer = demoAnswer
        self.demoPace = demoPace
    }

    var gameMode: GameMode {
        get { mode.withLock { $0 } }
        set { mode.withLock { $0 = newValue } }
    }

    var appearance: AppearanceSetting {
        get { stored.withLock { $0 } }
        set { stored.withLock { $0 = newValue } }
    }
}
