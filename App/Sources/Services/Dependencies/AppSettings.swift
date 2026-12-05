import Foundation
import AckshuallyCore

/// User settings and the answer-related launch flags. Live: `UserDefaultsSettings` (Settings' toggle and the
/// launch arguments, which land in UserDefaults' argument domain); previews and tests: `InMemorySettings`.
protocol AppSettings: Sendable {
    /// Settings → Demo Answers, or `-demo YES`: the scripted demo even when a credential is set up.
    var demoAnswers: Bool { get nonmutating set }
    /// Settings → Appearance (System when never set).
    var appearance: AppearanceSetting { get nonmutating set }
    /// Settings → Voice Engine (developers; read through `VoiceEngine.chosen(by:)`).
    var voiceEngine: VoiceEngine { get nonmutating set }
    /// The server's developer flag from the last session exchange (`DEVELOPER_SUBJECTS`), kept so Settings has
    /// its shape at launch, before any exchange.
    var lastSessionDeveloper: Bool { get nonmutating set }
    /// The server's admin flag from the last session exchange (`ADMIN_SUBJECTS`): Settings shows Admin.
    var lastSessionAdmin: Bool { get nonmutating set }
    /// `-demoAnswer /abs/a.json`: the scripted answer the demo streams (spec §4 contract).
    var demoAnswer: Answer? { get }
    /// `-demoPace N`: stretch the demo stream's delays (0 = instant).
    var demoPace: Double { get }
}

extension AppSettings {
    /// Keeps a session's flags (each exchange: `ServerSessions`).
    func keep(_ session: Session) {
        lastSessionDeveloper = session.developer
        lastSessionAdmin = session.admin
    }
}

struct UserDefaultsSettings: AppSettings {
    private var defaults: UserDefaults { .standard }

    var demoAnswers: Bool {
        get { defaults.bool(forKey: "demo") }
        nonmutating set { defaults.set(newValue, forKey: "demo") }
    }

    var appearance: AppearanceSetting {
        get { defaults.string(forKey: "appearance").flatMap(AppearanceSetting.init(rawValue:)) ?? .system }
        nonmutating set { defaults.set(newValue.rawValue, forKey: "appearance") }
    }

    var voiceEngine: VoiceEngine {
        get { defaults.string(forKey: "voiceEngine").flatMap(VoiceEngine.init(rawValue:)) ?? .dictation }
        nonmutating set { defaults.set(newValue.rawValue, forKey: "voiceEngine") }
    }

    var lastSessionDeveloper: Bool {
        get { defaults.bool(forKey: "sessionDeveloper") }
        nonmutating set { defaults.set(newValue, forKey: "sessionDeveloper") }
    }

    var lastSessionAdmin: Bool {
        get { defaults.bool(forKey: "sessionAdmin") }
        nonmutating set { defaults.set(newValue, forKey: "sessionAdmin") }
    }

    var demoAnswer: Answer? { defaults.string(forKey: "demoAnswer").flatMap(DemoProvider.answer(fromFile:)) }

    var demoPace: Double { (defaults.object(forKey: "demoPace") as? String).flatMap(Double.init) ?? 1 }
}
