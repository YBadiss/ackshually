import SwiftUI

/// The meeple, and what it is up to: it leans in to listen, wobbles while it checks, and bounces as it talks. Still with
/// Reduce Motion.
struct Meeple: View {
    enum Mood: Equatable { case calm, listening, checking, talking }

    var mood = Mood.calm
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var moves: Bool { !reduceMotion && (mood == .checking || mood == .talking) }

    var body: some View {
        TimelineView(.animation(paused: !moves)) { context in
            let time = context.date.timeIntervalSinceReferenceDate
            Image(.meeple).resizable().scaledToFit()
                .rotationEffect(.degrees(mood == .checking && moves ? sin(time * 6) * 4 : 0), anchor: .bottom)
                .scaleEffect(y: mood == .talking && moves ? 1 + abs(sin(time * 8)) * 0.05 : 1, anchor: .bottom)
        }
        .rotationEffect(.degrees(mood == .listening && !reduceMotion ? -7 : 0), anchor: .bottom)
        .animation(.bouncy, value: mood)
        .accessibilityHidden(true)
    }
}

extension Meeple.Mood {
    init(_ state: AskContent.State) {
        switch state {
        case .listening: self = .listening
        case .checking: self = .checking
        case .speaking: self = .talking
        case .ready, .answered, .failed: self = .calm
        }
    }
}

#Preview {
    VStack { Meeple(); Meeple(mood: .listening); Meeple(mood: .checking); Meeple(mood: .talking) }.padding().themed()
}
