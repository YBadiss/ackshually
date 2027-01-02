package app.ackshually.viewer.design

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

private val LocalColors = staticCompositionLocalOf { DesignColors.light }

/** The look (spec §3). Views take every colour, size and text style from here. */
object Theme {
    val colors: DesignColors
        @Composable @ReadOnlyComposable
        get() = LocalColors.current

    val type: Type
        @Composable @ReadOnlyComposable
        get() = Type(MaterialTheme.typography)

    val radius = DesignTokens.Radius
    val spacing = DesignTokens.Spacing

    /** Android's own minimum for a finger is 48. */
    object Size {
        val tapTarget = 48.dp
        val askBar = 52.dp
        val sendButton = 40.dp
        val smallMeeple = 52.dp
        val meeple = 120.dp
        val talkButton = 92.dp
        val talkSymbol = 40.dp
        val waitingPhoto = 64.dp
        val removePhoto = 40.dp
        val coverWidth = 44.dp
        val cardMinHeight = 92.dp
        val dot = 7.dp
        val icon = 20.dp
        val smallIcon = 16.dp
        val grabberWidth = 36.dp
        val grabberHeight = 4.dp
        val hairline = 1.dp
        val pageGap = 8.dp
        /** So that the last row can be seen from under the button that floats over it. */
        val underButton = 96.dp
        val shadow = 8.dp
        /** A page of text on wide screens. */
        val pageMaxWidth = 680.dp
        /** What the meeple says. */
        val bubbleMaxWidth = 640.dp
    }

    /** The same in light and dark. */
    object Fixed {
        val onCover = Color.White
        /** Under what is written or drawn on a picture. */
        val scrim = Color.Black.copy(alpha = 0.6f)
        val recordButton = DesignColors.light.tint
        val bookInk = Color(red = 0.24f, green = 0.086f, blue = 0.008f)
        val bookPaper = Color(red = 0.992f, green = 0.941f, blue = 0.855f)
        val bookCover = Color(red = 0.184f, green = 0.435f, blue = 0.451f)
    }

    /** What each text is, as sizes of Android's own scale: they follow the phone's text size. */
    class Type(t: Typography) {
        /** What the meeple says in Talk, read from across the table. */
        val says: TextStyle = t.headlineSmall.copy(fontWeight = FontWeight.Bold)
        val verdict: TextStyle = t.titleLarge.copy(fontWeight = FontWeight.Bold)
        val proof: TextStyle = t.bodyMedium
        val question: TextStyle = t.bodyMedium
        val cardCaption: TextStyle = t.labelLarge.copy(fontWeight = FontWeight.SemiBold)
        val cardBody: TextStyle = t.bodyLarge
        val cardStrong: TextStyle = t.bodyLarge.copy(fontWeight = FontWeight.SemiBold)
        val row: TextStyle = t.bodyLarge
        val rowValue: TextStyle = t.bodyMedium
        val footnote: TextStyle = t.bodySmall
        val sectionHeader: TextStyle = t.titleMedium
        val field: TextStyle = t.bodyLarge
        val gameTitle: TextStyle = t.bodyLarge.copy(fontWeight = FontWeight.SemiBold)
        val gameDetail: TextStyle = t.bodyMedium
        val barTitle: TextStyle = t.titleMedium
    }
}

@Composable
fun AckshuallyTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val colors = if (dark) DesignColors.dark else DesignColors.light
    CompositionLocalProvider(LocalColors provides colors) {
        MaterialTheme(colorScheme = colors.material(dark), content = content)
    }
}

/** For Android's own parts: fields, menus, dialogs, progress. */
private fun DesignColors.material(dark: Boolean) = (if (dark) darkColorScheme() else lightColorScheme()).copy(
    primary = tint,
    onPrimary = onTint,
    secondary = tint,
    onSecondary = onTint,
    secondaryContainer = fieldFill,
    onSecondaryContainer = tint,
    background = groupedBackground,
    onBackground = label,
    surface = sheet,
    onSurface = label,
    surfaceVariant = fieldFill,
    onSurfaceVariant = secondaryLabel,
    surfaceContainer = card,
    surfaceContainerHigh = card,
    surfaceContainerHighest = fieldFill,
    surfaceTint = sheet,
    outline = secondaryLabel,
    outlineVariant = separator,
    inverseSurface = label,
    inverseOnSurface = groupedBackground,
    inversePrimary = groupedBackground,
    error = destructive,
)
