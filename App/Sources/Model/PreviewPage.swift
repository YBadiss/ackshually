import Foundation
import AckshuallyCore

/// A found book opened in the in-app browser (S15): its URL, which is the PDF for a direct link, else the page.
/// Only web addresses: the browser can't open anything else.
struct PreviewPage: Identifiable, Equatable {
    let url: URL
    var id: URL { url }

    init?(_ book: FoundRulebook) {
        guard let scheme = book.url.scheme?.lowercased(), scheme == "https" || scheme == "http" else { return nil }
        url = book.url
    }
}
