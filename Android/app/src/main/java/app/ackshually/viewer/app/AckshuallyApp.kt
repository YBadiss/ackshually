package app.ackshually.viewer.app

import android.app.Application
import app.ackshually.viewer.BuildConfig
import app.ackshually.viewer.account.AccountStore
import app.ackshually.viewer.account.EncryptedAccountStore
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
    val files by lazy { BookFiles(File(filesDir, "books"), server) }
}
