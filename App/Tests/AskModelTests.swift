import XCTest
import AckshuallyCore
@testable import Ackshually

/// Asking, typed or out loud: the button (hold, tap, hush), the short answer, what is said and when, and the microphone
/// and voice never on together.
@MainActor
final class AskModelTests: XCTestCase {
    private final class Ear: SpeechListening {
        var transcript = ""
        var level: Float = 0
        var isRecording = false
        var error: String?
        var hears = batteryQuestion
        /// The voice, which must be quiet whenever the microphone goes on.
        weak var voice: Voice?

        func start() async {
            XCTAssertEqual(voice?.isSpeaking, false, "the microphone would hear the app")
            isRecording = true
            transcript = hears
        }
        func stop() -> String { isRecording = false; return transcript }
        func cancel() { isRecording = false; transcript = "" }
    }

    private final class Voice: SpeechOutput {
        var isSpeaking = false
        var level: Float = 0.7
        var said: [String] = []
        func speak(_ text: String, language: String) { said.append(text); isSpeaking = true }
        func stop() { isSpeaking = false }
    }

    private let aloud = "Keep two, toss the third."
    private var providers: ScriptedProviders!
    private var viewer: ViewerModel!
    private var ear: Ear!
    private var voice: Voice!
    private var asking: AskModel!
    private var clock = ContinuousClock.now
    private var provider: ScriptedProvider { providers.provider }

    override func setUp() async throws {
        providers = ScriptedProviders()
        viewer = makeViewer(providers)
        ear = Ear()
        voice = Voice()
        ear.voice = voice
        asking = AskModel(session: viewer.session, ear: ear, voice: voice, language: "en", tail: .zero) { [unowned self] in clock }
    }

    private func hold() async {
        asking.press()
        await until("microphone on") { ear.isRecording }
        clock += .seconds(2)
        asking.release()
    }

    private func tap() { asking.press(); asking.release() }

    /// Holds, asks, and waits for the question to reach the provider.
    private func askOutLoud() async {
        let n = provider.requests.count
        await hold()
        await until("asked") { provider.requests.count == n + 1 }
    }

    private func arrives(_ events: AnswerEvent...) async {
        for e in events {
            provider.send(e)
            if case .spokenAnswer(let line) = e { await until("the short answer") { viewer.session.answer?.spokenAnswer == line } }
            asking.answerChanged()
        }
    }

    /// What the sheet shows first, which changes nothing here.
    private func verdictArrives() async {
        for e: AnswerEvent in [.firstToken, .verdict(battery.verdict), .confidence(.stated)] { provider.send(e) }
        await until("verdict") { viewer.session.answer?.confidence == .stated }
        asking.answerChanged()
    }

    private func finish(_ answer: Answer = battery) async {
        provider.send(contentsOf: ScriptedProvider.events(for: answer))
        await until("done") { viewer.session.phase == .done }
        asking.answerChanged()
    }

    func testHoldAsksAndTheAnswerWrittenToBeHeardIsSaid() async {
        XCTAssertEqual(asking.content.state, .ready)
        asking.press()
        await until { ear.isRecording }
        XCTAssertEqual(asking.content.state, .listening(tapToSend: false))
        XCTAssertEqual(asking.content.question, batteryQuestion, "the words as they're heard")
        clock += .seconds(2)
        asking.release()
        XCTAssertEqual(asking.content.state, .checking)
        await until("asked") { provider.requests.count == 1 }
        XCTAssertEqual(provider.requests[0].question, batteryQuestion)
        XCTAssertTrue(provider.requests[0].spoken)
        XCTAssertTrue(provider.requests[0].aloud)
        XCTAssertEqual(voice.said.count, 1, "something to cover the wait")

        await verdictArrives()
        XCTAssertEqual(voice.said.count, 1, "the verdict is written to be read")
        voice.isSpeaking = false
        XCTAssertEqual(asking.content.state, .checking)
        await arrives(.spokenAnswer(aloud))
        XCTAssertEqual(voice.said.dropFirst(), [aloud])
        XCTAssertEqual(asking.content.state, .speaking)
        XCTAssertEqual(asking.level, voice.level, "the rings follow its voice")
        await finish()
        XCTAssertEqual(voice.said.count, 2, "said once")
        voice.isSpeaking = false
        XCTAssertEqual(asking.content.state, .answered)
        XCTAssertEqual(asking.level, ear.level)
        XCTAssertEqual(viewer.session.turns.count, 1, "an ordinary answer of the session")
    }

