import SwiftUI

/// The privacy policy, on the server's website.
struct PrivacyLink: View {
    @Environment(\.dependencies) private var dependencies

    var body: some View {
        Link("Privacy Policy", destination: dependencies.privacyPolicy).accessibilityIdentifier("privacyPolicy")
    }
}

#Preview { Form { PrivacyLink() }.themed() }
