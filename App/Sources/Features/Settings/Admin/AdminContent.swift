import Foundation
import AckshuallyCore

/// What Settings › Admin shows (`AdminModel`'s state as plain values).
struct AdminContent: Equatable {
    var usage: AdminUsage?
    var isLoading = false
    var error: String?
}

/// What Settings › Admin can do; each change answers whether the server took it.
struct AdminActions {
    var refresh: () async -> Void = {}
    /// (subject, label, daily cap or nil for the default).
    var saveSubject: (String, String, Double?) async -> Bool = { _, _, _ in true }
    var setDefaultCap: (Double?) async -> Bool = { _ in true }
    var setTotalCap: (Double?) async -> Bool = { _ in true }
}
