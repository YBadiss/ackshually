import Foundation
import AckshuallyCore

/// User settings and the answer-related launch flags. Live: `UserDefaultsSettings` (Settings and the
/// launch arguments, which land in UserDefaults' argument domain); previews and tests: `InMemorySettings`.
protocol AppSettings: Sendable {
    /// `-demo YES`: the scripted demo even when a credential is set up. Debug builds.
    var demoAnswers: Bool { get }
    /// Settings → Appearance (System when never set).
    var appearance: AppearanceSetting { get nonmutating set }
    /// How a game was asked about last (Talk when never set): the next one opens that way.
    var gameMode: GameMode { get nonmutating set }
    /// `-demoAnswer /abs/a.json`: the scripted answer the demo streams (spec §4 contract).
    var demoAnswer: Answer? { get }
    /// `-demoPace N`: stretch the demo stream's delays (0 = instant).
    var demoPace: Double { get }
}

struct UserDefaultsSettings: AppSettings {
    private var defaults: UserDefaults { .standard }

    var demoAnswers: Bool { SettingsSection.isDebugBuild && defaults.bool(forKey: "demo") }

    var appearance: AppearanceSetting {
        get { defaults.string(forKey: "appearance").flatMap(AppearanceSetting.init(rawValue:)) ?? .system }
        nonmutating set { defaults.set(newValue.rawValue, forKey: "appearance") }
    }

    var gameMode: GameMode {
        get { defaults.string(forKey: "gameMode").flatMap(GameMode.init(rawValue:)) ?? .talk }
        nonmutating set { defaults.set(newValue.rawValue, forKey: "gameMode") }
    }

    var demoAnswer: Answer? { defaults.string(forKey: "demoAnswer").flatMap(DemoProvider.answer(fromFile:)) }

    var demoPace: Double { (defaults.object(forKey: "demoPace") as? String).flatMap(Double.init) ?? 1 }
}
