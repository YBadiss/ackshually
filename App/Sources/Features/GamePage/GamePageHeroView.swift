import SwiftUI
import CoreImage
import AckshuallyCore

/// PROTOTYPE (#71, option B): the ongoing session as a hero pile of covers on a tint taken from the top cover, New
/// Session as a carousel of covers. Shown instead of `GamePageView` with `-heroProto YES`. Not for merging as is.
struct GamePageHeroView: View {
    var content: GamePageContent
    var actions: GamePageActions
    var covers: [String: UIImage]
    var loadCover: (String, Int, CGFloat) async -> Void
    @Environment(\.displayScale) private var displayScale

    /// Prototype only: `-protoAddOns N` pretends the ongoing session has the game's first N add-ons.
    private var session: GamePageContent.Session? {
        guard var s = content.ongoing else { return nil }
        if let n = UserDefaults.standard.object(forKey: "protoAddOns") as? String, let n = Int(n) {
            let core = content.books.filter { $0.role == .core }, adds = Array(content.books.filter { $0.role == .addOn }.prefix(n))
            s.bookFiles = (core + adds).map(\.fileName)
            s.addOns = adds.map(\.title)
        }
        return s
    }

    /// The session's books, add-ons on top; at most 4 drawn.
    private var pileFiles: [String] { Array((session?.bookFiles ?? []).suffix(4)) }
    private var hiddenCount: Int { max(0, (session?.bookFiles.count ?? 0) - 4) }

    private var inPlayCount: Int { content.books.filter(\.inPlay).count }

    private var tint: Color {
        guard let top = pileFiles.last, let img = covers[top], let c = img.heroTint else { return .indigo }
        return Color(uiColor: c)
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                if let ongoing = session { hero(ongoing) }
                newSession
                more
            }
        }
        .scrollClipDisabled()
        .background(Color(.systemGroupedBackground))
        .navigationTitle(content.gameTitle)
        .navigationBarTitleDisplayMode(.inline)
        .toolbarColorScheme(content.ongoing == nil ? nil : .dark, for: .navigationBar)
        .task {
            for b in content.books { await loadCover(b.fileName, 600, displayScale) }
        }
    }

    private func hero(_ ongoing: GamePageContent.Session) -> some View {
        VStack(spacing: 14) {
            CoverPile(images: pileFiles.map { covers[$0] })
                .frame(height: 210)
                .overlay(alignment: .bottomTrailing) {
                    if hiddenCount > 0 {
                        Text("+\(hiddenCount)")
                            .font(.subheadline.bold())
                            .padding(.horizontal, 10).padding(.vertical, 4)
                            .background(.black.opacity(0.55), in: .capsule)
                            .foregroundStyle(.white)
                            .offset(x: -70, y: -6)
                    }
                }
            VStack(spacing: 4) {
                Text("\(ongoing.started) · \(ongoing.questionText)").font(.headline)
                Text(withLine(ongoing.addOns)).font(.subheadline).opacity(0.8)
            }
            .foregroundStyle(.white)
            .multilineTextAlignment(.center)
            .lineLimit(1)
            .padding(.horizontal)
            HStack(spacing: 12) {
                Button(action: actions.continueSession) {
                    Label("Continue", systemImage: "play.fill").fontWeight(.semibold).foregroundStyle(tint)
                }
                .buttonStyle(.borderedProminent)
                .tint(.white)
                Button("End", action: actions.endSession)
                    .buttonStyle(.bordered)
                    .tint(.white)
            }
            .controlSize(.large)
        }
        .frame(maxWidth: .infinity)
        .padding(.bottom, 28)
        .background {
            LinearGradient(colors: [tint.mix(with: .white, by: 0.12), tint.mix(with: .black, by: 0.4)],
                           startPoint: .top, endPoint: .bottom)
                .padding(.top, -600)
        }
    }

    /// "With Riverfolk and Marauder", "With Riverfolk, Marauder and 3 more", "Base game only".
    private func withLine(_ addOns: [String]) -> String {
        switch addOns.count {
        case 0: "Base game only"
        case 1: "With \(addOns[0])"
        case 2: "With \(addOns[0]) and \(addOns[1])"
        default: "With \(addOns[0]), \(addOns[1]) and \(addOns.count - 2) more"
        }
    }

    private var newSession: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("New Session").font(.title2.bold()).padding(.horizontal)
            ScrollView(.horizontal) {
                LazyHStack(alignment: .top, spacing: 14) {
                    ForEach(content.books) { tile($0) }
                    addTile
                }
                .padding(.horizontal)
                .scrollTargetLayout()
            }
            .scrollIndicators(.hidden)
            .scrollTargetBehavior(.viewAligned)
            .defaultScrollAnchor(UserDefaults.standard.bool(forKey: "protoScrollEnd") ? .trailing : .leading)
            Button(action: actions.startSession) {
                Label("Start Session · \(inPlayCount) books", systemImage: "play.fill")
                    .fontWeight(.semibold)
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .padding(.horizontal)
        }
        .padding(.top, 24)
    }

    private func tile(_ b: GamePageContent.Book) -> some View {
        Button { if b.role != .core { actions.toggle(b.fileName) } } label: {
            VStack(spacing: 6) {
                CoverImage(image: covers[b.fileName], fill: true)
                    .frame(width: 118, height: 158)
                    .saturation(b.inPlay ? 1 : 0.15)
                    .opacity(b.inPlay ? 1 : 0.5)
                    .overlay(alignment: .topTrailing) { if b.role != .core { badge(b).padding(6) } }
                Text(b.role == .core ? "\(b.title) · Core" : b.title)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .frame(width: 118)
            }
        }
        .buttonStyle(.plain)
    }

    /// Ticked: a filled circle in the Start Session colour with a white ring. Not ticked: an empty white circle with a
    /// dark outline. Both have a shadow so they read on any cover.
    @ViewBuilder private func badge(_ b: GamePageContent.Book) -> some View {
        ZStack {
            if b.inPlay {
                Circle().fill(.white).frame(width: 30, height: 30)
                Circle().fill(Color.accentColor).frame(width: 25, height: 25)
                Image(systemName: "checkmark").font(.system(size: 13, weight: .heavy)).foregroundStyle(.white)
            } else {
                Circle().fill(.white.opacity(0.9)).frame(width: 28, height: 28)
                Circle().strokeBorder(.black.opacity(0.45), lineWidth: 1.5).frame(width: 28, height: 28)
            }
        }
        .shadow(color: .black.opacity(0.4), radius: 3, y: 1)
    }

    private var addTile: some View {
        Button(action: actions.addBooks) {
            VStack(spacing: 6) {
                RoundedRectangle(cornerRadius: 6)
                    .strokeBorder(.secondary, style: StrokeStyle(lineWidth: 1.5, dash: [5]))
                    .frame(width: 118, height: 158)
                    .overlay { Image(systemName: "plus").font(.title) }
                Text("Add").font(.caption)
            }
            .foregroundStyle(Color.accentColor)
        }
        .buttonStyle(.plain)
    }

    private var more: some View {
        VStack(alignment: .leading, spacing: 8) {
            if !content.past.isEmpty {
                Text("Past Sessions").font(.title3.bold()).padding(.horizontal).padding(.top, 28)
                VStack(spacing: 0) {
                    ForEach(content.past) { s in
                        HStack {
                            VStack(alignment: .leading) {
                                Text(s.day)
                                Text(s.detail).font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "chevron.right").foregroundStyle(.tertiary)
                        }
                        .padding(12)
                    }
                }
                .background(Color(.secondarySystemGroupedBackground), in: .rect(cornerRadius: 14))
                .padding(.horizontal)
            }
        }
        .padding(.bottom, 40)
    }
}

