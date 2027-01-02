import SwiftUI

/// My Games, or signing in first (#141).
struct RootScreen: View {
    var library: LibraryModel
    var account: AccountModel

    var body: some View {
        if account.mustSignIn {
            NavigationStack { SignInView(content: account.content, actions: AccountActions(account)) }
        } else {
            LibraryScreen(library: library)
                .environment(account)
                // A PDF shared to the app waits for the sign-in.
                .sharedRulebooksSheet(library)
        }
    }
}

#Preview("Signed out") {
    let d = AppDependencies.inMemory(requiresAccount: true)
    RootScreen(library: LibraryFixtures.model(), account: AccountModel(dependencies: d)).themed()
}
