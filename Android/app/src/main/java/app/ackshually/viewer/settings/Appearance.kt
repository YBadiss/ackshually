package app.ackshually.viewer.settings

import androidx.annotation.StringRes
import app.ackshually.viewer.R

/** Light or dark for the whole app, or as the phone is. */
enum class Appearance(@param:StringRes val label: Int) {
    System(R.string.system),
    Light(R.string.light),
    Dark(R.string.dark),
}
