import AVFoundation
import XCTest
@testable import Ackshually

/// Dictation's sound on iOS 26 (iOS 27 has the system's converter).
final class AnalyzerAudioConverterTests: XCTestCase {
    /// A second of a 440 Hz tone at the microphone's rate, in tap-sized buffers, stays a second of 440 Hz.
    func testConvertsTheMicrophonesSound() throws {
        for (rate, channels) in [(48_000.0, 1), (44_100.0, 1), (24_000.0, 1), (16_000.0, 1), (48_000.0, 2)] {
            let input = try XCTUnwrap(AVAudioFormat(standardFormatWithSampleRate: rate, channels: AVAudioChannelCount(channels)))
            let output = try XCTUnwrap(AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000, channels: 1, interleaved: true))
            let converter = AnalyzerAudioConverter(output: output)
            var samples: [Int16] = []
            var sent = 0
            while sent < Int(rate) {
                let count = min(1024, Int(rate) - sent)
                let converted = try converter.convert(try tone(input, from: sent, count: count))
                XCTAssertEqual(converted.format, output)
                samples += UnsafeBufferPointer(start: try XCTUnwrap(converted.int16ChannelData)[0], count: Int(converted.frameLength))
                sent += count
            }
            let what = "\(Int(rate)) Hz, \(channels) channel(s)"
            XCTAssertEqual(Double(samples.count), 16_000, accuracy: 200, what)
            let crossings = zip(samples, samples.dropFirst()).count { ($0 < 0) != ($1 < 0) }
            XCTAssertEqual(Double(crossings), 880, accuracy: 20, what)
            XCTAssertGreaterThan(samples.max() ?? 0, 10_000, what)
        }
    }

    /// Another microphone (AirPods) mid-way: the new format is converted too.
    func testFollowsAFormatChange() throws {
        let output = try XCTUnwrap(AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16_000, channels: 1, interleaved: true))
        let converter = AnalyzerAudioConverter(output: output)
        for rate in [48_000.0, 24_000.0] {
            let input = try XCTUnwrap(AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1))
            XCTAssertGreaterThan(try converter.convert(try tone(input, from: 0, count: 4096)).frameLength, 1000)
        }
    }

    private func tone(_ format: AVAudioFormat, from start: Int, count: Int) throws -> AVAudioPCMBuffer {
        let buffer = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count)))
        buffer.frameLength = AVAudioFrameCount(count)
        let channels = try XCTUnwrap(buffer.floatChannelData)
        for c in 0..<Int(format.channelCount) {
            for i in 0..<count { channels[c][i] = Float(0.5 * sin(2 * .pi * 440 * Double(start + i) / format.sampleRate)) }
        }
        return buffer
    }
}
