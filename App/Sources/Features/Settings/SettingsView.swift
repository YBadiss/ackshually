import SwiftUI

/// Settings: which service answers (the bundled token, nothing to enter), demo mode, and a Developer
/// disclosure with a token override. Keychain writes are the caller's.
struct SettingsView: View {
    var status: RouteStatus
    @Binding var demo: Bool
    var onSave: (String, CredentialItem) -> Void
    var onRemove: (CredentialItem) -> Void
    var onDone: () -> Void
    /// Games in My Games (Developer → Remove All Games).
    var gameCount = 0
    var onRemoveAllGames: () -> Void = {}
    /// The build, shown at the bottom ("Version 0.3.0 (42) · abc1234 · 28 Nov"); empty shows nothing.
    var buildInfo = ""
    @State private var confirmingRemoveAll = false
    /// Seeded once: open when nothing is set up, so the way to fix it is on screen.
    @State private var showsDeveloper: Bool
    @Environment(\.theme) private var theme

    init(status: RouteStatus, demo: Binding<Bool>, onSave: @escaping (String, CredentialItem) -> Void,
         onRemove: @escaping (CredentialItem) -> Void, onDone: @escaping () -> Void,
         gameCount: Int = 0, onRemoveAllGames: @escaping () -> Void = {}, buildInfo: String = "") {
        self.gameCount = gameCount
        self.buildInfo = buildInfo
        self.onRemoveAllGames = onRemoveAllGames
        self.status = status
        _demo = demo
        self.onSave = onSave
        self.onRemove = onRemove
        self.onDone = onDone
        _showsDeveloper = State(initialValue: !status.isSetUp)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    RouteStatusRow(status: status)
                } footer: {
                    if let footer = status.footer { Text(footer) }
                }
                .listRowBackground(theme.colors.card)
                Section {
                    Toggle("Demo Answers", isOn: $demo)
                } footer: {
                    Text("Streams a scripted answer for the sample rulebook, with no API calls.")
                }
                .listRowBackground(theme.colors.card)
                Section {
                    DisclosureGroup("Developer", isExpanded: $showsDeveloper) {
                        #if DEBUG
                        // Debug builds only: Release builds answer with App Attest and read no token (#7).
                        CredentialField(title: "Access Token Override", prompt: "ack_…", isSaved: status.tokenOverrideSaved,
                                        fieldID: "tokenOverrideField", onSave: { onSave($0, .tokenOverride) },
                                        onRemove: { onRemove(.tokenOverride) })
                        #endif
                        Button("Remove All Games", role: .destructive, action: askToRemoveAll)
                            .disabled(gameCount == 0)
                            .accessibilityIdentifier("removeAllGames")
                            .confirmationDialog("Remove all \(gameCount) games?", isPresented: $confirmingRemoveAll,
                                                titleVisibility: .visible) {
                                Button("Remove All Games", role: .destructive, action: onRemoveAllGames)
                            } message: {
                                Text("Every rulebook PDF in My Games is removed from this device.")
                            }
                    }
                    .accessibilityIdentifier("developerSection")
                } footer: {
                    if showsDeveloper {
                        Text("For development. On a device the app uses App Attest; in the simulator, the developer token built into this Debug build comes first, then a token override, exchanged with the ackshually server and stored in this device's Keychain only.")
                    }
                }
                .listRowBackground(theme.colors.card)
                Section {
                    LabeledContent("Model", value: "claude-sonnet-5-5")
                    LabeledContent("Evidence", value: "JSON quotes")
                    LabeledContent("Effort", value: "Low")
                } header: {
                    Text("Answer Engine")
                } footer: {
                    if !buildInfo.isEmpty { VersionFooter(text: buildInfo).padding(.top, theme.spacing.xl) }
                }
                .listRowBackground(theme.colors.card)
            }
            .scrollContentBackground(.hidden)
            .background(theme.colors.groupedBackground)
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

    private func askToRemoveAll() { confirmingRemoveAll = true }
}

#Preview("Bundled token") {
    SettingsView(status: Fixtures.routeDevToken, demo: .constant(false), onSave: { _, _ in }, onRemove: { _ in }, onDone: {},
                 buildInfo: Fixtures.buildInfo.text())
        .themed()
}
#Preview("Nothing set up") {
    SettingsView(status: Fixtures.routeNone, demo: .constant(false), onSave: { _, _ in }, onRemove: { _ in }, onDone: {},
                 gameCount: 4)
        .themed()
}
#Preview("Token override, dark, AX5") {
    SettingsView(status: Fixtures.routeOverride, demo: .constant(true), onSave: { _, _ in }, onRemove: { _ in }, onDone: {})
        .themed()
        .preferredColorScheme(.dark)
        .dynamicTypeSize(.accessibility5)
}