/// The books in play, fanned like papers dropped on a table.
private struct CoverPile: View {
    var images: [UIImage?]

    var body: some View {
        let n = images.count
        ZStack {
            ForEach(Array(images.enumerated()), id: \.offset) { i, img in
                let t = n > 1 ? Double(i) / Double(n - 1) - 0.5 : 0
                CoverImage(image: img, fill: true)
                    .frame(width: 130, height: 174)
                    .rotationEffect(.degrees(t * 22))
                    .offset(x: t * 96, y: abs(t) * 16)
            }
        }
    }
}

private struct CoverImage: View {
    var image: UIImage?
    var fill: Bool

    var body: some View {
        Group {
            if let image, fill {
                // Takes the size it's given and crops the page to it, so every tile is the same height.
                Color.clear.overlay { Image(uiImage: image).resizable().scaledToFill() }
            } else if let image {
                Image(uiImage: image).resizable().aspectRatio(contentMode: .fit)
            } else {
                Rectangle().fill(.gray.opacity(0.3)).aspectRatio(3 / 4, contentMode: .fit)
            }
        }
        .clipShape(.rect(cornerRadius: 5))
        .shadow(color: .black.opacity(0.35), radius: 8, y: 4)
    }
}

private extension UIImage {
    /// The page's average colour, made dark and saturated enough to carry white text.
    var heroTint: UIColor? {
        guard let ci = CIImage(image: self),
              let out = CIFilter(name: "CIAreaAverage",
                                 parameters: [kCIInputImageKey: ci, kCIInputExtentKey: CIVector(cgRect: ci.extent)])?.outputImage
        else { return nil }
        var px = [UInt8](repeating: 0, count: 4)
        CIContext().render(out, toBitmap: &px, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1),
                           format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
        let avg = UIColor(red: CGFloat(px[0]) / 255, green: CGFloat(px[1]) / 255, blue: CGFloat(px[2]) / 255, alpha: 1)
        var h: CGFloat = 0, s: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        avg.getHue(&h, saturation: &s, brightness: &b, alpha: &a)
        return UIColor(hue: h, saturation: max(s, 0.45), brightness: min(b, 0.55), alpha: 1)
    }
}
