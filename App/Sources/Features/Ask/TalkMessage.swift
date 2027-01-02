import SwiftUI

/// What the meeple has to say right now: an invitation, what it hears, why it takes a moment, the short answer, or what
/// went wrong. `TalkMessageActions` goes under it.
struct TalkMessage: View {
    var content: AskContent
    /// Chess's questions to tap, before the first one.
    var suggestions: [String] = []
    var actions: TalkActions
    @Environment(\.theme) private var theme

    private var words: Font { theme.font.says }

    var body: some View {
        VStack(alignment: .leading, spacing: theme.spacing.m) {
            switch content.state {
            case .reading(let reading): self.reading(reading)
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
        .accessibilityIdentifier("talkMessage")
    }

    @ViewBuilder private var ready: some View {
        Text("What are we arguing about?").font(words).accessibilityAddTraits(.isHeader)
        if let note = content.note {
            footnote(Text(note))
        } else {
            footnote(Text("Hold the mic, or tap it."))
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

    @ViewBuilder private func reading(_ reading: BookReading) -> some View {
        Text(content.waitingLine).font(words).accessibilityAddTraits(.isHeader).accessibilityIdentifier("readingLine")
        footnote(Text(reading.hint)).accessibilityIdentifier("readingHint")
    }

    @ViewBuilder private var listening: some View {
        Group {
            if content.question.isEmpty { Text("Go on, I'm listening.") } else { Text(content.question) }
        }
        .font(words)
        .accessibilityIdentifier("heard")
        Group {
            if content.state == .listening(tapToSend: true) { footnote(Text("Tap to ask")) } else { footnote(Text("Let go to ask")) }
        }
        .accessibilityIdentifier("listening")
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
    }

    @ViewBuilder private func failed(_ failure: AnswerFailure) -> some View {
        question
        Text(failure.message).font(words).accessibilityIdentifier("failureMessage")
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
            ForEach(AskFixtures.all, id: \.self) { TalkMessage(content: AskFixtures.content($0), actions: .none) }
        }
        .padding()
    }
    .themeBackground(\.sheet).themed()
}
#Preview("French, AX5") {
    ScrollView { TalkMessage(content: AskFixtures.content(.answered), actions: .none).padding() }
        .themed().dynamicTypeSize(.accessibility5).previewInFrench()
}
