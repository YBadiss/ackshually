package app.ackshually.viewer.app

import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.core.content.IntentCompat
import app.ackshually.viewer.design.AckshuallyTheme

class MainActivity : ComponentActivity() {
    private val model: AppModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // The volume buttons: the meeple's voice, even before it speaks.
        volumeControlStream = AudioManager.STREAM_MUSIC
        setContent { AckshuallyTheme { RootScreen(model) } }
        // Not again when the phone turns.
        if (savedInstanceState == null) model.share(intent.sharedFiles(packageName))
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        model.share(intent.sharedFiles(packageName))
    }
}

/** PDFs another app shares with this one, [app]. */
private fun Intent.sharedFiles(app: String): List<Uri> = when (action) {
    Intent.ACTION_SEND -> listOfNotNull(IntentCompat.getParcelableExtra(this, Intent.EXTRA_STREAM, Uri::class.java))
    Intent.ACTION_SEND_MULTIPLE -> IntentCompat.getParcelableArrayListExtra(this, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
    else -> emptyList()
}.filter { isFromAnotherApp(it.scheme, it.authority, app) }

/** Whether a shared address is another app's to give. We'd open a path, or our own provider, with our rights: that could be one of our private files. */
internal fun isFromAnotherApp(scheme: String?, authority: String?, app: String): Boolean {
    // Android ignores what's before the @ (a user of the phone) when it looks for the provider.
    val provider = authority?.substringAfterLast('@')
    return scheme == "content" && !provider.isNullOrEmpty() && provider != app && !provider.startsWith("$app.")
}
