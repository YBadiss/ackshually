/// The two ways to ask about a game, one conversation: Talk is the meeple and a microphone, out loud; Rules is the
/// rulebook, the whole answer in writing and a text field, silent.
enum GameMode: String, Sendable {
    case talk, rules
}
