import SwiftUI

/// Settings → Appearance: follow the system, or always light or dark. Applied app-wide with
/// `preferredColorScheme` at the root (`AckshuallyApp`), so sheets and the PDF viewer follow it.
enum AppearanceSetting: String, CaseIterable, Identifiable, Sendable {
    case system, light, dark

    var id: Self { self }

    /// nil: the system's.
    var colorScheme: ColorScheme? {
        switch self {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }

    var title: LocalizedStringKey {
        switch self {
        case .system: "System"
        case .light: "Light"
        case .dark: "Dark"
        }
    }
}
