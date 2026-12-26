import AVFoundation
import Speech

/// Turns the microphone's buffers into what `SpeechAnalyzer` listens to, on iOS 26: iOS 27 has its own
/// (`AnalyzerInputConverter`). Used on the audio thread only, one buffer at a time.
final class AnalyzerAudioConverter {
    enum Failure: Error { case noFormat, conversion }

    private let output: AVAudioFormat
    /// Made for the format of the buffers that arrive, again if it changes (another microphone).
    private var converter: AVAudioConverter?

    init(output: AVAudioFormat) { self.output = output }

    static func converter(compatibleWith modules: [any SpeechModule]) async throws -> AnalyzerAudioConverter {
        guard let format = await SpeechAnalyzer.bestAvailableAudioFormat(compatibleWith: modules) else { throw Failure.noFormat }
        return AnalyzerAudioConverter(output: format)
    }

    /// Always a new buffer: the microphone reuses its own.
    func convert(_ buffer: AVAudioPCMBuffer) throws -> AVAudioPCMBuffer {
        if converter?.inputFormat != buffer.format {
            converter = AVAudioConverter(from: buffer.format, to: output)
            // No extra samples at the start: the sound stays in step with the clock.
            converter?.primeMethod = .none
        }
        let ratio = output.sampleRate / buffer.format.sampleRate
        let capacity = AVAudioFrameCount((Double(buffer.frameLength) * ratio).rounded(.up)) + 16
        guard let converter, let converted = AVAudioPCMBuffer(pcmFormat: output, frameCapacity: capacity) else { throw Failure.conversion }
        nonisolated(unsafe) var next: AVAudioPCMBuffer? = buffer
        var error: NSError?
        let status = converter.convert(to: converted, error: &error) { _, status in
            defer { next = nil }
            status.pointee = next == nil ? .noDataNow : .haveData
            return next
        }
        guard status != .error else { throw error ?? Failure.conversion }
        return converted
    }
}
