import UIKit
import PDFKit

/// Scan the Pages (#56): the scanner's page images as one PDF, each page 612 pt wide (US Letter's width) at the
/// image's own aspect, JPEG-compressed, titled "Scan 28 Nov". It has no text layer: the server reads it (OCR) once
/// it is uploaded, like any scanned PDF.
enum ScannedPDF {
    static let pageWidth: CGFloat = 612

    /// "Scan 28 Nov": the review sheet's suggested title until the user renames it.
    static func title(on date: Date = .now) -> String {
        String(localized: "Scan \(date.formatted(.dateTime.day().month(.abbreviated)))", comment: "Title of a scanned rulebook; the day it was scanned")
    }

    static func data(from images: [UIImage], title: String) -> Data? {
        let doc = PDFDocument()
        for image in images where image.size.width > 0 && image.size.height > 0 {
            let box = CGRect(x: 0, y: 0, width: pageWidth, height: (pageWidth * image.size.height / image.size.width).rounded())
            guard let page = PDFPage(image: image, options: [.mediaBox: box, .compressionQuality: 0.7, .upscaleIfSmaller: true])
            else { continue }
            doc.insert(page, at: doc.pageCount)
        }
        guard doc.pageCount > 0 else { return nil }
        doc.documentAttributes = [PDFDocumentAttribute.titleAttribute: title, PDFDocumentAttribute.creatorAttribute: "ackshually · Scan Pages"]
        return doc.dataRepresentation()
    }

    /// Writes the PDF to `folder` as "<title>.pdf" (a free name); the review then copies it into the library.
    static func write(_ images: [UIImage], title: String, in folder: URL) throws -> URL {
        guard let data = data(from: images, title: title) else { throw CocoaError(.fileWriteUnknown) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = Library.uniqueURL(for: "\(title).pdf", in: folder)
        try data.write(to: url, options: .atomic)
        return url
    }
}
