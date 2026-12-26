import SwiftUI

/// Settings: Appearance and Account for everyone; Debug builds also show which service answers and a Developer disclosure
/// with a token override. For an admin, Admin: spend per person and the daily caps (pull to refresh). `sections` says which show
/// (`SettingsSection.visible`). Keychain writes and server calls are the caller's.
struct SettingsView: View {
    var status: RouteStatus
    /// Which sections show, in their order.
    var sections: [SettingsSection] = SettingsSection.allCases
    @Binding var appearance: AppearanceSetting
    var onSave: (String, CredentialItem) -> Void
    var onRemove: (CredentialItem) -> Void
    var onDone: () -> Void
    /// The build, shown at the bottom ("Version 0.3.0 (42) · abc1234 · 28 Nov"); empty shows nothing.
    var buildInfo = ""
    /// Settings › Admin (shown when `sections` has `.admin`).
    var admin = AdminContent()
    var adminActions = AdminActions()
    /// Settings › Account.
    var account = AccountContent()
    var accountActions = AccountActions()
    /// Settings › Invite People.
    var invites = InvitesContent()
    var onInvite: (String) async -> Bool = { _ in false }
    /// Seeded once: open when nothing is set up, so the way to fix it is on screen.
    @State private var developerExpanded: Bool
    @Environment(\.theme) private var theme

    init(status: RouteStatus, onSave: @escaping (String, CredentialItem) -> Void,
         onRemove: @escaping (CredentialItem) -> Void, onDone: @escaping () -> Void,
         buildInfo: String = "",
         sections: [SettingsSection] = SettingsSection.allCases, appearance: Binding<AppearanceSetting> = .constant(.system),
         admin: AdminContent = AdminContent(),
         adminActions: AdminActions = AdminActions(), account: AccountContent = AccountContent(),
         accountActions: AccountActions = AccountActions(), invites: InvitesContent = InvitesContent(),
         onInvite: @escaping (String) async -> Bool = { _ in false }) {
        self.sections = sections
        self.admin = admin
        self.adminActions = adminActions
        self.account = account
        self.accountActions = accountActions
        self.invites = invites
        self.onInvite = onInvite
        _appearance = appearance
        self.buildInfo = buildInfo
        self.status = status
        self.onSave = onSave
        self.onRemove = onRemove
        self.onDone = onDone
        _developerExpanded = State(initialValue: !status.isSetUp)
    }

    var body: some View {
        NavigationStack {
            Form {
                ForEach(sections) { section($0) }
                if !buildInfo.isEmpty {
                    Section {} footer: { VersionFooter(text: buildInfo) }
                }
            }
            .scrollContentBackground(.hidden)
            .background(theme.colors.groupedBackground)
            .modifier(RefreshableWhen(isOn: sections.contains(.admin), action: adminActions.refresh))
            .navigationDestination(for: AdminEdit.self) { AdminEditor(edit: $0, usage: admin.usage, actions: adminActions) }
            .navigationDestination(for: AccountPage.self) { _ in
                if let signedIn = account.account {
                    AccountView(account: signedIn, content: account, actions: accountActions)
                } else {
                    SignInView(content: account, actions: accountActions)
                }
            }
            .navigationDestination(for: InvitesPage.self) { _ in InvitesView(content: invites, onInvite: onInvite) }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            // Settings saves as you go: ✕ closes (✓ is only for a sheet that commits, #34).
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(role: .close, action: onDone).accessibilityIdentifier("closeSettings")
                }
            }
        }
    }

    @ViewBuilder private func section(_ section: SettingsSection) -> some View {
        switch section {
        case .appearance:
            Section("Appearance") {
                AppearancePicker(selection: $appearance)
            }
            .listRowBackground(theme.colors.card)
        case .account:
            AccountSection(content: account, canInvite: invites.invites != nil)
        case .admin:
            AdminSection(content: admin)
        case .route:
            Section {
                RouteStatusRow(status: status)
            } footer: {
                if let footer = status.footer { Text(footer) }
            }
            .listRowBackground(theme.colors.card)
        case .developer:
            developerSection
        }
    }

    private var developerSection: some View {
        Section {
            DisclosureGroup("Developer", isExpanded: $developerExpanded) {
                #if DEBUG
                // Debug builds only: Release builds answer through the account and read no token (#7).
                CredentialField(title: "Access Token Override", prompt: "ack_…", isSaved: status.tokenOverrideSaved,
                                fieldID: "tokenOverrideField", onSave: { onSave($0, .tokenOverride) },
                                onRemove: { onRemove(.tokenOverride) })
                #endif
            }
            .accessibilityIdentifier("developerSection")
        } footer: {
            if developerExpanded {
                Text("For development. Without an account, this Debug build answers with its built-in developer token, else with a token override, kept in this device's Keychain only.")
            }
        }
        .listRowBackground(theme.colors.card)
    }
}