    /// An answer asked in the rulebook, or one that came without it.
    func testWithoutWordsToSayTheVerdictIsSaidAtTheEnd() async {
        await askOutLoud()
        await verdictArrives()
        XCTAssertEqual(voice.said.count, 1)
        var silent = battery
        silent.spokenAnswer = nil
        await finish(silent)
        XCTAssertEqual(voice.said.dropFirst(), [battery.verdict])
    }

    func testTheQuestionStaysOnScreenWhenLettingGo() async {
        tap()
        await until { ear.isRecording }
        tap()
        // The microphone's last moments: neither the opening line nor the question before.
        XCTAssertEqual(asking.content.state, .checking)
        XCTAssertEqual(asking.content.question, batteryQuestion)
    }

    func testTapStartsAndAnotherTapAsks() async {
        tap()
        XCTAssertEqual(asking.content.state, .listening(tapToSend: true))
        await until { ear.isRecording }
        tap()
        await until("asked") { provider.requests.count == 1 }
    }

    func testTapOnlyHushesTheVoiceAndTheAnswerIsKept() async {
        await askOutLoud()
        await arrives(.firstToken, .spokenAnswer(aloud))
        tap()
        XCTAssertFalse(voice.isSpeaking)
        XCTAssertFalse(asking.content.isListening, "a tap on the voice doesn't start the microphone")
        let n = voice.said.count
        await finish()
        XCTAssertEqual(voice.said.count, n, "hushed: the rest stays unsaid")
        XCTAssertEqual(viewer.session.turns.count, 1)
        asking.toggleVoice()
        XCTAssertEqual(voice.said.last, battery.spokenAnswer)
    }

    func testTapWhileCheckingCancelsTheQuestion() async {
        await askOutLoud()
        tap()
        XCTAssertEqual(asking.content.state, .ready)
        XCTAssertFalse(viewer.session.isBusy)
        XCTAssertEqual(viewer.session.draft, "")
    }

    /// The next question waits for the answer being written, so it can follow up on it.
    func testAskingOverTheAnswerFollowsUpOnIt() async {
        await askOutLoud()
        await arrives(.firstToken, .spokenAnswer(aloud))
        ear.hears = "and with two?"
        await hold()
        await until("heard") { asking.content.question == "and with two?" }
        XCTAssertEqual(asking.content.state, .checking)
        XCTAssertEqual(provider.requests.count, 1)
        await finish()
        await until("asked") { provider.requests.count == 2 }
        XCTAssertEqual(provider.requests[1].question, "and with two?")
        XCTAssertEqual(provider.requests[1].history.count, 1)
    }

    func testAPhotoWaitsForTheQuestionThenStaysWithIt() async {
        let photo = QuestionPhoto(jpeg: Data("photo".utf8))
        viewer.session.draftPhotos = [photo]
        XCTAssertEqual(asking.content.photos, [], "it waits in the bar")
        await askOutLoud()
        XCTAssertEqual(provider.requests[0].photos, [photo])
        await finish()
        XCTAssertEqual(asking.content.photos, [photo])
        XCTAssertEqual(viewer.session.draftPhotos, [])
        // The next question isn't about it.
        await askOutLoud()
        XCTAssertEqual(provider.requests[1].photos, [])
        XCTAssertEqual(asking.content.photos, [])
    }

