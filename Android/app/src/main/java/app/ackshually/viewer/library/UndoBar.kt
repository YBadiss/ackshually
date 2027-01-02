package app.ackshually.viewer.library

import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import app.ackshually.viewer.design.read

/** "Deleted Root · Undo", for a few seconds (longer for who needs it: Android's own setting). */
@Composable
fun UndoBar(undo: Undo?, onGone: (Undo) -> Unit) {
    val bar = remember { SnackbarHostState() }
    val said = undo?.said?.read()
    val action = stringResource(R.string.undo)
    LaunchedEffect(undo) {
        if (undo == null || said == null) return@LaunchedEffect
        val result = bar.showSnackbar(said, action, duration = SnackbarDuration.Long)
        onGone(undo)
        if (result == SnackbarResult.ActionPerformed) undo.undo()
    }
    SnackbarHost(bar)
}