/// Pull to refresh only when something on the page comes from the server (Admin).
private struct RefreshableWhen: ViewModifier {
    var isOn: Bool
    var action: () async -> Void

    func body(content: Content) -> some View {
        if isOn {
            content.refreshable { await action() }
        } else {
            content
        }
    }
}

#Preview("Admin (the owner's phone)") {
    @Previewable @State var appearance = AppearanceSetting.system
    SettingsView(status: Fixtures.routeAccount, onSave: { _, _ in }, onRemove: { _ in }, onDone: {},
                 buildInfo: Fixtures.buildInfo.text(),
                 sections: SettingsSection.visible(debugBuild: false, admin: true),
                 appearance: $appearance, admin: AdminContent(usage: Fixtures.adminUsage))
        .themed()
}
#Preview("Everyone (not a developer)") {
    @Previewable @State var appearance = AppearanceSetting.system
    SettingsView(status: Fixtures.routeAccount, onSave: { _, _ in }, onRemove: { _ in }, onDone: {},
                 buildInfo: Fixtures.buildInfo.text(), sections: SettingsSection.visible(debugBuild: false, admin: false),
                 appearance: $appearance, account: AccountContent(account: Fixtures.account), invites: Fixtures.invites)
        .themed()
}
#Preview("Everyone, dark") {
    @Previewable @State var appearance = AppearanceSetting.dark
    SettingsView(status: Fixtures.routeAccount, onSave: { _, _ in }, onRemove: { _ in }, onDone: {},
                 buildInfo: Fixtures.buildInfo.text(), sections: SettingsSection.visible(debugBuild: false, admin: false),
                 appearance: $appearance)
        .themed()
        .preferredColorScheme(.dark)
}
#Preview("Bundled token") {
    SettingsView(status: Fixtures.routeDevToken, onSave: { _, _ in }, onRemove: { _ in }, onDone: {},
                 buildInfo: Fixtures.buildInfo.text())
        .themed()
}
#Preview("Nothing set up") {
    SettingsView(status: Fixtures.routeNone, onSave: { _, _ in }, onRemove: { _ in }, onDone: {})
        .themed()
}
#Preview("Token override, dark, AX5") {
    SettingsView(status: Fixtures.routeOverride, onSave: { _, _ in }, onRemove: { _ in }, onDone: {})
        .themed()
        .preferredColorScheme(.dark)
        .dynamicTypeSize(.accessibility5)
}
#Preview("French, AX5") {
    @Previewable @State var appearance = AppearanceSetting.system
    SettingsView(status: Fixtures.routeAccount, onSave: { _, _ in }, onRemove: { _ in }, onDone: {},
                 buildInfo: Fixtures.buildInfo.text(), sections: SettingsSection.visible(debugBuild: true, admin: false),
                 appearance: $appearance)
        .themed()
        .dynamicTypeSize(.accessibility5)
        .previewInFrench()
}
