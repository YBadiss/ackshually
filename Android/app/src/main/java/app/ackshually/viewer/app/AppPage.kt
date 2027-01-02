package app.ackshually.viewer.app

import app.ackshually.viewer.add.AddGameModel

/** A page over My Games or the open game. */
sealed interface AppPage {
    /** Of the open game. */
    data object Questions : AppPage
    data class GameSettings(val game: String) : AppPage
    data class AddGame(val model: AddGameModel) : AppPage
}
