import SwiftUI

/// Add a Game's one field, "Which game?".
struct GameSearchField: View {
    @Binding var name: String
    var canSearch: Bool
    /// The keyboard is up as it appears (not when coming back from a first page).
    var startsFocused = true
    var onSearch: () -> Void
    @FocusState private var isFocused: Bool
    @Environment(\.theme) private var theme

    var body: some View {
        HStack(spacing: theme.spacing.m) {
            TextField("Which game?", text: $name)
                .font(theme.font.field)
                .textInputAutocapitalization(.words)
                .autocorrectionDisabled()
                .submitLabel(.search)
                .focused($isFocused)
                .onSubmit(search)
                .accessibilityIdentifier("gameName")
            Button("Search", systemImage: "magnifyingglass", action: search)
                .labelStyle(.iconOnly)
                .frame(minWidth: theme.size.minTapTarget, minHeight: theme.size.minTapTarget)
                .contentShape(.rect)
                .buttonStyle(.borderless)
                .disabled(!canSearch)
                .accessibilityIdentifier("searchGame")
        }
        .onAppear { if startsFocused { isFocused = true } }
    }

    private func search() {
        guard canSearch else { return }
        isFocused = false
        onSearch()
    }
}

#Preview {
    @Previewable @State var name = "Azul"
    Form { GameSearchField(name: $name, canSearch: true, onSearch: {}) }.themed()
}
#Preview("Empty, French") {
    @Previewable @State var name = ""
    Form { GameSearchField(name: $name, canSearch: false, onSearch: {}) }.themed().previewInFrench()
}
