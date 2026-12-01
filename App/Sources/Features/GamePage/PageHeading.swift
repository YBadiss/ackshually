import SwiftUI

/// A section heading on the game page (S13): "New Session", "Good Answers", "Past Sessions".
struct PageHeading: View {
    var title: LocalizedStringKey
    @Environment(\.theme) private var theme

    init(_ title: LocalizedStringKey) { self.title = title }

    var body: some View {
        Text(title)
            .font(theme.font.pageHeading)
            .foregroundStyle(theme.colors.label)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityAddTraits(.isHeader)
    }
}

#Preview {
    VStack { PageHeading("New Session"); PageHeading("Past Sessions") }.padding().themed()
}
