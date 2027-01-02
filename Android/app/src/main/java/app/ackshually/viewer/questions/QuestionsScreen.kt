package app.ackshually.viewer.questions

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import app.ackshually.viewer.R
import app.ackshually.viewer.design.AckshuallyTheme
import app.ackshually.viewer.design.Looks
import app.ackshually.viewer.design.PageScreen
import app.ackshually.viewer.design.Symbol
import app.ackshually.viewer.design.Theme
import app.ackshually.viewer.design.read
import app.ackshually.viewer.design.words

/** Your Questions (S12): everything asked about a game, by day. [current]: the one whose answer is on screen. */
@Composable
fun QuestionsScreen(game: String, days: List<DayOfQuestions>, current: String?, onOpen: (String) -> Unit, onBack: () -> Unit) =
    PageScreen(stringResource(R.string.your_questions), onBack, subtitle = game) {
        if (days.isEmpty()) return@PageScreen NoQuestions()
        LazyColumn(Modifier.fillMaxSize()) {
            days.forEach { day ->
                item(key = day.questions.first().id + "-day") {
                    Text(
                        day.day.read(), Modifier.padding(start = Theme.spacing.xl, top = Theme.spacing.xl, bottom = Theme.spacing.m).semantics { heading() },
                        Theme.colors.secondaryLabel, style = Theme.type.sectionHeader,
                    )
                }
                items(day.questions, key = { it.id }) { q ->
                    QuestionRow(q, q.id == current) { onOpen(q.id) }
                    HorizontalDivider(color = Theme.colors.separator)
                }
            }
        }
    }

@Composable
private fun QuestionRow(q: PastQuestion, isCurrent: Boolean, onOpen: () -> Unit) = Row(
    Modifier.fillMaxWidth().background(Theme.colors.card).clickable(onClick = onOpen).semantics { selected = isCurrent }.padding(horizontal = Theme.spacing.xl, vertical = Theme.spacing.l),
    Arrangement.spacedBy(Theme.spacing.l),
    Alignment.CenterVertically,
) {
    Column(Modifier.weight(1f), Arrangement.spacedBy(Theme.spacing.xxs)) {
        Text(q.verdict, color = Theme.colors.label, style = Theme.type.gameTitle)
        Text(q.question, color = Theme.colors.secondaryLabel, style = Theme.type.gameDetail)
    }
    if (isCurrent) Symbol(R.drawable.check, null, tint = Theme.colors.tint) else Symbol(R.drawable.forward, null)
}

@Composable
private fun NoQuestions() = Column(
    Modifier.fillMaxSize().padding(Theme.spacing.xxl), Arrangement.spacedBy(Theme.spacing.m, Alignment.CenterVertically), Alignment.CenterHorizontally,
) {
    Text(stringResource(R.string.no_arguments_yet), color = Theme.colors.label, style = Theme.type.verdict, textAlign = TextAlign.Center)
    Text(stringResource(R.string.your_questions_and_answers_show_up_here), color = Theme.colors.secondaryLabel, style = Theme.type.row, textAlign = TextAlign.Center)
}

@Looks
@Composable
private fun QuestionsPreview() = AckshuallyTheme {
    QuestionsScreen(
        "Root",
        listOf(
            DayOfQuestions(words(R.string.tonight), listOf(PastQuestion("1", "Yes, twice.", "Can you move twice in one turn?"), PastQuestion("2", "No: three plants at most.", "Can you own a fourth plant?"))),
            DayOfQuestions(words(R.string.yesterday), listOf(PastQuestion("3", "The defender wins ties.", "Who wins a tie?"))),
        ),
        "1", {}, {},
    )
}

@Looks
@Composable
private fun NonePreview() = AckshuallyTheme { QuestionsScreen("Root", emptyList(), null, {}, {}) }
