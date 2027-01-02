package app.ackshually.viewer.design

import android.content.res.Configuration.UI_MODE_NIGHT_YES
import androidx.compose.ui.tooling.preview.Preview

/** Light, dark, French, and the largest text. */
@Preview(name = "Light")
@Preview(name = "Dark", uiMode = UI_MODE_NIGHT_YES)
@Preview(name = "French", locale = "fr")
@Preview(name = "Largest text", fontScale = 2f)
annotation class Looks
