import Foundation
import AckshuallyCore

extension BookRole {
    /// "Core" / "Add-on", as rows and chips show a book's kind.
    var displayName: String {
        switch self {
        case .core: String(localized: "Core", comment: "A book's kind: the base game's rulebook (not an expansion)")
        case .addOn: String(localized: "Add-on", comment: "A book's kind: an expansion's or add-on's rulebook")
        }
    }
}
