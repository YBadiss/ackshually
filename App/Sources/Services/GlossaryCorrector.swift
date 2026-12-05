import Foundation

/// The speech model takes no hints, so its transcript is corrected afterwards: a run of words that is close to one of
/// the game's terms (folded: case, accents and punctuation ignored; at most one edit in five letters) becomes that term.
/// Longer terms first; words that already are the term (in any case) and short words are left alone.
struct GlossaryCorrector: Sendable {
    /// Single words shorter than this are never replaced ("card" for "cards").
    static let minWordLength = 6
    static let maxEditRatio = 0.2

    private struct Term { var text: String; var folded: String; var words: Int }
    private let terms: [Term]

    init(terms: [String]) {
        self.terms = terms
            .map { t in Term(text: t, folded: Self.fold(t), words: t.split(separator: " ").count) }
            .filter { $0.folded.count >= Self.minWordLength }
            .sorted { ($0.words, $0.folded.count) > ($1.words, $1.folded.count) }
    }

    func correct(_ transcript: String) -> String {
        var words = transcript.split(separator: " ", omittingEmptySubsequences: true).map(String.init)
        guard !words.isEmpty, !terms.isEmpty else { return transcript }
        var fixed = Array(repeating: false, count: words.count)
        for term in terms where term.words <= words.count {
            var i = 0
            while i + term.words <= words.count {
                let range = i..<(i + term.words)
                guard !fixed[range].contains(true) else { i += 1; continue }
                let folded = Self.fold(words[range].joined(separator: " "))
                let d = Self.distance(folded, term.folded)
                if d <= Int(Double(term.folded.count) * Self.maxEditRatio) {
                    // What was said stays when only its case differs; otherwise it becomes the term (accents
                    // included), keeping the trailing punctuation.
                    let said = words[range].joined(separator: " ").trimmingCharacters(in: .punctuationCharacters)
                    if said.compare(term.text, options: .caseInsensitive) != .orderedSame {
                        let tail = String(words[range.upperBound - 1].reversed().prefix { $0.isPunctuation }.reversed())
                        words.replaceSubrange(range, with: [term.text + tail] + Array(repeating: "", count: term.words - 1))
                    }
                    for j in range { fixed[j] = true }
                    i += term.words
                } else {
                    i += 1
                }
            }
        }
        return words.filter { !$0.isEmpty }.joined(separator: " ")
    }

    static func fold(_ s: String) -> String {
        s.folding(options: [.caseInsensitive, .diacriticInsensitive], locale: nil)
            .unicodeScalars.filter { !CharacterSet.punctuationCharacters.contains($0) }
            .map(String.init).joined()
            .split(separator: " ").joined(separator: " ")
    }

    /// Levenshtein distance.
    static func distance(_ a: String, _ b: String) -> Int {
        let a = Array(a), b = Array(b)
        if a.isEmpty || b.isEmpty { return max(a.count, b.count) }
        var row = Array(0...b.count)
        for i in 1...a.count {
            var prev = row[0]
            row[0] = i
            for j in 1...b.count {
                let cur = row[j]
                row[j] = min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] == b[j - 1] ? 0 : 1))
                prev = cur
            }
        }
        return row[b.count]
    }
}
