import CryptoKit
import Foundation

/// A book's name in the library folder: the fingerprint (sha256) of the PDF that was picked, "<64 hex>.pdf", so the
/// same book has the same name on every device and on the server (#141). It stays when the server's OCR'd copy takes
/// the file's place. Only the generated sample's files have names of their own: they never leave the device.
public enum BookFile {
    public static func name(fingerprint: String) -> String { fingerprint + ".pdf" }

    /// nil: not a fingerprint name (the sample's, or a file from before the conversion).
    public static func fingerprint(of fileName: String) -> String? {
        guard fileName.hasSuffix(".pdf") else { return nil }
        let id = fileName.dropLast(4)
        return id.utf8.count == 64 && id.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) } ? String(id) : nil
    }

    /// The id the server knows a library file by: its name says it, whatever copy the file holds now; a file just picked
    /// has no such name yet, and its bytes are the original.
    public static func serverID(fileName: String?, pdf: Data) -> String {
        fileName.flatMap(fingerprint(of:)) ?? hex(SHA256.hash(data: pdf))
    }

    public static func fingerprint(ofFileAt url: URL) throws -> String {
        hex(SHA256.hash(data: try Data(contentsOf: url, options: .mappedIfSafe)))
    }

    /// For a book that past answers name but whose file is long gone: nobody can know its fingerprint any more, and
    /// the answers still need one.
    static func nameOfRemoved(_ fileName: String) -> String {
        name(fingerprint: hex(SHA256.hash(data: Data("removed book: \(fileName)".utf8))))
    }

    private static func hex(_ d: SHA256.Digest) -> String { d.map { String(format: "%02x", $0) }.joined() }
}
