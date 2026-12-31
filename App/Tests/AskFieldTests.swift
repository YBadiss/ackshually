import XCTest
import SwiftUI
import AckshuallyCore
@testable import Ackshually

/// The ask fields (S3): both start with the camera (#192), and photos wait inside the box.
@MainActor
final class AskFieldTests: XCTestCase {
    func testThePhotosWaitInTheBox() async throws {
        for style in [AskField.Style.floating, .inline] {
            for type in [DynamicTypeSize.large, .accessibility3] {
                let size = CGSize(width: 375, height: 500)
                func field(_ photos: [QuestionPhoto]) -> HostedView {
                    HostedView(size: size, typeSize: type) { AskField(text: .constant("Can red build here?"), photos: .constant(photos), voice: AskController(), style: style) { _ in } }
                }
                let empty = field([]), h = field(Fixtures.photos)
                defer { empty.close(); h.close() }
                await empty.settle()
                await h.settle()
                XCTAssertNotNil(empty.frame("addPhoto"))
                XCTAssertNil(empty.frame("questionPhoto"))
                let photo = try XCTUnwrap(h.frame("questionPhoto")), camera = try XCTUnwrap(h.frame("addPhoto")), send = try XCTUnwrap(h.frame("send"))
                XCTAssertEqual(photo.width, photo.height, accuracy: 1)
                XCTAssertLessThanOrEqual(photo.maxY, camera.minY + 1)
                XCTAssertGreaterThanOrEqual(photo.minX, 0)
                XCTAssertLessThanOrEqual(send.maxX, size.width)
                XCTAssertNotNil(h.frame("removePhoto"))
            }
        }
    }
}
