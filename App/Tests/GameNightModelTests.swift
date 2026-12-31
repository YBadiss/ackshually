import XCTest
import AckshuallyCore
@testable import Ackshually

/// Game Night (S18): the button (hold, tap, hush), what is said and when, and the microphone and voice never on together.
@MainActor
final class GameNightModelTests: XCTestCase {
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
    private var night: GameNightModel!
    private var clock = ContinuousClock.now
    private var provider: ScriptedProvider { providers.provider }

    override func setUp() async throws {
        providers = ScriptedProviders()
        viewer = makeViewer(providers)
        ear = Ear()
        voice = Voice()
        ear.voice = voice
        night = GameNightModel(session: viewer.session, ear: ear, voice: voice, language: "en", tail: .zero) { [unowned self] in clock }
    }

    private func hold() async {
        night.press()
        await until("microphone on") { ear.isRecording }
        clock += .seconds(2)
        night.release()
    }

    private func tap() { night.press(); night.release() }

    /// Holds, asks, and waits for the question to reach the provider.
    private func askOutLoud() async {
        let n = provider.requests.count
        await hold()
        await until("asked") { provider.requests.count == n + 1 }
    }

    private func arrives(_ events: AnswerEvent...) async {
        for e in events {
            let before = night.progress
            provider.send(e)
            await until("event") { night.progress != before }
            night.sayNews()
        }
    }

    /// What the sheet shows first, which changes nothing here.
    private func verdictArrives() async {
        for e: AnswerEvent in [.firstToken, .verdict(battery.verdict), .confidence(.stated)] { provider.send(e) }
        await until("verdict") { viewer.session.answer?.confidence == .stated }
        night.sayNews()
    }

    private func finish(_ answer: Answer = battery) async {
        provider.send(contentsOf: ScriptedProvider.events(for: answer))
        await until("done") { viewer.session.phase == .done }
        night.sayNews()
    }

    func testHoldAsksAndTheAnswerWrittenToBeHeardIsSaid() async {
        XCTAssertEqual(night.content.state, .ready)
        night.press()
        await until { ear.isRecording }
        XCTAssertEqual(night.content.state, .listening(tapToSend: false))
        XCTAssertEqual(night.content.question, batteryQuestion, "the words as they're heard")
        clock += .seconds(2)
        night.release()
        XCTAssertEqual(night.content.state, .checking)
        await until("asked") { provider.requests.count == 1 }
        XCTAssertEqual(provider.requests[0].question, batteryQuestion)
        XCTAssertTrue(provider.requests[0].spoken)
        XCTAssertEqual(voice.said.count, 1, "something to cover the wait")

        await verdictArrives()
        XCTAssertEqual(voice.said.count, 1, "the verdict is written to be read")
        voice.isSpeaking = false
        XCTAssertEqual(night.content.state, .checking)
        await arrives(.spokenAnswer(aloud))
        XCTAssertEqual(voice.said.dropFirst(), [aloud])
        XCTAssertEqual(night.content.state, .speaking)
        XCTAssertEqual(night.level, voice.level, "the rings follow its voice")
        await finish()
        XCTAssertEqual(voice.said.count, 2, "said once")
        voice.isSpeaking = false
        XCTAssertEqual(night.content.state, .answered)
        XCTAssertEqual(night.level, ear.level)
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
        XCTAssertEqual(night.content.state, .checking)
        XCTAssertEqual(night.content.question, batteryQuestion)
    }

    func testTapStartsAndAnotherTapAsks() async {
        tap()
        XCTAssertEqual(night.content.state, .listening(tapToSend: true))
        await until { ear.isRecording }
        tap()
        await until("asked") { provider.requests.count == 1 }
    }

    func testTapOnlyHushesTheVoiceAndTheAnswerIsKept() async {
        await askOutLoud()
        await arrives(.firstToken, .spokenAnswer(aloud))
        tap()
        XCTAssertFalse(voice.isSpeaking)
        XCTAssertFalse(night.content.isListening, "a tap on the voice doesn't start the microphone")
        let n = voice.said.count
        await finish()
        XCTAssertEqual(voice.said.count, n, "hushed: the rest stays unsaid")
        XCTAssertEqual(viewer.session.turns.count, 1)
        night.sayAgain()
        XCTAssertEqual(voice.said.last, battery.spokenAnswer)
    }

