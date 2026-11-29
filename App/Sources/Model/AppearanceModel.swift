import Observation

/// The app-wide appearance, kept in the settings storage (`AppSettings`). One instance, created by the app and
/// put in the environment: the root reads it for `preferredColorScheme`, Settings edits it.
@MainActor
@Observable
final class AppearanceModel {
    var setting: AppearanceSetting {
        didSet { settings.appearance = setting }
    }

    @ObservationIgnored private let settings: any AppSettings

    init(settings: any AppSettings) {
        self.settings = settings
        setting = settings.appearance
    }
}
