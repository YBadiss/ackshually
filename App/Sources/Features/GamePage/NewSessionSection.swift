import SwiftUI

/// New Session on the game page (S13): for a game with books in several languages, the language first (#102); then
/// that language's books as a sideways row of same-size covers, ending with ＋ Add, then Start Session. Core books are
/// always in play; tap an add-on to tick it. The language and ticks start from the last session, so Start is usually
/// one tap. `bookMenu` is each cover's long-press menu.
struct NewSessionSection<BookMenu: View>: View {
    var books: [GamePageContent.Book]
    /// The game's languages (the picker shows with two or more) and the one picked.
    var languages: [String] = []
    var language: String? = nil
    var onLanguage: (String) -> Void = { _ in }
    var covers: [String: UIImage]
    var startTitle: String
    var isOpening: Bool
    var startConfirmation: (title: String, message: String)?
    var onToggle: (String) -> Void
    var onStart: () -> Void
    var onAdd: () -> Void
    /// Scan Pages (#56); nil without a document camera.
    var onScan: (() -> Void)? = nil
    /// Find Rulebooks (#57); nil without a server route.
    var onFindOnline: (() -> Void)? = nil
    @ViewBuilder var bookMenu: (GamePageContent.Book) -> BookMenu
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.l) {
            PageHeading("New Session").padding(.horizontal, theme.spacing.sheetMargin)
            if languages.count > 1 {
                SessionLanguagePicker(languages: languages, selection: language, onSelect: onLanguage)
                    .padding(.horizontal, theme.spacing.sheetMargin)
            }
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: theme.spacing.l) {
                    ForEach(books) { book in
                        BookTile(book: book, cover: covers[book.fileName]) { onToggle(book.fileName) }
                            .contextMenu { bookMenu(book) }
                            .tileWidth(theme)
                    }
                    AddBookTile(onFindOnline: onFindOnline, onChooseFiles: onAdd, onScan: onScan).tileWidth(theme)
                }
                .padding(.horizontal, theme.spacing.sheetMargin)
                // Room for the covers' shadows, which the scroll view would clip.
                .padding(.vertical, theme.spacing.m)
                .scrollTargetLayout()
            }
            .scrollIndicators(.hidden)
            .scrollTargetBehavior(.viewAligned)
            .accessibilityIdentifier("newSessionBooks")
            StartSessionButton(title: startTitle, isOpening: isOpening, confirmation: startConfirmation, action: onStart)
                .padding(.horizontal, theme.spacing.sheetMargin)
        }
    }
}

private extension View {
    /// Every tile the same width: the theme's (it grows with text), at most a fraction of the row.
    func tileWidth(_ theme: Theme) -> some View {
        containerRelativeFrame(.horizontal) { width, _ in
            min(theme.size.tileCoverWidth, width * theme.layout.tileCoverFraction)
        }
    }
}

#Preview("Ticks") {
    ScrollView {
        NewSessionSection(books: GamePageFixtures.books, covers: GamePageFixtures.covers, startTitle: "Start Session · 3 books",
                          isOpening: false, startConfirmation: nil, onToggle: { _ in }, onStart: {}, onAdd: {}) { _ in
            Button("Rename…") {}
        }
    }
    .themeBackground(\.groupedBackground)
    .themed()
}
#Preview("Two languages") {
    ScrollView {
        NewSessionSection(books: GamePageFixtures.frenchBooks, languages: ["en", "fr"], language: "fr", covers: GamePageFixtures.covers,
                          startTitle: "Start Session · 2 books", isOpening: false, startConfirmation: nil, onToggle: { _ in },
                          onStart: {}, onAdd: {}) { _ in EmptyView() }
    }
    .themeBackground(\.groupedBackground)
    .themed()
}
#Preview("Opening, AX5, dark") {
    ScrollView {
        NewSessionSection(books: GamePageFixtures.books, covers: GamePageFixtures.covers, startTitle: "Start Session · 3 books",
                          isOpening: true, startConfirmation: nil, onToggle: { _ in }, onStart: {}, onAdd: {}) { _ in
            EmptyView()
        }
    }
    .themeBackground(\.groupedBackground)
    .themed().dynamicTypeSize(.accessibility5).preferredColorScheme(.dark)
}
