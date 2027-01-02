import SwiftUI
import AckshuallyCore

/// Asking, in each of its states.
@MainActor
enum AskFixtures {
    enum Moment: CaseIterable { case reading, unreadable, ready, listening, checking, speaking, answered, long, needsMore, missed, failed }
    static let all = Moment.allCases
    static let question = "What happens to my energy at the end of my turn if I have a Battery?"
    static let answer = "You keep up to 2 energy on the Battery. Anything above that is discarded."

    static func content(_ m: Moment) -> AskContent {
        switch m {
        case .reading:
            let reading = BookReading.underway(pages: 283, seconds: 110)
            return AskContent(state: .reading(reading), waitingLine: reading.words(line: 0))
        case .unreadable:
            let reading = BookReading.failed(title: "Power Plant Rush")
            return AskContent(state: .reading(reading), waitingLine: reading.words(line: 0))
        case .ready: return AskContent()
        case .listening: return AskContent(state: .listening(tapToSend: false), question: "what happens to my energy at the end of my")
        case .checking: return AskContent(state: .checking, question: question, waitingLine: "Ackshually… let me check.")
        case .speaking: return AskContent(state: .speaking, question: question, answer: answer)
        case .answered: return AskContent(state: .answered, question: question, answer: answer)
        case .long:
            return AskContent(state: .answered, question: question, photos: Fixtures.photos,
                              answer: "Each round has five steps. First everyone bids for a plant, then you buy coal and oil from the market, dearest last. Next you build in cities, paying the connections. Then you burn fuel to light your cities and take your money, and the market refills.")
        case .needsMore: return AskContent(state: .answered, question: "How many points do I have?", answer: "Show me your board: add a photo, or tell me what's on it.")
        case .missed: return AskContent(note: "Didn't catch that. Hold the button while you talk.")
        case .failed: return AskContent(state: .failed(AnswerFailure(message: "No internet connection.")), question: question)
        }
    }

    static func screen(_ m: Moment, suggestions: [String] = [], tint: UIColor? = nil) -> some View {
        NavigationStack {
            TalkView(content: content(m), photos: .constant([]), suggestions: suggestions, tint: tint, level: { 0.6 }, actions: .none)
                .gameHeading(GameHeading(title: "Power Plant Rush", playing: "With Solar Expansion"))
                .toolbar { GameToolbar(mode: .talk, isInLibrary: true, presentation: ViewerPresentation()) {} }
                .toolbarColorScheme(.dark, for: .navigationBar)
        }
        .themed()
    }

    static func bar(text: String = "", photos: [QuestionPhoto] = [], isReading: Bool = false, surface: AskBar.Surface = .filled) -> some View {
        BarPreview(text: text, photos: photos, isReading: isReading, surface: surface)
    }

    private struct BarPreview: View {
        @State var text: String
        @State var photos: [QuestionPhoto]
        var isReading: Bool
        var surface: AskBar.Surface

        var body: some View { AskBar(text: $text, photos: $photos, isReading: isReading, surface: surface) { _ in } }
    }
}
