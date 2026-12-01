import SwiftUI
import AckshuallyCore

/// A picked rulebook in "Add N Rulebooks" (S14): its first page, its title, its language (#102: "🇫🇷 French", or
/// "Language unknown" until the server has read it), why it was put here, and a Core / Add-on menu (hidden for
/// skipped files). The language is set in the long-press menu. Rename is in the row's long-press menu (`ReviewBookMenu`), like Files.
struct ReviewBookRow: View {
    var book: ImportBatch.Book
    var cover: UIImage?
    /// nil: no role menu (skipped).
    var role: BookRole?
    /// The only core book of a new game: Add-on is off.
    var isLastCore = false
    var onSetRole: (BookRole) -> Void
    @Environment(\.theme) private var theme
    @Environment(\.dynamicTypeSize) private var typeSize

    /// Cover, text and menu in a row; stacked at accessibility sizes so no word breaks (#27).
    private var layout: AnyLayout {
        typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: theme.spacing.m))
            : AnyLayout(HStackLayout(spacing: theme.spacing.l))
    }

    var body: some View {
        layout {
            GameCover(image: cover)
            VStack(alignment: .leading, spacing: theme.spacing.xxs) {
                Text(book.title)
                    .font(theme.font.row)
                    .foregroundStyle(theme.colors.label)
                    .accessibilityIdentifier("reviewTitle")
                Text(book.language.map(LanguageDisplay.label) ?? String(localized: "Language unknown"))
                    .font(theme.font.gameDetail)
                    .foregroundStyle(theme.colors.secondaryLabel)
                    .accessibilityLabel(book.language.map(LanguageDisplay.name) ?? String(localized: "Language unknown"))
                    .accessibilityIdentifier("reviewLanguage")
                if let reason = book.reason {
                    Text(reason)
                        .font(theme.font.gameDetail)
                        .foregroundStyle(theme.colors.secondaryLabel)
                        .accessibilityIdentifier("reviewReason")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let role {
                Menu {
                    Picker("Kind", selection: Binding(get: { role }, set: onSetRole)) {
                        Text("Core").tag(BookRole.core)
                        Text("Add-on").tag(BookRole.addOn).selectionDisabled(isLastCore)
                    }
                } label: {
                    Label(role.displayName, systemImage: "chevron.up.chevron.down")
                        .labelStyle(TrailingIconLabelStyle())
                        .font(theme.font.rowValue)
                }
                .accessibilityIdentifier("role-\(book.fileName)")
            }
        }
        .padding(.vertical, theme.spacing.xxs)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("review-\(book.fileName)")
    }
}

#Preview("States") {
    List {
        ReviewBookRow(book: AddRulebooksFixtures.book("power-plant-rush.pdf", "Power Plant Rush", reason: "base rules"),
                      cover: LibraryFixtures.cover, role: .core, isLastCore: true, onSetRole: { _ in })
        ReviewBookRow(book: AddRulebooksFixtures.book("storms.pdf", "Storms", reason: "expansion"),
                      cover: nil, role: .addOn, onSetRole: { _ in })
        ReviewBookRow(book: ImportBatch.Book(fileName: "loi.pdf", title: "La Loi de Root", reason: "base rules", language: "fr"),
                      cover: nil, role: .core, onSetRole: { _ in })
        ReviewBookRow(book: AddRulebooksFixtures.book("score.pdf", "Score Pad", reason: "score sheet, not a rulebook"),
                      cover: nil, role: nil, onSetRole: { _ in })
    }
    .themed()
}
#Preview("AX5, dark") {
    List {
        ReviewBookRow(book: AddRulebooksFixtures.book("storms.pdf", "Storms: The Weather Expansion", reason: "expansion booklet"),
                      cover: nil, role: .addOn, onSetRole: { _ in })
    }
    .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
