import SwiftUI

/// Settings bound to the app's credentials and settings (`AppDependencies`, from the environment) and the app's
/// appearance (`AppearanceModel`, from the environment). Shows the sections this user has
/// (`AppDependencies.settingsSections`).
struct SettingsSheet: View {
    var onDone: () -> Void
    @Environment(\.dependencies) private var dependencies
    @Environment(LibraryModel.self) private var library: LibraryModel?
    @Environment(AppearanceModel.self) private var appearance: AppearanceModel?
    @Environment(AccountModel.self) private var account: AccountModel?
    @Environment(SyncModel.self) private var sync: SyncModel?

    // The models built here are only kept the first time (`@State` below); later ones are dropped. The sheet's
    // body rarely re-runs (environment changes), and building one only reads the credentials and settings.
    var body: some View {
        SettingsSheetContent(model: SettingsModel(credentials: dependencies.credentials, settings: dependencies.settings),
                             admin: AdminModel(admin: dependencies.admin), invites: InvitesModel(inviting: dependencies.inviting),
                             appearance: appearance ?? AppearanceModel(settings: dependencies.settings),
                             account: account ?? AccountModel(dependencies: dependencies), sync: sync, sections: dependencies.settingsSections,
                             gameCount: library?.games.count ?? 0, onRemoveAllGames: { library?.removeAllGames() },
                             onDone: onDone)
    }
}

private struct SettingsSheetContent: View {
    /// Seeded once per presentation (later inits of this view are discarded).
    @State private var model: SettingsModel
    @State private var admin: AdminModel
    @State private var invites: InvitesModel
    /// The app's (from the environment), else one for this presentation (previews).
    @State private var appearance: AppearanceModel
    /// Likewise.
    @State private var account: AccountModel
    var sync: SyncModel?
    var sections: [SettingsSection]
    var gameCount: Int
    var onRemoveAllGames: () -> Void
    var onDone: () -> Void

    init(model: SettingsModel, admin: AdminModel, invites: InvitesModel, appearance: AppearanceModel, account: AccountModel, sync: SyncModel?, sections: [SettingsSection], gameCount: Int,
         onRemoveAllGames: @escaping () -> Void, onDone: @escaping () -> Void) {
        _model = State(initialValue: model)
        _admin = State(initialValue: admin)
        _invites = State(initialValue: invites)
        _appearance = State(initialValue: appearance)
        _account = State(initialValue: account)
        self.sync = sync
        self.sections = sections
        self.gameCount = gameCount
        self.onRemoveAllGames = onRemoveAllGames
        self.onDone = onDone
    }

    var body: some View {
        @Bindable var model = model
        @Bindable var appearance = appearance
        SettingsView(status: model.status, demo: $model.demoAnswers,
                     onSave: { model.save($0, for: $1) }, onRemove: { model.save(nil, for: $0) }, onDone: onDone,
                     gameCount: gameCount, onRemoveAllGames: onRemoveAllGames, buildInfo: BuildInfo.current.text(),
                     sections: sections, appearance: $appearance.setting, voiceEngine: $model.voiceEngine,
                     admin: AdminContent(usage: admin.usage, isLoading: admin.isLoading, error: admin.error),
                     adminActions: adminActions, account: accountContent, accountActions: AccountActions(account),
                     invites: invites.content, onInvite: { await invites.invite($0, account: account.content.account?.id) })
            .task(id: account.content.account?.id) { await invites.load(account: account.content.account?.id) }
            .task {
                if sections.contains(.admin) { await admin.refresh() }
            }
    }

    private var accountContent: AccountContent {
        var c = account.content
        c.library = sync?.status
        return c
    }

    private var adminActions: AdminActions {
        AdminActions(refresh: { await admin.refresh() },
                     saveSubject: { await admin.saveSubject($0, label: $1, capUSD: $2) },
                     setDefaultCap: { await admin.setDefaultCap($0) },
                     setTotalCap: { await admin.setTotalCap($0) })
    }
}

#Preview("Nothing set up") { SettingsSheet {}.themed() }
#Preview("Admin, from the scripted server") {
    SettingsSheet {}
        .environment(\.dependencies, .inMemory(settings: InMemorySettings(lastSessionAdmin: true),
                                               admin: ScriptedAdministration(delay: .milliseconds(600))))
        .themed()
}
#Preview("Bundled token, dark") {
    SettingsSheet {}
        .environment(\.dependencies, .inMemory(credentials: InMemoryCredentials(devToken: "fake")))
        .themed().preferredColorScheme(.dark)
}
