import SwiftUI

/// Today's spend against a cap: a thin bar, amber from 80 %, red at the cap. No cap (the server's own work): nothing.
struct SpendBar: View {
    var spent: Double
    var cap: Double?
    @Environment(\.theme) private var theme

    var body: some View {
        if let cap {
            ProgressView(value: min(fraction(cap), 1))
                .tint(color(cap))
                .accessibilityHidden(true)
        }
    }

    private func fraction(_ cap: Double) -> Double { cap > 0 ? spent / cap : 1 }

    private func color(_ cap: Double) -> Color {
        let f = fraction(cap)
        return f >= 1 ? theme.colors.destructive : f >= 0.8 ? theme.colors.warning : theme.colors.tint
    }
}

#Preview("Under, near, over, no cap") {
    List {
        SpendBar(spent: 0.42, cap: 2)
        SpendBar(spent: 4.2, cap: 5)
        SpendBar(spent: 5.01, cap: 5)
        SpendBar(spent: 1, cap: 0)
        SpendBar(spent: 0.13, cap: nil)
    }
    .themed()
}
