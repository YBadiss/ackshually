package app.ackshually.viewer.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SharedFilesTest {
    private fun accepts(scheme: String?, authority: String?) = isFromAnotherApp(scheme, authority, app = "app.ackshually.viewer")

    @Test
    fun `another app's file is taken`() {
        assertTrue(accepts("content", "com.android.providers.media.documents"))
        assertTrue(accepts("content", "10@com.android.providers.downloads.documents"))
    }

    @Test
    fun `a path is not, it could be one of our private files`() {
        assertFalse(accepts("file", ""))
        assertFalse(accepts("file", null))
        assertFalse(accepts("android.resource", "app.ackshually.viewer"))
        assertFalse(accepts(null, null))
    }

    @Test
    fun `nor is what our own provider has`() {
        assertFalse(accepts("content", "app.ackshually.viewer.camera"))
        assertFalse(accepts("content", "0@app.ackshually.viewer.camera"))
    }
}
