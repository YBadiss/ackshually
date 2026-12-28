import SwiftUI

@main
struct AckshuallyApp: App {
    /// The live services, created once: Keychain credentials, UserDefaults settings, the library folder,
    /// Claude / demo providers. Models get them by initialiser, Settings through the environment.
    private let dependencies: AppDependencies
    @State private var library: LibraryModel
    @State private var account: AccountModel
    @State private var sync: SyncModel
    @State private var voice = AskController()
    /// Settings → Appearance, applied to the whole window (sheets and the PDF viewer follow it).
    @State private var appearance: AppearanceModel
    @Environment(\.scenePhase) private var scenePhase

    init() {
        LaunchOptions.captureConsoleIfRequested()
        let d = AppDependencies.live()
        dependencies = d
        let library = LibraryModel(dependencies: d, loadIndex: false)
        let sync = SyncModel(library: library, dependencies: d)
        _library = State(initialValue: library)
        _sync = State(initialValue: sync)
        _account = State(initialValue: AccountModel(dependencies: d, sync: sync))
        _appearance = State(initialValue: AppearanceModel(settings: d.settings))
    }

    var body: some Scene {
        WindowGroup {
            RootScreen(library: library, voice: voice, account: account)
                .environment(\.dependencies, dependencies)
                .environment(appearance)
                .environment(sync)
                .themed()
                .preferredColorScheme(appearance.setting.colorScheme)
                // PDFs shared from Files, Safari, Mail, Messages or AirDrop (#55): into "Add N Rulebooks" (S14),
                // over whatever is showing. On a cold launch they wait for the library index. Or the website's Open
                // ackshually button, which signs in.
                .onOpenURL { url in
                    switch AppLink(url) {
                    case .signIn(let pass): Task { await account.signIn(pass: pass) }
                    case nil: library.receiveShared([url])
                    }
                }
                .task { await account.follow() }
                .task {
                    await library.load()
                    LaunchOptions.apply(to: library)
                    await sync.follow()
                }
                // Release builds: a session now, so the server's developer flag (which Settings sections show)
                // is current. Debug builds show them all anyway.
                .task {
                    if !SettingsSection.isDebugBuild { await dependencies.credentials.refreshSession() }
                }
        }
        // Deleted games and removed books can be undone until the app goes to the background.
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { Task { await library.purgeRemovals() } }
            if phase != .inactive { Task { await sync.sync() } }
        }
    }
}
