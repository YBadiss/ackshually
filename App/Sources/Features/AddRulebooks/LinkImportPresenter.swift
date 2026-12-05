import SwiftUI

/// Search the Web and Paste a Link on screen (glue for `LinkImportModel`, attached once, around My Games' stack, so
/// it serves every game page too): the two alerts, the in-app browser, the Downloading bar and the error alert.
struct LinkImportPresenter: ViewModifier {
    @Bindable var model: LinkImportModel
    /// The alert's field: the game's name (pre-filled on a game page) or the link.
    @State private var text = ""
    @Environment(\.theme) private var theme

    func body(content: Content) -> some View {
        content
            .safeAreaInset(edge: .bottom) {
                if let download = model.download {
                    DownloadBar(host: download.host, fraction: download.fraction) { model.cancelDownload() }
                        .padding(.horizontal, theme.spacing.xl)
                        .padding(.bottom, theme.spacing.m)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .animation(.snappy, value: model.download != nil)
            .background {
                SafariSearch(page: $model.page) { url, page in model.addFromBrowser(url, gameID: page.gameID) }
                    .accessibilityHidden(true)
            }
            .onChange(of: model.prompt, initial: true) { _, prompt in
                if case .search(let game, _)? = prompt { text = game } else { text = "" }
            }
            .alert("Search the Web", item: $model.searchPrompt) { prompt in
                TextField("Game", text: $text)
                    .textInputAutocapitalization(.words)
                    .accessibilityIdentifier("searchGameField")
                Button(role: .cancel) {}
                Button("Search") { model.search(text, gameID: prompt.gameID) }
                    .disabled(text.trimmingCharacters(in: .whitespaces).isEmpty)
            } message: { _ in
                Text("Open the rulebook PDF, then tap Share → Add to My Games.", comment: "Search the Web alert: how to bring the PDF back")
            }
            .alert("Add from a Link", item: $model.linkPrompt) { prompt in
                TextField("https://…", text: $text)
                    .keyboardType(.URL)
                    .textContentType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .accessibilityIdentifier("linkField")
                Button(role: .cancel) {}
                Button("Add") { model.add(link: text, gameID: prompt.gameID) }
                    .disabled(text.trimmingCharacters(in: .whitespaces).isEmpty)
            } message: { _ in
                Text("Paste the link to a rulebook PDF.", comment: "Paste a Link alert")
            }
            .alert("Couldn't Add the Rulebook", item: $model.error) { _ in } message: { Text($0) }
    }
}

extension View {
    func linkImport(_ model: LinkImportModel) -> some View { modifier(LinkImportPresenter(model: model)) }
}

#Preview("Downloading") {
    let model = LinkImportModel(downloader: ScriptedDownloader(delay: .seconds(3600)))
    model.add(link: "https://ledergames.com/rules.pdf", gameID: nil)
    return NavigationStack { List { Text(verbatim: "Root") }.navigationTitle("My Games") }
        .linkImport(model)
        .themed()
}

#Preview("Search alert, French") {
    let model = LinkImportModel(downloader: ScriptedDownloader(), language: "fr")
    model.askToSearch(game: "Root", gameID: "root")
    return NavigationStack { List { Text(verbatim: "Root") }.navigationTitle("My Games") }
        .linkImport(model)
        .themed()
        .previewInFrench()
}

#Preview("Link alert") {
    let model = LinkImportModel(downloader: ScriptedDownloader())
    model.askForLink()
    return NavigationStack { List { Text(verbatim: "Root") }.navigationTitle("My Games") }
        .linkImport(model)
        .themed()
}

#Preview("Not a PDF") {
    let model = LinkImportModel(downloader: ScriptedDownloader(failure: .notPDF))
    model.add(link: "https://ledergames.com/root", gameID: nil)
    return NavigationStack { List { Text(verbatim: "Root") }.navigationTitle("My Games") }
        .linkImport(model)
        .themed()
}
