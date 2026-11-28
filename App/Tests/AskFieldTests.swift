import XCTest
@testable import Ackshually

/// The ask fields (S3).
final class AskFieldTests: XCTestCase {
    /// #35: typing asks the rules referee, it doesn't search the PDF: no magnifying glass. Both ask fields (over
    /// the PDF and the follow-up on the sheet) start with the same ask symbol.
    func testBothAskFieldsUseTheAskSymbolNotSearch() {
        XCTAssertEqual(AskField.Style.floating.symbol, "text.bubble")
        XCTAssertEqual(AskField.Style.inline.symbol, "text.bubble")
        XCTAssertFalse(AskField.Style.floating.symbol.contains("magnifyingglass"))
    }
}
