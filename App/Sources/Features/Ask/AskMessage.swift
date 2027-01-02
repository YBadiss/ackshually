import SwiftUI

/// What the meeple has to say right now: an invitation, what it hears, why it takes a moment, the short answer and the
/// way to the rule, or what went wrong. In its bubble on the ask screen, in the panel over a rulebook.
struct AskMessage: View {
    var content: AskContent
    /// Chess's questions to tap, before the first one.
    var suggestions: [String] = []
    /// The ask screen's bigger words.
    var isLarge = false
    var actions: AskActions
    @Environment(\.theme) private var theme

    private var words: Font { isLarge ? theme.font.says : theme.font.verdict }

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.m) {
            switch content.state {
            case .ready: ready
            case .listening: listening
            case .checking: checking
            case .speaking, .answered: answered
            case .failed(let failure): failed(failure)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .foregroundStyle(theme.colors.label)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("askMessage")
    }

    @ViewBuilder private var ready: some View {
        Text("What are we arguing about?").font(words).accessibilityAddTraits(.isHeader)
        if let note = content.note {
            footnote(Text(note))
        } else {
            footnote(Text("Hold the mic, or type."))
        }
        ForEach(suggestions, id: \.self) { question in
            Button { actions.send(question) } label: {
                Text(question).frame(maxWidth: .infinity, alignment: .leading).multilineTextAlignment(.leading)
            }
            .buttonStyle(.bordered)
            .tint(theme.colors.tint)
            .accessibilityIdentifier("starterQuestion")
        }
    }

    @ViewBuilder private var listening: some View {
        Group {
            if content.question.isEmpty { Text("Go on, I'm listening.") } else { Text(content.question) }
        }
        .font(words)
        .accessibilityIdentifier("heard")
    }

    @ViewBuilder private var checking: some View {
        question
        Text(content.waitingLine.isEmpty ? String(localized: "Let me check…", comment: "While the answer comes") : content.waitingLine)
            .font(words)
            .accessibilityIdentifier("waitingLine")
    }

    @ViewBuilder private var answered: some View {
        question
        Text(content.answer ?? "")
            .font(words)
            .accessibilityAddTraits(.isHeader)
            .accessibilityIdentifier("shortAnswer")
        if let note = content.note { footnote(Text(note)) }
        HStack(spacing: theme.spacing.m) {
            SayButton(isTalking: content.state == .speaking, action: actions.toggleVoice)
            Spacer(minLength: 0)
            if let rule = content.rule { RuleButton(rule: rule, action: actions.seeRule) }
        }
    }

    @ViewBuilder private func failed(_ failure: AnswerFailure) -> some View {
        question
        Text(failure.message).font(words).accessibilityIdentifier("failureMessage")
        HStack(spacing: theme.spacing.m) {
            FailureActions(onRetry: actions.retry, onSettings: failure.opensSettings ? actions.openSettings : nil)
        }
    }

    @ViewBuilder private var question: some View {
        if !content.question.isEmpty || !content.photos.isEmpty {
            HStack(spacing: theme.spacing.m) {
                if !content.photos.isEmpty { QuestionPhotoView(photos: content.photos).frame(width: theme.size.minTapTarget) }
                footnote(Text(content.question))
                    .lineLimit(3)
                    .accessibilityLabel("You asked: \(content.question)")
            }
        }
    }

    private func footnote(_ text: Text) -> some View {
        text.font(theme.font.question).foregroundStyle(theme.colors.secondaryLabel)
    }
}

#Preview("States") {
    ScrollView {
        VStack(spacing: 28) {
            ForEach(AskFixtures.all, id: \.self) { AskMessage(content: AskFixtures.content($0), actions: .none) }
        }
        .padding()
    }
    .themeBackground(\.sheet).themed()
}
#Preview("French, AX5") {
    ScrollView { AskMessage(content: AskFixtures.content(.answered), isLarge: true, actions: .none).padding() }
        .themed().dynamicTypeSize(.accessibility5).previewInFrench()
}
