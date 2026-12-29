import XCTest
import Synchronization
@testable import Ackshually

/// The server's voice (`ServerVoice`): lines in order, the phone's voice when the server's can't come, nothing paid twice.
@MainActor
final class ServerVoiceTests: XCTestCase {
    private final class Lines: SpokenLines {
        let asked = Mutex<[String]>([])
        let audio: Data?
        init(_ audio: Data?) { self.audio = audio }
        func audio(_ text: String, language: String, voice: VoiceChoice) async throws -> Data {
            asked.withLock { $0.append("\(voice.rawValue) \(text)") }
            guard let audio else { throw URLError(.notConnectedToInternet) }
            return audio
        }
        var all: [String] { asked.withLock { $0 } }
    }

    private final class Phone: SpeechOutput {
        var isSpeaking = false
        var level: Float = 0.5
        var said: [String] = []
        func speak(_ text: String, language: String) { said.append(text); isSpeaking = true }
        func stop() { isSpeaking = false }
    }

    /// A tenth of a second of a tone, as WAV.
    private static let tone: Data = {
        let samples = (0..<1600).map { Int16(12_000 * sin(Double($0) * 0.3)) }
        var d = Data()
        func u32(_ n: Int) { withUnsafeBytes(of: UInt32(n).littleEndian) { d.append(contentsOf: $0) } }
        func u16(_ n: Int) { withUnsafeBytes(of: UInt16(n).littleEndian) { d.append(contentsOf: $0) } }
        d.append(contentsOf: "RIFF".utf8); u32(36 + 3200); d.append(contentsOf: "WAVEfmt ".utf8)
        u32(16); u16(1); u16(1); u32(16_000); u32(32_000); u16(2); u16(16)
        d.append(contentsOf: "data".utf8); u32(3200)
        for s in samples { withUnsafeBytes(of: s.littleEndian) { d.append(contentsOf: $0) } }
        return d
    }()

    /// Sound takes real time.
    private func soon(line: UInt = #line, _ done: () -> Bool) async {
        for _ in 0..<500 where !done() { try? await Task.sleep(for: .milliseconds(10)) }
        XCTAssertTrue(done(), line: line)
    }

    func testThePhonesVoiceSpeaksInOrderWhenTheServersCannot() async {
        let phone = Phone()
        let voice = ServerVoice(lines: Lines(nil), settings: InMemorySettings(), phone: phone)
        voice.speak("No.", language: "en")
        voice.speak("Because.", language: "en")
        XCTAssertTrue(voice.isSpeaking)
        XCTAssertTrue(voice.isPending, "no sound yet")
        await soon { phone.said == ["No."] }
        XCTAssertFalse(voice.isPending)
        await soon { voice.level == 0.5 }
        phone.isSpeaking = false
        await soon { phone.said == ["No.", "Because."] }
        phone.isSpeaking = false
        await soon { !voice.isSpeaking }
        XCTAssertEqual(voice.level, 0)
    }

    func testAPreparedLineIsNotAskedForAgainUntilTheVoiceChanges() async {
        let lines = Lines(Self.tone), phone = Phone(), settings = InMemorySettings()
        let voice = ServerVoice(lines: lines, settings: settings, phone: phone)
        voice.prepare(["Let me check."], language: "en")
        for _ in 0..<2 {
            voice.speak("Let me check.", language: "en")
            await soon { !voice.isSpeaking }
        }
        XCTAssertEqual(lines.all, ["woman Let me check."])
        XCTAssertEqual(phone.said, [], "the server's voice was heard")
        settings.voice = .man
        voice.speak("Let me check.", language: "en")
        await soon { !voice.isSpeaking }
        XCTAssertEqual(lines.all.last, "man Let me check.")
    }

    func testStopDropsWhatWasStillToSay() async {
        let phone = Phone()
        let voice = ServerVoice(lines: Lines(nil), settings: InMemorySettings(), phone: phone)
        voice.speak("No.", language: "en")
        voice.speak("Because.", language: "en")
        await soon { phone.said == ["No."] }
        voice.stop()
        XCTAssertFalse(voice.isSpeaking)
        XCTAssertFalse(phone.isSpeaking)
        voice.speak("Yes.", language: "en")
        await soon { phone.said == ["No.", "Yes."] }
        voice.stop()
    }
}
