plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.intekct.intekdesk"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.intekct.intekdesk"
        minSdk = 26
        targetSdk = 35
        versionCode = 100
        versionName = "0.2.100"
    }

    signingConfigs {
        getByName("debug") {
            val devKs = file("intekdesk-dev.jks")
            if (devKs.exists()) {
                storeFile = devKs
                storePassword = "intekdesk"
                keyAlias = "intekdesk"
                keyPassword = "intekdesk"
            }
        }
        create("release") {
            val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (!keystorePath.isNullOrBlank() && file(keystorePath).exists()) {
                storeFile = file(keystorePath)
                storePassword = System.getenv("ANDROID_STORE_PASS")
                keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_KEY_PASS")
            } else if (file("intekdesk-dev.jks").exists()) {
                storeFile = file("intekdesk-dev.jks")
                storePassword = "intekdesk"
                keyAlias = "intekdesk"
                keyPassword = "intekdesk"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.getByName("release")
        }
    }

    buildFeatures {
        compose = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.10.01"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
}
