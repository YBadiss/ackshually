package app.ackshually.viewer.talk

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalView
import androidx.core.content.ContextCompat
import androidx.core.net.toUri
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import app.ackshually.viewer.photo.PhotoActions

/** Talk on an open game. The phone stays awake on the table, and goes quiet when the app is left. */
@Composable
fun TalkScreen(model: TalkModel, photos: List<String>, suggestions: List<String>, tint: Color?, photoActions: PhotoActions, onRetry: () -> Unit, topBar: @Composable () -> Unit) {
    val context = LocalContext.current
    val askForMicrophone = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { isAllowed ->
        if (isAllowed) {
            // As a tap: the finger left the button for the question.
            model.press()
            model.release()
        } else model.microphoneRefused()
    }
    val actions = remember(model) {
        TalkActions(
            press = {
                val isAllowed = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
                // A press that hushes needs no microphone.
                if (isAllowed) model.press() else askForMicrophone.launch(Manifest.permission.RECORD_AUDIO)
            },
            release = model::release,
            cancelPress = model::cancelPress,
            send = model::send,
            retry = onRetry,
            toggleVoice = model::toggleVoice,
            openSettings = { context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, "package:${context.packageName}".toUri())) },
        )
    }
    TalkView(model.content, photos, suggestions, tint, { model.level }, actions, photoActions, topBar)
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { model.quiet() }
    StaysAwake()
    LightSystemIcons()
    TalkHaptics(model.content)
}

@Composable
private fun StaysAwake() {
    val view = LocalView.current
    DisposableEffect(view) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
}

/** The clock and the battery, on the dark. */
@Composable
private fun LightSystemIcons() {
    val window = LocalActivity.current?.window ?: return
    val view = LocalView.current
    val isDark = isSystemInDarkTheme()
    DisposableEffect(window, isDark) {
        val bars = WindowCompat.getInsetsController(window, view)
        fun dark(icons: Boolean) {
            bars.isAppearanceLightStatusBars = icons
            bars.isAppearanceLightNavigationBars = icons
        }
        dark(false)
        onDispose { dark(!isDark) }
    }
}

/** A tick when it starts and stops listening, a knock when the answer is here, another when there is none. */
@Composable
private fun TalkHaptics(content: TalkContent) {
    val haptics = LocalHapticFeedback.current
    var before by remember { mutableStateOf(content) }
    LaunchedEffect(content::class) {
        val was = before
        before = content
        when {
            content is TalkContent.Listening || was is TalkContent.Listening -> haptics.performHapticFeedback(HapticFeedbackType.SegmentTick)
            was is TalkContent.Checking && content is TalkContent.Answered -> haptics.performHapticFeedback(HapticFeedbackType.Confirm)
            was is TalkContent.Checking && content is TalkContent.Failed -> haptics.performHapticFeedback(HapticFeedbackType.Reject)
        }
    }
}
