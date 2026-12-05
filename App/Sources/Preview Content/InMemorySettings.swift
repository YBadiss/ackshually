import Foundation
import Synchronization
import AckshuallyCore

/// Settings kept in memory (previews, unit tests).
final class InMemorySettings: AppSettings {
    private let demo: Mutex<Bool>
    private let stored: Mutex<(appearance: AppearanceSetting, developer: Bool, voice: VoiceEngine, admin: Bool)>
    let demoAnswer: Answer?
    let demoPace: Double

    init(demoAnswers: Bool = false, demoAnswer: Answer? = nil, demoPace: Double = 1, appearance: AppearanceSetting = .system,
         lastSessionDeveloper: Bool = false, voiceEngine: VoiceEngine = .dictation, lastSessionAdmin: Bool = false) {
        demo = Mutex(demoAnswers)
        stored = Mutex((appearance, lastSessionDeveloper, voiceEngine, lastSessionAdmin))
        self.demoAnswer = demoAnswer
        self.demoPace = demoPace
    }

    var demoAnswers: Bool {
        get { demo.withLock { $0 } }
        set { demo.withLock { $0 = newValue } }
    }

    var appearance: AppearanceSetting {
        get { stored.withLock { $0.appearance } }
        set { stored.withLock { $0.appearance = newValue } }
    }

    var voiceEngine: VoiceEngine {
        get { stored.withLock { $0.voice } }
        set { stored.withLock { $0.voice = newValue } }
    }

    var lastSessionDeveloper: Bool {
        get { stored.withLock { $0.developer } }
        set { stored.withLock { $0.developer = newValue } }
    }

    var lastSessionAdmin: Bool {
        get { stored.withLock { $0.admin } }
        set { stored.withLock { $0.admin = newValue } }
    }
}
