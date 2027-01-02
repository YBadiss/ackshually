package app.ackshually.viewer.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.GroupedSection
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.MainButton
import app.ackshually.viewer.design.Note
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.Words
import app.ackshually.viewer.design.dayAndMonth
import app.ackshually.viewer.design.read
import app.ackshually.viewer.design.words
import app.ackshually.viewer.library.MenuChoice
import app.ackshually.viewer.library.MoreMenu
import java.time.Instant

class InvitesActions(val onInvite: () -> Unit = {}, val onShare: (InviteLink) -> Unit = {}, val onCancel: (InviteLink) -> Unit = {})

/** Settings › Invite People: a new link, shared at once, and what became of the others. */
@Composable
fun InvitesScreen(invitations: Invitations, isWorking: Boolean, canInvite: Boolean, problem: Words?, actions: InvitesActions, onBack: () -> Unit) =
    PageScreen(stringResource(R.string.invite_people), onBack) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(Theme.spacing.xl), Arrangement.spacedBy(Theme.spacing.xxl)) {
            Column(verticalArrangement = Arrangement.spacedBy(Theme.spacing.m)) {
                MainButton(stringResource(R.string.invite_a_player), actions.onInvite, enabled = canInvite, isWorking = isWorking)
                if (problem != null) Note(problem.read(), Modifier.semantics { liveRegion = LiveRegionMode.Polite }, Theme.colors.destructive)
                Note(stringResource(R.string.one_link_one_friend_choose_wisely))
                if (invitations.left != null) Note(pluralStringResource(R.plurals.invitations_left, invitations.left, invitations.left))
            }
            if (invitations.links.isNotEmpty()) {
                GroupedSection(title = stringResource(R.string.invitations), rows = invitations.links.map { link -> { InviteRow(link, actions) } })
            }
        }
    }

/** Who joined with a link, or until when it works. */
@Composable
private fun InviteRow(link: InviteLink, actions: InvitesActions) {
    val title = when {
        link.seats > 1 -> stringResource(R.string.group_link)
        !link.joined -> stringResource(R.string.link_from, day(link.created))
        else -> link.email ?: stringResource(R.string.deleted_account)
    }
    Row(
        Modifier.fillMaxWidth().heightIn(min = Theme.Size.tapTarget).padding(start = Theme.spacing.xl, top = Theme.spacing.m, bottom = Theme.spacing.m, end = Theme.spacing.s),
        Arrangement.spacedBy(Theme.spacing.l), Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f).semantics(mergeDescendants = true) {}, Arrangement.spacedBy(Theme.spacing.xxs)) {
            Text(title, color = Theme.colors.label, style = Theme.type.row)
            Text(stateOf(link), color = Theme.colors.secondaryLabel, style = Theme.type.gameDetail)
        }
        if (!link.joined) {
            MoreMenu(title, listOf(
                MenuChoice(stringResource(R.string.share)) { actions.onShare(link) },
                MenuChoice(stringResource(R.string.cancel_link), isDestructive = true) { actions.onCancel(link) },
            ))
        }
    }
}

@Composable
private fun stateOf(link: InviteLink): String = when {
    link.seats > 1 && link.joined -> stringResource(R.string.all_at_the_table, link.seats.toString())
    link.seats > 1 -> stringResource(R.string.of_joined_until, link.taken.toString(), link.seats.toString(), day(link.expires))
    link.joined -> stringResource(R.string.at_the_table)
    else -> stringResource(R.string.for_one_person_until, day(link.expires))
}

@Composable
private fun day(t: String): String = dayAndMonth(Instant.parse(t), LocalConfiguration.current.locales[0])

private val some = Invitations(
    listOf(
        InviteLink("1", "https://ackshually.app/join/1", "2027-01-02T10:00:00Z", "2027-02-01T10:00:00Z"),
        InviteLink("2", "https://ackshually.app/join/2", "2026-12-28T10:00:00Z", "2027-01-27T10:00:00Z", joined = true, email = "kim@example.com"),
        InviteLink("3", "https://ackshually.app/join/3", "2026-12-28T10:00:00Z", "2027-01-27T10:00:00Z", joined = true),
        InviteLink("4", "https://ackshually.app/join/4", "2026-12-28T10:00:00Z", "2027-01-27T10:00:00Z", seats = 8, taken = 3),
    ),
    left = 2,
)

@Looks
@Composable
private fun InvitesPreview() = AckshuallyTheme { InvitesScreen(some, false, true, null, InvitesActions()) {} }

@Looks
@Composable
private fun NoneLeftPreview() = AckshuallyTheme { InvitesScreen(some.copy(left = 0), false, false, words(R.string.you_have_no_invitations_left), InvitesActions()) {} }

@Looks
@Composable
private fun NobodyYetPreview() = AckshuallyTheme { InvitesScreen(Invitations(emptyList(), left = 5), true, false, null, InvitesActions()) {} }
