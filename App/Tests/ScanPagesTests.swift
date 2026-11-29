import XCTest
import PDFKit
import AckshuallyCore
@testable import Ackshually

/// Scan Pages (#56): the scanner's page images become one PDF (US Letter width, each page at its image's aspect,
/// titled "Scan 28 Nov", no text layer: the server reads it), which goes to the server at once and opens the same
/// review as picked files. Page images come from the generated sample (Power Plant Rush), never real rulebooks.
@MainActor
final class ScanPagesTests: XCTestCase {
    /// Pictures of the sample's pages, as the scanner would hand them over (one a little wider, like a crop).
    private func scans() throws -> [UIImage] {
        let url = FileManager.default.temporaryDirectory.appending(path: "scan-src-\(UUID().uuidString).pdf")
        try FixtureRulebook.write(to: url)
        let doc = try XCTUnwrap(PDFDocument(url: url))
        return [
            try XCTUnwrap(doc.page(at: 1)).thumbnail(of: CGSize(width: 1275, height: 1650), for: .mediaBox),
            try XCTUnwrap(doc.page(at: 2)).thumbnail(of: CGSize(width: 1400, height: 1650), for: .mediaBox),
        ]
    }

    func testPagesBecomeOnePDFWithoutText() throws {
        let images = try scans()
        let data = try XCTUnwrap(ScannedPDF.data(from: images, title: "Scan 28 Nov"))
        let doc = try XCTUnwrap(PDFDocument(data: data))
        XCTAssertEqual(doc.pageCount, 2)
        for (i, image) in images.enumerated() {
            let box = try XCTUnwrap(doc.page(at: i)).bounds(for: .mediaBox)
            XCTAssertEqual(box.width, 612, accuracy: 0.5)
            XCTAssertEqual(box.height / box.width, image.size.height / image.size.width, accuracy: 0.01, "the image's aspect")
            XCTAssertTrue((doc.page(at: i)?.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                          "no text layer: the server's OCR adds it")
        }
        XCTAssertEqual(doc.documentAttributes?[PDFDocumentAttribute.titleAttribute] as? String, "Scan 28 Nov")
        XCTAssertNil(ScannedPDF.data(from: [], title: "Scan"), "nothing scanned, no PDF")
    }

    func testTitleIsTheDay() {
        let d = DateComponents(calendar: .current, year: 2026, month: 11, day: 28).date!
        // The day and month follow the locale ("Scan 28 nov." in French, "Scan Nov 28" on CI's en_US).
        let title = ScannedPDF.title(on: d)
        XCTAssertTrue(title.hasPrefix("Scan "), title)
        XCTAssertTrue(title.contains("28"), title)
    }

    /// Save in the scanner: the PDF goes to the server (it starts reading while the user reviews) and the review opens
    /// with it, titled from the scan, as for picked files.
    func testScanUploadsAndOpensTheReview() async throws {
        let server = ScriptedPreparation(available: true)
        let storage = InMemoryLibraryStorage(folder: FileManager.default.temporaryDirectory
            .appending(path: "scan-tests-\(UUID().uuidString)", directoryHint: .isDirectory))
        let l = LibraryModel(dependencies: .inMemory(library: storage, suggestions: ScriptedSuggestions(reply: nil), preparation: server))
        l.addScan(try scans())
        for _ in 0..<500 where l.review == nil || server.uploads == 0 { try await Task.sleep(for: .milliseconds(10)) }
        let review = try XCTUnwrap(l.review, "the review opens")
        XCTAssertEqual(server.uploads, 1, "sent for OCR right away")
        let books = review.sorting + review.groups.flatMap(\.books)
        XCTAssertEqual(books.count, 1)
        XCTAssertTrue(books[0].title.hasPrefix("Scan "), books[0].title)
        XCTAssertTrue(FileManager.default.fileExists(atPath: storage.url(for: books[0].fileName).path), "copied into the library")
    }
}
