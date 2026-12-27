import Foundation
import Synchronization
import AckshuallyCore

/// Settings kept in memory (previews, unit tests).
final class InMemorySettings: AppSettings {
    let demoAnswers: Bool
    private let stored: Mutex<(appearance: AppearanceSetting, admin: Bool)>
    let demoAnswer: Answer?
    let demoPace: Double

    init(demoAnswers: Bool = false, demoAnswer: Answer? = nil, demoPace: Double = 1, appearance: AppearanceSetting = .system,
         lastSessionAdmin: Bool = false) {
        self.demoAnswers = demoAnswers
        stored = Mutex((appearance, lastSessionAdmin))
        self.demoAnswer = demoAnswer
        self.demoPace = demoPace
    }

    var appearance: AppearanceSetting {
        get { stored.withLock { $0.appearance } }
        set { stored.withLock { $0.appearance = newValue } }
    }

    var lastSessionAdmin: Bool {
        get { stored.withLock { $0.admin } }
        set { stored.withLock { $0.admin = newValue } }
    }
}
