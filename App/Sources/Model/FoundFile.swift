import Foundation
import AckshuallyCore

/// A book Find Online downloaded, ready for the review (S14): a temporary copy and what the search said about it.
struct FoundFile: Equatable, Sendable {
    var url: URL
    var title: String
    var role: BookRole
    var sourceDomain: String
}
