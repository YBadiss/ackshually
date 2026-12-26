import SwiftUI

/// Signing out while something couldn't be sent to the account: asked again, since those changes would be lost.
struct LosingChangesDialog: ViewModifier {
    /// The sign-out asked for; nil: nothing to ask.
    var signOut: AccountContent.SignOut?
    var onSignOut: (AccountContent.SignOut) -> Void
    var onCancel: () -> Void
    @State private var isPresented = false

    func body(content: Content) -> some View {
        content
            .onChange(of: signOut, initial: true) { isPresented = signOut != nil }
            .onChange(of: isPresented) { if !isPresented, signOut != nil { onCancel() } }
            .confirmationDialog("Some changes aren't in your account yet", isPresented: $isPresented, titleVisibility: .visible, presenting: signOut) { how in
                Button("Sign Out and Lose Them", role: .destructive) { onSignOut(how) }
            } message: { _ in
                Text("This device couldn't send them. Check your connection and try again, or they will be lost.")
            }
    }
}
