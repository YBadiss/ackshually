import UIKit

/// The game page hero's backdrop (S13): the top cover's average colour, darkened and saturated so white text stays
/// readable. Grey, white or black covers have no colour to take (nil): the hero uses the theme's fallback instead.
enum CoverTint {
    /// Below this saturation the average is a grey: no tint of its own.
    static let minSaturation: CGFloat = 0.12
    /// The backdrop is at least this saturated, and at most this bright (white text on it).
    static let saturation: CGFloat = 0.45
    static let maxBrightness: CGFloat = 0.55

    static func backdrop(for image: UIImage?) -> UIColor? {
        guard let average = image.flatMap(averageColor) else { return nil }
        var h: CGFloat = 0, s: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        average.getHue(&h, saturation: &s, brightness: &b, alpha: &a)
        guard s >= minSaturation, b > 0.08 else { return nil }
        return UIColor(hue: h, saturation: max(s, saturation), brightness: min(b, maxBrightness), alpha: 1)
    }

    /// The image drawn small (16 × 16), its pixels averaged: its average colour.
    static func averageColor(_ image: UIImage) -> UIColor? {
        let n = 16
        var px = [UInt8](repeating: 0, count: n * n * 4)
        let drawn = px.withUnsafeMutableBytes { buf -> Bool in
            guard let ctx = CGContext(data: buf.baseAddress, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4,
                                      space: CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
            ctx.interpolationQuality = .medium
            UIGraphicsPushContext(ctx)
            image.draw(in: CGRect(x: 0, y: 0, width: n, height: n))
            UIGraphicsPopContext()
            return true
        }
        guard drawn else { return nil }
        var sum = [CGFloat](repeating: 0, count: 4)
        for i in stride(from: 0, to: px.count, by: 4) {
            for c in 0..<4 { sum[c] += CGFloat(px[i + c]) }
        }
        guard sum[3] > 0 else { return nil }
        // Premultiplied: dividing by the summed alpha un-premultiplies the average.
        return UIColor(red: sum[0] / sum[3], green: sum[1] / sum[3], blue: sum[2] / sum[3], alpha: 1)
    }
}
