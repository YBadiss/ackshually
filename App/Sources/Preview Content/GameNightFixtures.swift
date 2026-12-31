import SwiftUI

/// Game Night (S18) in each of its states.
@MainActor
enum GameNightFixtures {
    enum Moment: CaseIterable { case ready, listening, checking, speaking, answered, missed, failed, photos, photosAnswered, photosNext }
    static let all = Moment.allCases
    static let question = "What happens to my energy at the end of my turn if I have a Battery?"

    static func content(_ m: Moment) -> GameNightContent {
        switch m {
        case .ready: GameNightContent()
        case .listening: GameNightContent(state: .listening(tapToSend: false), question: "what happens to my energy at the end of my")
        case .checking: GameNightContent(state: .checking, question: question)
        case .speaking: GameNightContent(state: .speaking, question: question)
        case .answered: GameNightContent(state: .answered, question: question)
        case .missed: GameNightContent(note: "Didn't catch that. Hold the button while you talk.")
        case .photos: GameNightContent(waiting: Fixtures.photos)
        case .photosAnswered: GameNightContent(state: .answered, question: question, photos: Fixtures.photos)
        case .photosNext: GameNightContent(state: .answered, question: question, photos: Fixtures.photos, waiting: Fixtures.photos)
        case .failed: GameNightContent(state: .failed("No internet connection."), question: question)
        }
    }

    static func screen(_ m: Moment, tint: UIColor? = nil) -> some View {
        NavigationStack {
            GameNightView(content: content(m), level: 0.6, tint: tint, voice: .constant(.woman), actions: .none)
                .navigationTitle(Text(verbatim: "Power plant rush"))
                .navigationBarTitleDisplayMode(.inline)
        }
        .themed()
    }
}
