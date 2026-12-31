import CryptoKit
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// A photo that goes with a question (#192): the table, a card.
public struct QuestionPhoto: Equatable, Sendable, Identifiable {
    /// sha256 of its bytes: what a turn, and the server, name it by.
    public let id: String
    /// nil: an earlier question's, not read yet.
    public let jpeg: Data?

    /// An earlier question's.
    public init(id: String) {
        self.id = id
        jpeg = nil
    }

    public init(jpeg: Data) {
        id = SHA256.hash(data: jpeg).map { String(format: "%02x", $0) }.joined()
        self.jpeg = jpeg
    }

    /// How many a question can have.
    public static let most = 4
    /// The most the model sees of a picture, in pixels.
    static let longestSide = 2576.0
    static let mostPixels = 3_600_000.0
    /// Under the server's limit (`Server/src/photos.ts`).
    static let maxBytes = 1_350_000

    /// A picture from the camera, the photo library or a file, made small and upright, without what the camera wrote in it (the
    /// place, the date, the phone). nil: not a picture. Slow: call it off the main thread.
    public init?(reducing picture: Data) {
        guard let source = CGImageSourceCreateWithData(picture as CFData, nil),
              let size = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              let width = size[kCGImagePropertyPixelWidth] as? Double, let height = size[kCGImagePropertyPixelHeight] as? Double,
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                  kCGImageSourceCreateThumbnailFromImageAlways: true,
                  kCGImageSourceCreateThumbnailWithTransform: true,
                  kCGImageSourceThumbnailMaxPixelSize: Self.side(width: width, height: height),
              ] as CFDictionary) else { return nil }
        for quality in [0.75, 0.5, 0.25] {
            let out = NSMutableData()
            guard let to = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
            CGImageDestinationAddImage(to, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
            guard CGImageDestinationFinalize(to) else { return nil }
            if out.length <= Self.maxBytes {
                self.init(jpeg: out as Data)
                return
            }
        }
        return nil
    }
}

extension QuestionPhoto {
    /// The longest side of a picture of this size once small enough.
    static func side(width: Double, height: Double) -> Int {
        let scale = min(1, longestSide / max(width, height), (mostPixels / (width * height)).squareRoot())
        return Int(max(width, height) * scale)
    }
}

extension [QuestionPhoto] {
    /// Another one for the question: not twice the same, nor more than it can have.
    public mutating func add(_ photo: QuestionPhoto) {
        if count < QuestionPhoto.most, !contains(where: { $0.id == photo.id }) { append(photo) }
    }
}
