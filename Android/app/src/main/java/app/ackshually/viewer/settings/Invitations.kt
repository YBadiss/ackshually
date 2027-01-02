package app.ackshually.viewer.settings

import kotlinx.serialization.Serializable

/** A link that lets one person in, or a group: an admin makes those on the web. [joined]: everyone it's for has. [email]: who joined with it; null when nobody did, or once their account is deleted. */
@Serializable
data class InviteLink(
    val id: String,
    val url: String,
    val created: String,
    val expires: String,
    val joined: Boolean = false,
    val seats: Int = 1,
    val taken: Int = 0,
    val email: String? = null,
)

/** The latest first. [left]: how many more they can make; null: no limit. [made]: the one just made. */
@Serializable
data class Invitations(val links: List<InviteLink>, val left: Int? = null, val made: String? = null)
