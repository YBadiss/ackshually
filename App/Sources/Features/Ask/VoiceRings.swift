import SwiftUI

/// Rings that grow with the voice heard.
struct VoiceRings: View {
    var level: () -> Float
    @Environment(\.theme) private var theme

    var body: some View {
        let level = CGFloat(max(level(), 0.15))
        ZStack {
            ForEach(1..<3) { i in
                Circle().fill(theme.colors.recordButton.opacity(0.3)).scaleEffect(1 + level * 0.3 * CGFloat(i))
            }
        }
        .animation(.easeOut(duration: 0.12), value: level)
        .accessibilityHidden(true)
    }
}

#Preview {
    HStack(spacing: 50) { VoiceRings { 0 }; VoiceRings { 0.5 }; VoiceRings { 1 } }.padding(50).themed()
}
