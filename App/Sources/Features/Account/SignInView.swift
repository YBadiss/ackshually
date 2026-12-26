import SwiftUI

/// Signing in (S17): the email, then the 6-digit code sent to it. The whole app at launch without an account
/// (`RootScreen`); in Debug builds, a page of Settings.
struct SignInView: View {
    var content: AccountContent
    var actions: AccountActions
    @Environment(\.theme) private var theme

    var body: some View {
        Form {
            if let email = content.codeSentTo {
                CodeStep(email: email, isWorking: content.isWorking, error: content.error, onSubmit: actions.signIn,
                         onResend: { await actions.sendCode(email) }, onChangeEmail: actions.changeEmail)
            } else {
                EmailStep(isWorking: content.isWorking, error: content.error, onSubmit: actions.sendCode)
            }
            Section { PrivacyLink() }.listRowBackground(theme.colors.card)
        }
        .scrollContentBackground(.hidden)
        .background(theme.colors.groupedBackground)
        .navigationTitle("Sign In")
        .navigationBarTitleDisplayMode(.inline)
    }
}

#Preview("Email") { NavigationStack { SignInView(content: AccountContent(), actions: AccountActions()) }.themed() }
#Preview("Code") {
    NavigationStack { SignInView(content: AccountContent(codeSentTo: Fixtures.account.email), actions: AccountActions()) }.themed()
}
#Preview("Wrong code, dark, AX5") {
    NavigationStack {
        SignInView(content: AccountContent(codeSentTo: Fixtures.account.email, error: "Wrong or expired code. Check the latest email, or send a new code."),
                   actions: AccountActions())
    }
    .themed().preferredColorScheme(.dark).dynamicTypeSize(.accessibility5)
}
#Preview("Sending, French, iPhone SE", traits: .fixedLayout(width: 375, height: 667)) {
    NavigationStack { SignInView(content: AccountContent(isWorking: true), actions: AccountActions()) }.themed().previewInFrench()
}
#Preview("Landscape", traits: .landscapeLeft) {
    NavigationStack { SignInView(content: AccountContent(), actions: AccountActions()) }.themed()
}
#Preview("iPad", traits: .fixedLayout(width: 1024, height: 1366)) {
    NavigationStack { SignInView(content: AccountContent(), actions: AccountActions()) }.themed()
}
