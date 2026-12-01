import SwiftUI

/// A game's header in "Add N Rulebooks" (S14): its name and whether it is new or already in My Games. A new game is
/// renamed from the header's long-press menu (section headers aren't buttons).
struct ReviewGroupHeader: View {
    var name: String
    /// "New game" / "In My Games".
    var badge: String
    /// nil: not renamable (a game already in My Games).
    var onRename: (() -> Void)?
    @Environment(\.theme) private var theme

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline) { Text(name); Spacer(minLength: theme.spacing.m); badgeText }
            VStack(alignment: .leading, spacing: theme.spacing.xxs) { Text(name); badgeText }
        }
        .contentShape(.rect)
        .contextMenu {
            if let onRename { Button("Rename Game…", systemImage: "pencil", action: onRename) }
        }
    }

    private var badgeText: some View {
        Text(badge)
            .textCase(nil)
            .foregroundStyle(theme.colors.secondaryLabel)
    }
}

#Preview {
    List {
        Section { Text(verbatim: "Law of Root") } header: { ReviewGroupHeader(name: "Root", badge: "In My Games", onRename: nil) }
        Section { Text(verbatim: "Azul") } header: { ReviewGroupHeader(name: "Azul", badge: "New game", onRename: {}) }
    }
    .themed()
}
#Preview("AX5") {
    List {
        Section { Text(verbatim: "Azul") } header: { ReviewGroupHeader(name: "Dune: Imperium Uprising", badge: "New game", onRename: {}) }
    }
    .themed().dynamicTypeSize(.accessibility5)
}
