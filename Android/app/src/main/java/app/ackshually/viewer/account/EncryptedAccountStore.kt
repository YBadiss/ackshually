package app.ackshually.viewer.account

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.content.edit
import app.ackshually.viewer.server.SignIn
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** On this phone only, encrypted with a key that never leaves Android's keystore. */
class EncryptedAccountStore(context: Context) : AccountStore {
    private val kept = context.getSharedPreferences("account", Context.MODE_PRIVATE)

    override var signIn: SignIn?
        get() = read("signIn")?.let { (email, token) -> SignIn(email, token) }
        set(v) = write("signIn", v?.let { it.email to it.refreshToken })

    override var pending: PendingCode?
        get() = read("pending")?.let { (email, request) -> PendingCode(email, request) }
        set(v) = write("pending", v?.let { it.email to it.request })

    /** One that can't be read any more (the keystore was reset) is as good as none. */
    private fun read(name: String): Pair<String, String>? = try {
        kept.getString(name, null)?.let { text ->
            val bytes = Base64.decode(text, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(CIPHER)
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(TAG_BITS, bytes, 0, IV_BYTES))
            val (first, second) = cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES).decodeToString().split('\n', limit = 2)
            first to second
        }
    } catch (_: GeneralSecurityException) {
        null
    }

    private fun write(name: String, value: Pair<String, String>?) = kept.edit {
        if (value == null) return@edit Unit.also { remove(name) }
        val cipher = Cipher.getInstance(CIPHER)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        putString(name, Base64.encodeToString(cipher.iv + cipher.doFinal("${value.first}\n${value.second}".encodeToByteArray()), Base64.NO_WRAP))
    }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance(KEYSTORE).apply { load(null) }
        (store.getKey(ALIAS, null) as SecretKey?)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).run {
            init(
                KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build(),
            )
            generateKey()
        }
    }

    private companion object {
        const val KEYSTORE = "AndroidKeyStore"
        const val ALIAS = "account"
        const val CIPHER = "AES/GCM/NoPadding"
        const val IV_BYTES = 12
        const val TAG_BITS = 128
    }
}
