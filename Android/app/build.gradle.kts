plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

android {
    namespace = "app.ackshually.viewer"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    defaultConfig {
        applicationId = "app.ackshually.viewer"
        minSdk = 31
        targetSdk = 37
        // -PbuildNumber=12 : Google Play wants a higher number each time. The release workflow gives its run number.
        versionCode = (project.findProperty("buildNumber") as String?)?.toInt() ?: 1
        versionName = "0.1"
        // -PserverURL=http://10.0.2.2:44200 : a server on this computer, for the emulator (debug builds only).
        buildConfigField("String", "SERVER_URL", "\"https://ackshually.app/api\"")
        // -Pcommit=abc1234 : said in Settings.
        buildConfigField("String", "COMMIT", "\"${project.findProperty("commit") ?: "dev"}\"")
    }
    // The upload key stays outside the repo (docs/google-play.md). Without it, a release build comes out unsigned.
    val uploadKey = System.getenv("ANDROID_UPLOAD_KEY_FILE")?.takeIf { it.isNotEmpty() }?.let { file ->
        signingConfigs.create("upload") {
            storeFile = File(file)
            storePassword = System.getenv("ANDROID_UPLOAD_KEY_PASSWORD")
            keyAlias = System.getenv("ANDROID_UPLOAD_KEY_ALIAS") ?: "upload"
            keyPassword = storePassword
        }
    }
    buildTypes {
        debug {
            (project.findProperty("serverURL") as String?)?.let { buildConfigField("String", "SERVER_URL", "\"$it\"") }
        }
        release {
            signingConfig = uploadKey
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    // Both languages on every phone: the app's language can be changed without a connection.
    bundle { language { enableSplit = false } }
    androidResources { localeFilters += listOf("en", "fr") }
    lint {
        warningsAsErrors = true
        // New versions come out every week: not a reason for a build to fail.
        disable += listOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion")
        // The texts are the iPhone's: a number followed by words that is never 1 has no plural there.
        disable += "PluralsCandidate"
        // "Add a Rulebook" for one: there are never none.
        disable += "ImpliedQuantity"
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")
    implementation("androidx.activity:activity-compose:1.13.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.1")
    implementation("com.squareup.okhttp3:okhttp:5.5.1")
    implementation("com.squareup.okhttp3:okhttp-coroutines:5.5.1")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.13.0")
    // Scan the Pages: Google Play has the scanner itself.
    implementation("com.google.android.gms:play-services-mlkit-document-scanner:16.0.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("com.squareup.okhttp3:mockwebserver3:5.5.1")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.11.0")
}
