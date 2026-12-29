import AVFoundation

/// Who has the phone's sound: the microphone (`SpeechInput`) or the voice (`SystemVoice`). One at a time, in order, and off
/// the main thread, where switching can freeze the screen.
actor AudioUse {
    static let shared = AudioUse()
    private var holder: UUID?

    func take(_ id: UUID, category: AVAudioSession.Category, mode: AVAudioSession.Mode) throws {
        holder = id
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(category, mode: mode, options: .duckOthers)
        try session.setActive(true, options: .notifyOthersOnDeactivation)
    }

    /// Music plays on. Nothing happens when someone else took over since.
    func release(_ id: UUID) {
        guard holder == id else { return }
        holder = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
