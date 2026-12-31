import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers
import XCTest
@testable import AckshuallyCore

final class QuestionPhotoTests: XCTestCase {
    /// A camera's picture: big, lying on its side, with where it was taken.
    private func picture(_ w: Int, _ h: Int) -> Data {
        let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpaceCreateDeviceRGB(),
                          bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        let out = NSMutableData()
        let to = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil)!
        CGImageDestinationAddImage(to, c.makeImage()!, [
            kCGImagePropertyOrientation: 6,
            kCGImagePropertyGPSDictionary: [kCGImagePropertyGPSLatitude: 48.85, kCGImagePropertyGPSLatitudeRef: "N"],
        ] as CFDictionary)
        CGImageDestinationFinalize(to)
        return out as Data
    }

    private func properties(_ d: Data) -> [CFString: Any] {
        CGImageSourceCopyPropertiesAtIndex(CGImageSourceCreateWithData(d as CFData, nil)!, 0, nil) as! [CFString: Any]
    }

    func testMadeSmallAndUprightWithoutThePlace() throws {
        let from = picture(4000, 3000)
        XCTAssertNotNil(properties(from)[kCGImagePropertyGPSDictionary])
        let p = properties(try XCTUnwrap(QuestionPhoto(reducing: from)?.jpeg))
        XCTAssertNil(p[kCGImagePropertyGPSDictionary])
        XCTAssertEqual(p[kCGImagePropertyPixelWidth] as? Int, 1643)
        XCTAssertEqual(p[kCGImagePropertyPixelHeight] as? Int, 2190)
        XCTAssertEqual(p[kCGImagePropertyOrientation] as? Int ?? 1, 1)
    }

    func testAsBigAsTheModelSees() {
        XCTAssertEqual(QuestionPhoto.side(width: 4032, height: 3024), 2190)
        XCTAssertEqual(QuestionPhoto.side(width: 8000, height: 2000), 2576, "a wide one")
        XCTAssertEqual(QuestionPhoto.side(width: 800, height: 600), 800, "never made bigger")
    }

    func testNotAPicture() { XCTAssertNil(QuestionPhoto(reducing: Data("hello".utf8))) }

    func testSentWithItsQuestionAndNamedInTheNext() throws {
        let photo = QuestionPhoto(jpeg: Data([0xFF, 0xD8, 0xFF]))
        var r = AnswerRequest(pdf: Data("%PDF".utf8), documentTitle: "Root", question: "Can I?",
                              history: [Turn(question: "Before", photos: [photo.id], answer: nil, rawAssistantText: "{}")])
        r.photos = [photo, photo]
        let provider = ServerEngineProvider(config: .init(baseURL: URL(string: "https://x.test")!, token: "t"))
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: provider.requestBody(for: r)) as? [String: Any])
        XCTAssertEqual(body["photos"] as? [String], ["/9j/", "/9j/"])
        XCTAssertEqual((body["history"] as? [[String: Any]])?.first?["photos"] as? [String], [photo.id])
    }

    func testATurnKeepsItsPhotoThroughTheServer() throws {
        let answer = Answer(restatedQuestion: "", verdict: "Yes", confidence: .stated, branches: [], assumptions: [], steps: [], needsWeb: false)
        let turn = SessionTurn(question: "Q", photos: [String(repeating: "a", count: 64)], answer: answer, rawAssistantText: "{}",
                               books: [BookFile.name(fingerprint: String(repeating: "b", count: 64))])
        let synced = try XCTUnwrap(SyncedTurn(turn, session: "s"))
        XCTAssertEqual(synced.turn?.photos, turn.photos)
        XCTAssertEqual(turn.conversationTurn.photos, turn.photos)
    }
}
