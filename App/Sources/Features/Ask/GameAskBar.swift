import SwiftUI

/// The ask bar bound to an open game, over its rulebook or under an answer there.
struct GameAskBar: View {
    var model: ViewerModel
    var surface = AskBar.Surface.filled

    var body: some View {
        AskBar(content: model.asking.content, text: Bindable(model.session).draft, photos: Bindable(model.session).draftPhotos,
               surface: surface, level: { model.asking.level }, actions: AskActions(model) { model.seeRule() })
    }
}

#Preview { GameAskBar(model: Fixtures.model(.idle)).padding().themed() }
