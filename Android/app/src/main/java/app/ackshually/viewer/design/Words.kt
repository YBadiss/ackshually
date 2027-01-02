package app.ackshually.viewer.design

import android.content.res.Resources
import androidx.annotation.PluralsRes
import androidx.annotation.StringRes
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource

/** A text a model chooses and a view reads in the phone's language. */
sealed interface Words {
    data class Text(@param:StringRes val id: Int, val args: List<Any> = emptyList()) : Words
    data class Count(@param:PluralsRes val id: Int, val count: Int) : Words

    /** Already in it: what the answer says. */
    data class Exactly(val text: String) : Words
}

fun words(@StringRes id: Int, vararg args: Any): Words = Words.Text(id, args.toList())

@Composable
fun Words.read(): String = when (this) {
    is Words.Text -> stringResource(id, *args.toTypedArray())
    is Words.Count -> pluralStringResource(id, count, count)
    is Words.Exactly -> text
}

/** To be said, not shown. */
fun Words.read(from: Resources): String = when (this) {
    is Words.Text -> from.getString(id, *args.toTypedArray())
    is Words.Count -> from.getQuantityString(id, count, count)
    is Words.Exactly -> text
}
