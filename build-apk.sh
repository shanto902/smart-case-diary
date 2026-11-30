#!/usr/bin/env bash
set -e

# Automatically detect Android SDK location
if [ -z "$ANDROID_HOME" ]; then
  if [ -f "android/local.properties" ]; then
    SDK_DIR=$(grep -E '^sdk\.dir=' android/local.properties | cut -d'=' -f2 | tr -d '\r')
    if [ -n "$SDK_DIR" ]; then
      export ANDROID_HOME="$SDK_DIR"
    fi
  fi
fi

if [ -z "$ANDROID_HOME" ]; then
  if [ -d "$HOME/Android/Sdk" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
  elif [ -d "/home/$USER/Android/Sdk" ]; then
    export ANDROID_HOME="/home/$USER/Android/Sdk"
  fi
fi

if [ -n "$ANDROID_HOME" ]; then
  export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
fi

# Prevent EAS Doctor from blocking builds
export EAS_BUILD_DISABLE_EXPO_DOCTOR_STEP=1

# Ensure local builds include tablet/emulator x86_64 ABIs even if ~/.gradle/gradle.properties restricts ABIs
export ORG_GRADLE_PROJECT_reactNativeArchitectures="armeabi-v7a,arm64-v8a,x86,x86_64"

# Redirect temporary folder to persistent user disk (prevents 'Disk quota exceeded' on /tmp tmpfs)
export TMPDIR="${HOME}/.eas-tmp"
mkdir -p "$TMPDIR" 2>/dev/null || true

# Stop stale Gradle daemons that might hold file locks or corrupted caches
(cd android 2>/dev/null && ./gradlew --stop 2>/dev/null || true)

echo "============================================="
echo "     Smart Case Diary - Android Builder          "
echo "============================================="
echo "Android SDK: ${ANDROID_HOME:-Not Found}"
echo "Temp Dir:    $TMPDIR"
echo ""

CHOICE=$1

if [ -z "$CHOICE" ]; then
  echo "Select build type:"
  echo "  1) Play Store Bundle (.aab) - Local (EAS)"
  echo "  2) Test APK (.apk) - Local (EAS)"
  echo "  3) Test APK (.apk) - Direct Gradle Release (Self-contained)"
  echo "  4) Live Dev APK (.apk) - Direct Gradle Debug (Instant Hot Reload via 'expo start')"
  echo "  5) Play Store Bundle (.aab) - EAS Cloud"
  echo "  6) Exit"
  echo ""
  read -p "Enter choice [1-6]: " CHOICE
fi

case "$CHOICE" in
  1|aab|production)
    echo ""
    echo "▶ Building Play Store Bundle (.aab) locally via EAS..."
    mkdir -p build-output
    eas build --platform android --profile production --local --output build-output/SmartCaseDiary-production.aab
    ;;
  2|apk|preview)
    echo ""
    echo "▶ Building Installable APK (.apk) locally via EAS..."
    mkdir -p build-output
    eas build --platform android --profile preview --local --output build-output/SmartCaseDiary-preview.apk
    ;;
  3|gradle|release)
    echo ""
    echo "▶ Building Release APK directly with Gradle..."
    CLEAN_PREBUILD=false
    if [ "$2" = "--clean" ]; then
      CLEAN_PREBUILD=true
    fi

    NEEDS_PREBUILD=false
    if [ ! -d "android" ] || [ ! -f "android/.prebuild-stamp" ] || [ "$CLEAN_PREBUILD" = true ]; then
      NEEDS_PREBUILD=true
    elif [ "app.json" -nt "android/.prebuild-stamp" ] || [ "package.json" -nt "android/.prebuild-stamp" ]; then
      NEEDS_PREBUILD=true
    elif [ -d "assets" ] && [ -n "$(find assets -type f -newer android/.prebuild-stamp 2>/dev/null)" ]; then
      NEEDS_PREBUILD=true
    fi

    if [ "$NEEDS_PREBUILD" = true ]; then
      echo "▶ Syncing native Android config & assets (clearing image cache)..."
      rm -rf .expo/web/cache/production/images
      if [ ! -d "android" ] || [ "$CLEAN_PREBUILD" = true ]; then
        EXPO_NO_TELEMETRY=1 npx expo prebuild --platform android --no-install
      else
        EXPO_NO_TELEMETRY=1 npx expo prebuild --platform android --no-clean --no-install
        rm -rf android/app/build/intermediates/merged_res* android/app/build/intermediates/packaged_res* android/app/build/intermediates/linked_resources_binary_format android/app/build/intermediates/optimized_processed_res android/app/build/intermediates/merged_manifest* android/app/build/intermediates/packaged_manifests android/app/build/intermediates/incremental/*Resources* 2>/dev/null || true
      fi
      touch android/.prebuild-stamp
    fi
    (
      cd android
      chmod +x gradlew
      ./gradlew assembleRelease --no-daemon -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64
    )
    mkdir -p build-output
    APK_SRC="android/app/build/outputs/apk/release/app-release.apk"
    if [ -f "$APK_SRC" ]; then
      cp "$APK_SRC" build-output/SmartCaseDiary-release.apk
      echo ""
      echo "============================================="
      echo "   RELEASE BUILD SUCCESSFUL! 🎉"
      echo "============================================="
      echo "APK Location: build-output/SmartCaseDiary-release.apk"
      echo "File Size:    $(du -h build-output/SmartCaseDiary-release.apk | cut -f1)"
      echo "Install via USB: adb install -r build-output/SmartCaseDiary-release.apk"
    fi
    ;;
  4|debug|dev)
    echo ""
    echo "▶ Building Live Dev APK directly with Gradle..."
    CLEAN_PREBUILD=false
    if [ "$2" = "--clean" ]; then
      CLEAN_PREBUILD=true
    fi

    NEEDS_PREBUILD=false
    if [ ! -d "android" ] || [ ! -f "android/.prebuild-stamp" ] || [ "$CLEAN_PREBUILD" = true ]; then
      NEEDS_PREBUILD=true
    elif [ "app.json" -nt "android/.prebuild-stamp" ] || [ "package.json" -nt "android/.prebuild-stamp" ]; then
      NEEDS_PREBUILD=true
    elif [ -d "assets" ] && [ -n "$(find assets -type f -newer android/.prebuild-stamp 2>/dev/null)" ]; then
      NEEDS_PREBUILD=true
    fi

    if [ "$NEEDS_PREBUILD" = true ]; then
      echo "▶ Syncing native Android config & assets..."
      rm -rf .expo/web/cache/production/images
      if [ ! -d "android" ] || [ "$CLEAN_PREBUILD" = true ]; then
        EXPO_NO_TELEMETRY=1 npx expo prebuild --platform android --no-install
      else
        EXPO_NO_TELEMETRY=1 npx expo prebuild --platform android --no-clean --no-install
      fi
      touch android/.prebuild-stamp
    fi
    (
      cd android
      chmod +x gradlew
      ./gradlew assembleDebug --no-daemon -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64
    )
    mkdir -p build-output
    APK_SRC="android/app/build/outputs/apk/debug/app-debug.apk"
    if [ -f "$APK_SRC" ]; then
      cp "$APK_SRC" build-output/SmartCaseDiary-dev.apk
      echo ""
      echo "============================================="
      echo "   DEV BUILD READY FOR HOT RELOAD! 🚀"
      echo "============================================="
      echo "APK Location: build-output/SmartCaseDiary-dev.apk"
      echo "File Size:    $(du -h build-output/SmartCaseDiary-dev.apk | cut -f1)"
      echo "Install via USB: adb install -r build-output/SmartCaseDiary-dev.apk"
      echo ""
      echo "HOW TO USE LIVE HOT RELOAD:"
      echo "1. Install 'build-output/SmartCaseDiary-dev.apk' on your phone ONCE."
      echo "2. Run: npx expo start"
      echo "3. Open Smart Case Diary on your phone (or press 'a' in terminal to open on Android)."
      echo "4. Any changes you save in code will live-reload instantly without rebuilding!"
    fi
    ;;
  5|cloud)
    echo ""
    echo "▶ Building on EAS Cloud..."
    eas build --platform android --profile production
    ;;
  6|q|exit)
    echo "Build canceled."
    exit 0
    ;;
  *)
    echo "Invalid option. Use: 1 (EAS AAB), 2 (EAS APK), 3 (Gradle Release APK), 4 (Gradle Debug APK for Hot Reload), or 5 (Cloud)"
    exit 1
    ;;
esac
