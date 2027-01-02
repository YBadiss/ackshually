package app.ackshually.viewer.answer

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.gestures.AnchoredDraggableDefaults
import androidx.compose.foundation.gestures.AnchoredDraggableState
import androidx.compose.foundation.gestures.DraggableAnchors
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.anchoredDraggable
import androidx.compose.foundation.gestures.animateTo
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.unit.Velocity

/** The sheet's height, which a finger drags from one of the three to another. */
class SheetDrag(internal val state: AnchoredDraggableState<SheetHeight>) {
    /** Where it's going, or is. */
    val height: SheetHeight get() = state.targetValue

    /** From the top of its room, in pixels. */
    val top: Float get() = state.offset.takeUnless(Float::isNaN) ?: Float.MAX_VALUE

    suspend fun to(height: SheetHeight) = state.animateTo(height)

    /** At full height the sheet's own list scrolls first; pulled down from its top, it takes the sheet with it. */
    internal val afterTheList = object : NestedScrollConnection {
        override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset =
            if (available.y < 0 && source == NestedScrollSource.UserInput) Offset(0f, state.dispatchRawDelta(available.y)) else Offset.Zero

        override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset =
            if (source == NestedScrollSource.UserInput) Offset(0f, state.dispatchRawDelta(available.y)) else Offset.Zero

        override suspend fun onPostFling(consumed: Velocity, available: Velocity): Velocity {
            state.animateTo(if (available.y > 0) SheetHeight.Medium else state.targetValue)
            return available
        }
    }
}

@Composable
fun rememberSheetDrag(): SheetDrag {
    val state = rememberSaveable(saver = AnchoredDraggableState.Saver()) { AnchoredDraggableState(SheetHeight.Medium) }
    return remember(state) { SheetDrag(state) }
}

/** Slides to its new heights when what's in it changes. */
@Composable
fun Modifier.sheetDrag(drag: SheetDrag, heights: SheetHeights): Modifier {
    // Read here, not in the effect: each frame of the slide is a new place.
    val collapsed = animateFloatAsState(heights.collapsed, label = "collapsed").value
    val medium = animateFloatAsState(heights.medium, label = "medium").value
    SideEffect {
        if (heights.expanded <= 0) return@SideEffect
        val anchors = DraggableAnchors {
            SheetHeight.Collapsed at heights.expanded - collapsed
            SheetHeight.Medium at heights.expanded - maxOf(medium, collapsed)
            SheetHeight.Expanded at 0f
        }
        drag.state.updateAnchors(anchors, drag.height)
    }
    return nestedScroll(drag.afterTheList).anchoredDraggable(drag.state, Orientation.Vertical, flingBehavior = AnchoredDraggableDefaults.flingBehavior(drag.state))
}
