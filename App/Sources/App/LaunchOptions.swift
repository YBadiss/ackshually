import Foundation
import AckshuallyCore

/// Launch arguments for the simulator and screenshots (they land in UserDefaults' argument domain):
/// The app opens on My Games (S1). Opening a document pushes its ask screen on top of the list
/// (Back returns to it); those documents are not added to My Games.
///   -pdfPath /abs/file.pdf     open this PDF (simulator can read host paths)
///   -sample YES                open the generated sample rulebook
///   -emptyLibrary YES          start with no games (clears the index and the imported copies)
///   -seedSample YES            add the sample to My Games (persisted)
///   -seedSampleSet YES         the sample plus its made-up Solar Expansion as a ticked add-on (S13)
///   -demo YES                  scripted answers, no API calls (also when no key is set)
///   -demoAnswer /abs/a.json    scripted Answer JSON (spec §4 contract) for the demo provider
///   -demoPace 3                stretch the demo stream's delays (UI tests sample the sheet while it streams);
///                              -demoPace 0 streams the whole demo answer at once (UI tests that only need the result)
///   -ask "question"            ask right away
///   -present YES               show the demo answer instantly (no streaming), over its rule
///   -rulebook YES              open the rulebook
///   -detent collapsed|medium|expanded,  -card N (0-based step)
///   -noKey YES                 ignore every credential (the account, developer token, token override)
///   -shareSample YES           share the sample to the app as Mail would (a copy in Documents/Inbox → onOpenURL),
///                              over whatever the other arguments opened (#55)
/// Debug builds only (UI tests; see `ServerConfig`, `CredentialStore`):
///   -serverURL http://127.0.0.1:N   a local stub instead of the ackshually server
///   -devToken fake-token            replaces the built-in developer token (never a real one)
///   -isolatedCredentials YES        separate, emptied Keychain items; ignores the real developer token
///   -requireAccount YES             ask to sign in at launch, as Release builds do
@MainActor
enum LaunchOptions {
    /// Debug builds, test runs: `CONSOLE_LOG_PATH=/abs/file` appends the app's stderr to that file. With
    /// `OS_ACTIVITY_DT_MODE=YES` every log message goes to stderr, decoded in the app like Xcode's console, so
    /// `console-check.sh` can read it where `log show` can't decode system messages (GitHub's macOS runners).
    /// Called first thing in `AckshuallyApp.init`.
    nonisolated static func captureConsoleIfRequested() {
        #if DEBUG
        guard let path = ProcessInfo.processInfo.environment["CONSOLE_LOG_PATH"], !path.isEmpty else { return }
        let fd = open(path, O_WRONLY | O_CREAT | O_APPEND, 0o644)
        guard fd >= 0 else { return }
        dup2(fd, STDERR_FILENO)
        close(fd)
        #endif
    }

    static func apply(to library: LibraryModel) {
        let d = UserDefaults.standard
        if d.bool(forKey: "emptyLibrary") { library.reset() }
        if d.bool(forKey: "seedSample") { library.seedSample() }
        if d.bool(forKey: "seedSampleSet") { library.seedSampleSet() }
        if let p = d.string(forKey: "pdfPath") {
            // Launch-argument documents (UI tests, screenshots) are never added to My Games, so
            // test runs don't change the list the app shows on the next normal launch.
            library.openTransient(URL(fileURLWithPath: p))
        } else if d.bool(forKey: "sample") {
            library.openSampleTransient()
        }
        if d.bool(forKey: "shareSample") { shareSample(to: library) }
        guard let model = library.current else { return }
        if d.bool(forKey: "present") {
            let a = d.string(forKey: "demoAnswer").flatMap(DemoProvider.answer(fromFile:)) ?? DemoProvider.batteryAnswer
            model.present(LiveAnswer(question: d.string(forKey: "ask") ?? a.restatedQuestion, answer: a), phase: .done)
            model.seeRule()
        } else if let q = d.string(forKey: "ask") {
            model.asking.ask(q)
        }
        if d.bool(forKey: "present") || d.bool(forKey: "rulebook"), let place = model.place { library.openRulebook(place) }
        if let c = d.object(forKey: "card") as? String, let i = Int(c) { model.navigator.selectStep(i) }
        switch d.string(forKey: "detent") {
        case "collapsed": model.detent = .collapsed
        case "expanded": model.detent = .expanded
        default: break
        }
    }

    private static func shareSample(to library: LibraryModel) {
        let inbox = Library.inboxFolder
        let copy = inbox.appending(path: "Power Plant Rush.pdf")
        do {
            try FileManager.default.createDirectory(at: inbox, withIntermediateDirectories: true)
            try? FileManager.default.removeItem(at: copy)
            try FixtureRulebook.write(to: copy)
            library.receiveShared([copy])
        } catch {
            library.error = "\(error)"
        }
    }
}
