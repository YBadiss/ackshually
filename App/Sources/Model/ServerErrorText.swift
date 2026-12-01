import Foundation
import AckshuallyCore

/// The server's Find Online error codes (#102, `Server/src/find/download.ts` › `FetchCode`) as the app says them, in the
/// app's language. An unknown code (a newer server) falls back to the server's English message.
enum ServerErrorText {
    static func text(code: String?, params: [String: String], fallback: String) -> String {
        switch code {
        case "bad_url": String(localized: "Not a web address", comment: "Find Online: a row's link can't be downloaded")
        case "not_publisher": String(localized: "Not from the publisher", comment: "Find Online: the link is a re-host, not the publisher's site")
        case "blocked_address": String(localized: "Can't download from that address", comment: "Find Online: a private or local address")
        case "cancelled": String(localized: "Cancelled", comment: "Find Online: the download was cancelled")
        case "site_timeout": String(localized: "The site took too long", comment: "Find Online: download error")
        case "site_unreachable": String(localized: "Couldn't reach the site", comment: "Find Online: download error")
        case "too_many_redirects": String(localized: "Too many redirects", comment: "Find Online: download error")
        case "site_blocked":
            String(localized: "The site doesn't allow app downloads. Open it in the browser.", comment: "Find Online: the site blocks downloads that aren't a person's")
        case "file_gone": String(localized: "The file is gone from the site", comment: "Find Online: 404 on the publisher's site")
        case "site_error":
            String(localized: "The site answered \(params["status"] ?? "?")", comment: "Find Online: the site's HTTP status code")
        case "too_big":
            String(localized: "Too big (over \(params["maxMB"] ?? "?") MB)", comment: "Find Online: the PDF is over the size cap, in megabytes")
        case "not_pdf": String(localized: "Not a PDF", comment: "Find Online: the link isn't a PDF")
        case "cut_off": String(localized: "The download was cut off", comment: "Find Online: download error")
        case "unreadable_pdf": String(localized: "Not a readable PDF", comment: "Find Online: the PDF couldn't be read")
        case "wrong_game":
            String(localized: "Doesn't look like \(params["game"] ?? "")'s rules", comment: "Find Online: the PDF isn't this game's rulebook; the game's name")
        case "failed": String(localized: "Couldn't process it. Try again.", comment: "Find Online: a book's processing failed")
        case "stopped_early": String(localized: "It stopped early. Try again.", comment: "Find Online: a book's processing ended without a result")
        case "search_stopped": String(localized: "The search stopped early. Try again.", comment: "Find Online: the search ended before its results")
        default: fallback
        }
    }
}

extension ImportFailure {
    /// The same failure with the app's own text for its code.
    var localized: ImportFailure {
        var f = self
        f.message = ServerErrorText.text(code: code, params: params, fallback: message)
        return f
    }
}

extension FindError {
    var localizedMessage: String { ServerErrorText.text(code: code, params: params, fallback: message) }
}
