import SwiftUI

/// The ask bar bound to an open game, over its rulebook or under an answer there. While a new book is read, the meeple
/// says so on top of it.
struct GameAskBar: View {
    var model: ViewerModel
    var surface = AskBar.Surface.filled
    @Environment(\.theme) private var theme

    var body: some View {
        VStack(spacing: theme.spacing.m) {
            if case .underway = model.preparation.reading { note }
            AskBar(text: Bindable(model.session).draft, photos: Bindable(model.session).draftPhotos,
                   isReading: model.preparation.reading != nil, surface: surface) { model.asking.ask($0) }
        }
        .animation(theme.sheetAnimation, value: model.preparation.reading == nil)
    }

    @ViewBuilder private var note: some View {
        let note = ReadingNote(line: model.asking.content.waitingLine, hint: model.preparation.reading?.hint ?? "")
        switch surface {
        case .filled: note
        case .glass: note.padding(theme.spacing.l).legibleGlass(in: .rect(cornerRadius: theme.radius.group))
        }
    }
}

#Preview { GameAskBar(model: Fixtures.model(.idle)).padding().themed() }
#Preview("Reading a new book") {
    GameAskBar(model: Fixtures.readingModel(), surface: .glass).padding().frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.busyBackdrop).themed()
}
#Preview("Reading, dark") {
    GameAskBar(model: Fixtures.readingModel(), surface: .glass).padding().frame(maxHeight: .infinity, alignment: .bottom)
        .background(Fixtures.pageBackdrop).themed().preferredColorScheme(.dark)
}
