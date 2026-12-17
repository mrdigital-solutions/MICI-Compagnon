import java.util.Properties

plugins {
    id("com.android.application")
}

// Signature de la version publiée : android/keystore.properties (jamais dans git, clé hors du dépôt)
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "com.mrdigitalsolutions.micicompagnon"
    compileSdk = 37

    buildFeatures { buildConfig = true }

    defaultConfig {
        applicationId = "com.mrdigitalsolutions.micicompagnon"
        minSdk = 29
        targetSdk = 37
        versionCode = 5
        versionName = "1.1.0"
    }

    // Interface embarquée : la compilation web « npm run build:android » produit ../dist-android
    sourceSets {
        getByName("main") {
            assets.srcDir(rootProject.file("../dist-android"))
        }
    }

    signingConfigs {
        if (keystoreProps.isNotEmpty()) {
            create("release") {
                storeFile = file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (keystoreProps.isNotEmpty()) signingConfig = signingConfigs.getByName("release")
        }
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.13.0")
    implementation("androidx.webkit:webkit:1.18.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    implementation("com.android.billingclient:billing:9.1.0")
    implementation("com.google.android.play:app-update:2.1.0")   // mise à jour proposée dans l'appli
    implementation("androidx.fragment:fragment:1.8.9")   // la facturation tire un ancien Fragment : API ActivityResult
}

// Recompile l'interface web avant chaque construction de l'appli Android
val buildWeb by tasks.registering(Exec::class) {
    workingDir = rootProject.file("..")
    commandLine(if (System.getProperty("os.name").startsWith("Windows")) listOf("cmd", "/c", "npm", "run", "build:android") else listOf("npm", "run", "build:android"))
}
tasks.named("preBuild") { dependsOn(buildWeb) }
