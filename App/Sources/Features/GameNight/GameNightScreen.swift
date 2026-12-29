import SwiftUI

/// S18 · Game Night, in the viewer's place: binds `GameNightModel` to the session, the microphone and the voice. The
/// screen stays on, and everything goes quiet when it's left.
struct GameNightScreen: View {
    var viewer: ViewerModel
    var cover: UIImage?
    private let settings: any AppSettings
    @State private var model: GameNightModel
    @State private var choice: VoiceChoice
    @Environment(\.scenePhase) private var scenePhase

    init(viewer: ViewerModel, ear: any SpeechListening, voice: any SpeechOutput = SystemVoice(), settings: any AppSettings, cover: UIImage? = nil) {
        self.viewer = viewer
        self.cover = cover
        self.settings = settings
        _choice = State(initialValue: settings.voice)
        _model = State(initialValue: GameNightModel(session: viewer.session, ear: ear, voice: voice))
    }

    var body: some View {
        GameNightView(content: model.content, level: model.level, tint: CoverTint.backdrop(for: cover),
                      actions: GameNightActions(press: model.press, release: model.release, cancelPress: model.cancelPress,
                                                sayAgain: model.sayAgain, retry: model.retry,
                                                showMe: { model.leave(); viewer.closeGameNight() }))
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) { VoiceMenu(choice: $choice) }
            }
            .onChange(of: choice) {
                settings.voice = choice
                model.voiceChanged()
            }
            .onChange(of: model.progress) { model.sayNews() }
            .onChange(of: scenePhase) { _, phase in if phase == .background { model.leave() } }
            .onAppear {
                UIApplication.shared.isIdleTimerDisabled = true
                model.prepare()
            }
            .onDisappear {
                UIApplication.shared.isIdleTimerDisabled = false
                model.leave()
            }
    }
}

#Preview { NavigationStack { GameNightScreen(viewer: Fixtures.model(.idle), ear: SpeechInput(), settings: InMemorySettings()) }.themed() }
