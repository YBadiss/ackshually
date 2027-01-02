import SwiftUI
import PDFKit
import AckshuallyCore

/// An open game's fixtures: Power Plant Rush with its made-up add-ons, its settings and the questions asked about it. Day
/// labels are fixed text, so previews don't depend on the clock.
@MainActor
enum GameFixtures {
    static let sampleID = Library.sampleFileName

    // MARK: Covers

    /// The generated sample's first page, and made-up covers for the made-up add-ons (never a real rulebook).
    static let covers: [String: UIImage] = {
        var c: [String: UIImage] = [:]
        if let page = PDFDocument(url: Fixtures.rulebookURL)?.page(at: 0) {
            c[sampleID] = page.thumbnail(of: CGSize(width: 300, height: 400), for: .cropBox)
        }
        c[Library.sampleExpansionFileName] = madeUpCover("Solar Expansion", color: 0xE0A23A)
        c["storms.pdf"] = madeUpCover("Storms", color: 0x2F5E8C)
        c["harbour.pdf"] = madeUpCover("Harbour", color: 0x3D7A5A)
        c["reference.pdf"] = madeUpCover("Reference", color: 0x7A3D6B)
        c["faq.pdf"] = madeUpCover("FAQ and Errata", color: 0xF2F2F2, text: 0x333333)
        c["loi-de-root.pdf"] = madeUpCover("La Loi de Root", color: 0xC2552B)
        c["riviere.pdf"] = madeUpCover("La Rivière", color: 0x2B7FA8)
        return c
    }()

    /// A plain coloured page with a title band: stands in for an add-on's cover in previews and tests.
    static func madeUpCover(_ title: String, color: UInt32, text: UInt32 = 0xFFFFFF) -> UIImage {
        let size = CGSize(width: 240, height: 320)
        return UIGraphicsImageRenderer(size: size).image { ctx in
            UIColor(hex: color).setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            UIColor(hex: text, alpha: 0.25).setFill()
            ctx.fill(CGRect(x: 0, y: 200, width: size.width, height: 6))
            let style = NSMutableParagraphStyle()
            style.alignment = .center
            (title as NSString).draw(in: CGRect(x: 16, y: 80, width: size.width - 32, height: 120), withAttributes: [
                .font: UIFont.systemFont(ofSize: 30, weight: .heavy), .foregroundColor: UIColor(hex: text), .paragraphStyle: style,
            ])
        }
    }

    // MARK: Settings

    static let withAddOns = GameSettingsContent(title: "Power Plant Rush", books: [
        .init(fileName: sampleID, title: "Power Plant Rush", role: .core, isLastCore: true),
        .init(fileName: Library.sampleExpansionFileName, title: "Solar Expansion", role: .addOn),
        .init(fileName: "storms.pdf", title: "Storms", role: .addOn, inPlay: false),
        .init(fileName: "faq.pdf", title: "FAQ and Errata (2024)", role: .addOn),
    ])

    static let oneBook = GameSettingsContent(title: "Tile Garden", books: [
        .init(fileName: "tile-garden.pdf", title: "Tile Garden", role: .core, isLastCore: true, isOnlyBook: true),
    ])

    /// "Root" with English and French books, made up for the fixtures (generated covers and text, never the real game's
    /// pages), French picked.
    static let twoLanguages = GameSettingsContent(title: "Root", books: [
        .init(fileName: "law-of-root.pdf", title: "Law of Root", role: .core, language: "en"),
        .init(fileName: "loi-de-root.pdf", title: "La Loi de Root", role: .core, language: "fr"),
        .init(fileName: "riverfolk.pdf", title: "Riverfolk", role: .addOn, inPlay: false, language: "en"),
        .init(fileName: "riviere.pdf", title: "La Rivière", role: .addOn, language: "fr"),
        .init(fileName: "faq.pdf", title: "FAQ and Errata (2024)", role: .addOn, inPlay: false, language: "multi"),
    ], languages: ["en", "fr"], language: "fr")

    static func settings(_ content: GameSettingsContent) -> some View {
        GameSettingsView(content: content, covers: covers, actions: .none, onClose: {}).themed()
    }

    // MARK: Questions

    static let questions = PastQuestionsContent(good: [
        .init(id: id("a1"), question: "3 energy and a Battery at end of turn", verdict: "Keep 2 energy on the Battery, discard 1.", rating: true),
    ], days: [
        .init(title: "Tonight", questions: [
            .init(id: id("a3"), question: "When does step 3 start?", verdict: "When the Step 3 card is drawn.", isCurrent: true),
            .init(id: id("a2"), question: "Can I trade a power plant?", verdict: "No: plants can't be traded.", rating: false),
        ]),
        .init(title: "Saturday", questions: [
            .init(id: id("b1"), question: "Can I buy a second Battery?", verdict: "Yes, but only one Battery per player."),
        ]),
    ])

    private static func id(_ end: String) -> UUID { UUID(uuidString: "00000000-0000-0000-0000-0000000000\(end)")! }

    // MARK: Libraries

    /// A library holding the sample with Solar Expansion (ticked) as an add-on, both real generated files.
    static func library() -> LibraryModel {
        let storage = InMemoryLibraryStorage()
        let model = LibraryModel(dependencies: .inMemory(library: storage))
        model.seedSampleSet()
        return model
    }

    /// A library holding "Root" in two languages: the generated English sample as "Law of Root" and a generated French
    /// book ("La Loi de Root", `FixtureRulebook.frenchRootPages`), each with its language, French picked.
    static func frenchLibrary(storage: InMemoryLibraryStorage = InMemoryLibraryStorage()) -> LibraryModel {
        let model = LibraryModel(dependencies: .inMemory(library: storage))
        model.preferredLanguages = ["fr", "en"]
        model.seedTwoLanguages()
        return model
    }
}
