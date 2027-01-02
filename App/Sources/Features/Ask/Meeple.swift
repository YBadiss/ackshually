import SwiftUI

/// The meeple, and what it is up to: it leans in to listen, flips through the rulebook while it checks or reads, and bounces
/// as it talks. Still with Reduce Motion.
struct Meeple: View {
    enum Mood: Equatable { case calm, listening, reading, talking }

    var mood = Mood.calm
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var moves: Bool { !reduceMotion && (mood == .reading || mood == .talking) }

    var body: some View {
        TimelineView(.animation(paused: !moves)) { context in
            let time = context.date.timeIntervalSinceReferenceDate
            Image(.meeple).resizable().scaledToFit()
                .overlay(alignment: .bottom) { if mood == .reading { MeepleBook(time: time, turns: moves).transition(.opacity) } }
                .rotationEffect(.degrees(mood == .reading && moves ? sin(time / 2.6 * 2 * .pi) * 1.2 : 0), anchor: .bottom)
                .scaleEffect(y: mood == .talking && moves ? 1 + abs(sin(time * 8)) * 0.05 : 1, anchor: .bottom)
        }
        .modifier(Lean(amount: mood == .listening && !reduceMotion ? 0.14 : 0))
        .animation(.bouncy, value: mood)
        .accessibilityHidden(true)
    }
}

/// To the left, its feet where they are.
private struct Lean: GeometryEffect {
    var amount: CGFloat
    var animatableData: CGFloat {
        get { amount }
        set { amount = newValue }
    }

    func effectValue(size: CGSize) -> ProjectionTransform {
        ProjectionTransform(CGAffineTransform(a: 1, b: 0, c: amount, d: 1, tx: -amount * size.height, ty: 0))
    }
}

extension Meeple.Mood {
    init(_ state: AskContent.State) {
        switch state {
        case .listening: self = .listening
        case .checking, .reading: self = .reading
        case .speaking: self = .talking
        case .ready, .answered, .failed: self = .calm
        }
    }
}

#Preview {
    VStack { Meeple(); Meeple(mood: .listening); Meeple(mood: .reading); Meeple(mood: .talking) }.padding().themed()
}
