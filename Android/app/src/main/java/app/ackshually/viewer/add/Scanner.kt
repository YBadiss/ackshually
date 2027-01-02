package app.ackshually.viewer.add

import android.app.Activity
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts.StartIntentSenderForResult
import androidx.compose.runtime.Composable
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult

/**
 * Paper pages, with Google's scanner: it finds the edges, straightens the pages, and gives one PDF. Google Play brings it to the
 * phone the first time. Null without a camera. Call it where it's always on screen: Android can close the app behind the
 * scanner, and the pages come to whoever is there when it's back.
 */
@Composable
fun rememberScanner(onScan: (Uri) -> Unit, onProblem: () -> Unit): (() -> Unit)? {
    val pages = rememberLauncherForActivityResult(StartIntentSenderForResult()) { result ->
        if (result.resultCode == Activity.RESULT_OK) GmsDocumentScanningResult.fromActivityResultIntent(result.data)?.pdf?.let { onScan(it.uri) }
    }
    val activity = LocalActivity.current ?: return null
    if (!activity.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) return null
    return {
        GmsDocumentScanning.getClient(options).getStartScanIntent(activity)
            .addOnSuccessListener { pages.launch(IntentSenderRequest.Builder(it).build()) }
            .addOnFailureListener { onProblem() }
    }
}

private val options = GmsDocumentScannerOptions.Builder()
    .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_PDF)
    .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
    .setGalleryImportAllowed(false)
    .build()
