/// The microphone as the ask bar uses it: `SpeechInput`, or a scripted one in tests.
@MainActor
protocol SpeechListening: AnyObject {
    var transcript: String { get }
    var level: Float { get }
    var isRecording: Bool { get }
    var error: String? { get }
    func start() async
    @discardableResult func stop() -> String
    func cancel()
}

extension SpeechInput: SpeechListening {}
