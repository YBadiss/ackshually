package app.ackshually.viewer.app

import android.app.Application
import androidx.core.content.edit
import app.ackshually.viewer.BuildConfig
import app.ackshually.viewer.account.AccountStore
import app.ackshually.viewer.account.EncryptedAccountStore
import app.ackshually.viewer.add.NewBookFiles
import app.ackshually.viewer.game.GameMode
import app.ackshually.viewer.library.LibraryFiles
import app.ackshually.viewer.photo.PhotoFiles
import app.ackshually.viewer.photo.cameraAuthority
import app.ackshually.viewer.rulebook.BookFiles
import app.ackshually.viewer.server.Server
import app.ackshually.viewer.server.Sessions
import app.ackshually.viewer.server.SignInServer
import java.io.File

/** What outlives the screens, and the only place that says where things really are. */
class AckshuallyApp : Application() {
    val store: AccountStore by lazy { EncryptedAccountStore(this) }
    val signInServer = SignInServer(BuildConfig.SERVER_URL)
    val sessions by lazy { Sessions(signInServer, store) }
    val server by lazy { Server(BuildConfig.SERVER_URL, sessions) }
    val libraries by lazy { LibraryFiles(File(filesDir, "libraries")) }
    val files by lazy { BookFiles(File(filesDir, "books"), server) }
    val photos by lazy { PhotoFiles(File(cacheDir, "photos"), server, contentResolver, cameraAuthority(this)) }
    val newBooks by lazy { NewBookFiles(File(cacheDir, "adding"), server, contentResolver) }

    /** The mode a game was last used in: the next one opens in it. */
    var mode: GameMode
        get() = if (choices.getBoolean(RULES, false)) GameMode.Rules else GameMode.Talk
        set(mode) = choices.edit { putBoolean(RULES, mode == GameMode.Rules) }
    private val choices by lazy { getSharedPreferences("choices", MODE_PRIVATE) }

    private companion object {
        const val RULES = "rules"
    }
}
