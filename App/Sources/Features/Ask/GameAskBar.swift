import SwiftUI

/// The ask bar bound to an open game, over its rulebook or under an answer there.
struct GameAskBar: View {
    var model: ViewerModel
    var surface = AskBar.Surface.filled

    var body: some View {
        AskBar(text: Bindable(model.session).draft, photos: Bindable(model.session).draftPhotos,
               isReading: model.preparation.reading != nil, surface: surface) { model.asking.ask($0) }
    }
}

#Preview { GameAskBar(model: Fixtures.model(.idle)).padding().themed() }
