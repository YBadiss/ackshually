import SwiftUI

/// Find Online's sheet (S15) over a fixture model, nothing running: previews and layout tests.
struct FindOnlineFixtureSheet: View {
    @State var model: FindOnlineModel
    var title = "Find Online"

    var body: some View {
        FindOnlineSheet(title: title, query: $model.query,
                        language: $model.language,
                        content: FindOnlineContent(model), actions: .none)
    }
}
