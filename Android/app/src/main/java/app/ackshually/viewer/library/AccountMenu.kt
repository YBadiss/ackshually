package app.ackshually.viewer.library

import androidx.compose.foundation.layout.Box
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.res.stringResource
import app.ackshually.viewer.R
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme

/** Signing out, until there is a Settings screen. */
@Composable
fun AccountMenu(onSignOut: () -> Unit) {
    var isOpen by remember { mutableStateOf(false) }
    var asks by remember { mutableStateOf(false) }
    Box {
        IconButton({ isOpen = true }) { Symbol(R.drawable.more, stringResource(R.string.settings), tint = Theme.colors.label) }
        DropdownMenu(isOpen, { isOpen = false }) {
            DropdownMenuItem({ Text(stringResource(R.string.sign_out)) }, { isOpen = false; asks = true })
        }
    }
    if (asks) {
        AlertDialog(
            onDismissRequest = { asks = false },
            title = { Text(stringResource(R.string.sign_out_question)) },
            text = { Text(stringResource(R.string.your_games_stay_in_your_account_sign_in_again_to_get_them_ba)) },
            confirmButton = { TextButton({ asks = false; onSignOut() }) { Text(stringResource(R.string.sign_out)) } },
            dismissButton = { TextButton({ asks = false }) { Text(stringResource(R.string.cancel)) } },
        )
    }
}
