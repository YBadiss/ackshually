import Foundation
import AckshuallyCore

/// Launch arguments for the simulator and screenshots (they land in UserDefaults' argument domain):
/// The app opens on My Games (S1). Opening a document pushes the viewer on top of the list
/// (Back returns to it); those documents are not added to My Games.
///   -pdfPath /abs/file.pdf     open this PDF (simulator can read host paths)
///   -sample YES                open the generated sample rulebook
///   -emptyLibrary YES          start with no games (clears the index and the imported copies)
///   -seedSample YES            add the sample to My Games, like "Try the Sample" (persisted)
///   -seedSampleSet YES         the sample plus its made-up Solar Expansion as a ticked add-on (S13)
///   -demo YES                  scripted answers, no API calls (also when no key is set)
///   -demoAnswer /abs/a.json    scripted Answer JSON (spec §4 contract) for the demo provider
///   -demoPace 3                stretch the demo stream's delays (UI tests sample the sheet while it streams);
///                              -demoPace 0 streams the whole demo answer at once (UI tests that only need the result)
///   -ask "question"            ask right away
///   -present YES               show the demo answer instantly (no streaming)
///   -detent collapsed|medium|expanded,  -card N (0-based step)
///   -noKey YES                 ignore every credential (bundled token, token override, API key)
///   -shareSample YES           share the sample to the app as Mail would (a copy in Documents/Inbox → onOpenURL),
///                              over whatever the other arguments opened (#55)
/// Debug builds only (UI tests; see `ServerConfig`, `CredentialStore`):
///   -serverURL http://127.0.0.1:N   a local stub instead of the ackshually server
///   -appToken fake-token            replaces the bundled token (never a real one)
///   -isolatedCredentials YES        separate, emptied Keychain items; ignores the real bundled token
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
        CredentialStore.resetIsolatedIfRequested()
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
        // PROTOTYPE (#71): `-protoGame <id>` opens that game's page with a session ongoing.
        if let g = d.string(forKey: "protoGame"), library.game(g) != nil {
            if library.sessions.ongoing(g) == nil { library.startSession(g) }
            library.navigationPath = [.game(id: g)]
        }
        guard let model = library.current else { return }
        if d.bool(forKey: "present") {
            let a = d.string(forKey: "demoAnswer").flatMap(DemoProvider.answer(fromFile:)) ?? DemoProvider.batteryAnswer
            model.present(LiveAnswer(question: d.string(forKey: "ask") ?? a.restatedQuestion, answer: a), phase: .done)
        } else if let q = d.string(forKey: "ask") {
            model.session.ask(q)
        }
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
