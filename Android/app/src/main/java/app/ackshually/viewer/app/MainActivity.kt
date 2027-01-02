package app.ackshually.viewer.app

import android.media.AudioManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import app.ackshually.viewer.design.AckshuallyTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // The volume buttons: the meeple's voice, even before it speaks.
        volumeControlStream = AudioManager.STREAM_MUSIC
        setContent { AckshuallyTheme { RootScreen() } }
    }
}