    func testCancellingAQuestionKeepsItsPhoto() async {
        let photo = QuestionPhoto(jpeg: Data("photo".utf8))
        viewer.session.draftPhotos = [photo]
        await askOutLoud()
        tap()
        XCTAssertEqual(viewer.session.draftPhotos, [photo])
    }

    func testNothingHeardSaysSoAndAsksNothing() async {
        ear.hears = " "
        await hold()
        await until { asking.content.note != nil }
        XCTAssertEqual(asking.content.state, .ready)
        XCTAssertTrue(provider.requests.isEmpty)
        ear.hears = batteryQuestion
        asking.press()
        XCTAssertNil(asking.content.note)
    }

    func testEveryWaitingLineIsHeardBeforeOneComesBack() async {
        var lines = WaitingLines()
        XCTAssertGreaterThan(WaitingLines.all.count, 20)
        var heard: [String] = []
        for _ in WaitingLines.all {
            let ready = lines.upcoming
            heard.append(lines.next())
            XCTAssertEqual(heard.last, ready.first, "it was fetched ahead")
            XCTAssertFalse(lines.upcoming.contains(heard.last!))
        }
        XCTAssertEqual(Set(heard).count, heard.count)
    }

    func testFailureIsSaidOnceAndRetryAsksAgain() async {
        await askOutLoud()
        provider.fail(URLError(.notConnectedToInternet))
        await until { if case .failed = viewer.session.phase { true } else { false } }
        asking.answerChanged()
        asking.answerChanged()
        XCTAssertEqual(voice.said.filter { $0 == "No internet connection." }.count, 1)
        XCTAssertEqual(asking.content.state, .failed(AnswerFailure(message: "No internet connection.")))
        asking.retry()
        await until { provider.requests.count == 2 }
        XCTAssertEqual(provider.requests[1].question, batteryQuestion)
    }

    func testAnEarlierAnswerIsOnlySaidOnDemand() async {
        viewer.present(LiveAnswer(question: batteryQuestion, answer: battery), phase: .done)
        asking = AskModel(session: viewer.session, ear: ear, voice: voice, language: "en")
        asking.answerChanged()
        XCTAssertTrue(voice.said.isEmpty)
        XCTAssertEqual(asking.content.state, .answered)
    }

    func testLeavingIsQuietAndTheAnswerStillComes() async {
        await askOutLoud()
        asking.quiet()
        XCTAssertFalse(ear.isRecording)
        XCTAssertFalse(voice.isSpeaking)
        await finish()
        XCTAssertEqual(viewer.session.turns.count, 1)
    }

    // MARK: Typed

    func testATypedQuestionHasTheSameShortAnswerAndNothingIsSaid() async {
        asking.ask(batteryQuestion)
        await until("asked") { provider.requests.count == 1 }
        XCTAssertTrue(provider.requests[0].spoken, "the same prompt as out loud")
        XCTAssertFalse(provider.requests[0].aloud)
        XCTAssertEqual(asking.content.state, .checking)
        XCTAssertFalse(asking.content.waitingLine.isEmpty)
        await arrives(.firstToken, .spokenAnswer(aloud))
        XCTAssertEqual(asking.content.state, .answered)
        XCTAssertEqual(asking.content.answer, aloud)
        await finish()
        XCTAssertTrue(voice.said.isEmpty)
        asking.toggleVoice()
        XCTAssertEqual(voice.said, [battery.spokenAnswer], "the speaker button says it")
        asking.toggleVoice()
        XCTAssertFalse(voice.isSpeaking)
    }