    func testTapWhileCheckingCancelsTheQuestion() async {
        await askOutLoud()
        tap()
        XCTAssertEqual(night.content.state, .ready)
        XCTAssertFalse(viewer.session.isBusy)
        XCTAssertEqual(viewer.session.draft, "")
    }

    /// The next question waits for the answer being written, so it can follow up on it.
    func testAskingOverTheAnswerFollowsUpOnIt() async {
        await askOutLoud()
        await arrives(.firstToken, .spokenAnswer(aloud))
        ear.hears = "and with two?"
        await hold()
        await until("heard") { night.content.question == "and with two?" }
        XCTAssertEqual(night.content.state, .checking)
        XCTAssertEqual(provider.requests.count, 1)
        await finish()
        await until("asked") { provider.requests.count == 2 }
        XCTAssertEqual(provider.requests[1].question, "and with two?")
        XCTAssertEqual(provider.requests[1].history.count, 1)
    }

    func testAPhotoWaitsForTheQuestionThenStaysWithIt() async {
        let photo = QuestionPhoto(jpeg: Data("photo".utf8))
        night.setPhotos([photo])
        XCTAssertEqual(night.content.waiting, [photo])
        XCTAssertEqual(night.content.photos, [])
        await askOutLoud()
        XCTAssertEqual(provider.requests[0].photos, [photo])
        await finish()
        XCTAssertEqual(night.content.photos, [photo])
        XCTAssertEqual(night.content.waiting, [])
        // The next question isn't about it.
        await askOutLoud()
        XCTAssertEqual(provider.requests[1].photos, [])
        XCTAssertEqual(night.content.photos, [])
    }

    func testCancellingAQuestionKeepsItsPhoto() async {
        let photo = QuestionPhoto(jpeg: Data("photo".utf8))
        night.setPhotos([photo])
        await askOutLoud()
        tap()
        XCTAssertEqual(night.content.waiting, [photo])
        night.setPhotos([])
        XCTAssertEqual(night.content.waiting, [])
    }

    func testNothingHeardSaysSoAndAsksNothing() async {
        ear.hears = " "
        await hold()
        await until { night.content.note != nil }
        XCTAssertEqual(night.content.state, .ready)
        XCTAssertTrue(provider.requests.isEmpty)
        ear.hears = batteryQuestion
        night.press()
        XCTAssertNil(night.content.note)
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
        night.sayNews()
        night.sayNews()
        XCTAssertEqual(voice.said.filter { $0 == "No internet connection." }.count, 1)
        XCTAssertEqual(night.content.state, .failed("No internet connection."))
        night.retry()
        await until { provider.requests.count == 2 }
        XCTAssertEqual(provider.requests[1].question, batteryQuestion)
    }

    func testAnEarlierAnswerIsOnlySaidOnDemand() async {
        viewer.present(LiveAnswer(question: batteryQuestion, answer: battery), phase: .done)
        night = GameNightModel(session: viewer.session, ear: ear, voice: voice, language: "en")
        night.sayNews()
        XCTAssertTrue(voice.said.isEmpty)
        XCTAssertEqual(night.content.state, .answered)
    }

    func testLeavingIsQuietAndQuestionsAreReadAgain() async {
        await askOutLoud()
        night.press()
        await until { ear.isRecording }
        night.leave()
        XCTAssertFalse(ear.isRecording)
        XCTAssertFalse(voice.isSpeaking)
        await ask(viewer, "typed", provider)
        XCTAssertEqual(provider.requests.last?.spoken, false)
    }

    func testTheRulebookAndItsAnswerAreBehindShowMe() {
        viewer.present(LiveAnswer(question: batteryQuestion, answer: battery), phase: .done)
        viewer.openGameNight()
        XCTAssertFalse(viewer.sheetVisible)
        viewer.closeGameNight()
        XCTAssertTrue(viewer.sheetVisible)
        viewer.session.isReadOnly = true
        viewer.openGameNight()
        XCTAssertFalse(viewer.isGameNight, "a past session is only read")
    }
}