    /// Over the rulebook the panel would close under the finger.
    func testHoldingWhileCheckingKeepsTheQuestionUntilTheNextOne() async {
        asking.ask("the first")
        await until("asked") { provider.requests.count == 1 }
        asking.press()
        await until { ear.isRecording }
        XCTAssertNotNil(viewer.session.answer)
        XCTAssertTrue(viewer.sheetVisible)
        clock += .seconds(2)
        asking.release()
        await until("the next one") { provider.requests.count == 2 }
        XCTAssertEqual(provider.requests[1].question, batteryQuestion)
        XCTAssertTrue(provider.requests[1].history.isEmpty, "the first was never answered")
        XCTAssertTrue(viewer.sheetVisible)
    }

    func testStoppingATypedQuestionGivesItsWordsBack() async {
        asking.ask("the first")
        await until("asked") { provider.requests.count == 1 }
        tap()
        XCTAssertEqual(asking.content.state, .ready)
        XCTAssertEqual(viewer.session.draft, "the first")
    }

    func testWithoutAnAnswerServiceTheScreenStaysAsItWas() {
        providers = ScriptedProviders(route: nil)
        viewer = makeViewer(providers)
        viewer.present(LiveAnswer(question: batteryQuestion, answer: battery), phase: .done)
        asking = AskModel(session: viewer.session, ear: ear, voice: voice, language: "en")
        asking.ask("another")
        XCTAssertEqual(asking.content.state, .answered)
        XCTAssertEqual(viewer.session.draft, "another")
        XCTAssertTrue(viewer.presentation.settings)
    }

    // MARK: Rules

    func testRulesIsSilentAndTheAnswerStillComes() async {
        await askOutLoud()
        XCTAssertTrue(voice.isSpeaking)
        asking.isSilent = true
        XCTAssertFalse(voice.isSpeaking, "the voice stops")
        let n = voice.said.count
        await arrives(.firstToken, .spokenAnswer(aloud))
        await finish()
        XCTAssertEqual(voice.said.count, n, "asked out loud, answered in writing")
        XCTAssertEqual(asking.content.state, .answered)
        asking.isSilent = false
        await askOutLoud()
        XCTAssertGreaterThan(voice.said.count, n, "back in Talk it speaks")
    }

    func testAMicrophoneStillOnIsGivenUpInRules() async {
        tap()
        await until { ear.isRecording }
        asking.isSilent = true
        XCTAssertFalse(ear.isRecording)
        XCTAssertEqual(asking.content.state, .ready)
        XCTAssertTrue(provider.requests.isEmpty)
    }

    /// Chess's questions, tapped in Talk.
    func testATappedQuestionIsAnsweredOutLoud() async {
        asking.ask(batteryQuestion, aloud: true)
        await until("asked") { provider.requests.count == 1 }
        XCTAssertEqual(voice.said.count, 1)
        await arrives(.firstToken, .spokenAnswer(aloud))
        XCTAssertEqual(voice.said.last, aloud)
    }

    // MARK: The wait

    func testTheWaitingWordsChangeAndOnlyTheFirstAreSaid() async {
        await askOutLoud()
        let first = asking.content.waitingLine
        asking.sayMore()
        XCTAssertNotEqual(asking.content.waitingLine, first)
        XCTAssertEqual(voice.said, [first])
    }

    /// Every book is read before its first question.
    func testNothingCanBeAskedUntilTheBookIsRead() async {
        let books = BookPreparationModel(preparation: ScriptedPreparation())
        asking = AskModel(session: viewer.session, preparation: books, ear: ear, voice: voice, language: "en", tail: .zero) { [unowned self] in clock }
        books.show(.underway(pages: 283, seconds: 110))
        XCTAssertEqual(asking.content.waitingLine, "283 pages! Let me read it first.")
        asking.sayMore()
        XCTAssertEqual(asking.content.waitingLine, "So far, so good.")
        tap()
        asking.ask(batteryQuestion)
        XCTAssertFalse(ear.isRecording)
        XCTAssertNil(viewer.session.answer)
        books.show(nil)
        XCTAssertEqual(asking.content.state, .ready)
        await askOutLoud()
    }
}
