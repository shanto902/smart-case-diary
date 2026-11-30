const {
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const TESSERACT_DEP =
  'implementation("cz.adaptech.tesseract4android:tesseract4android:4.7.0")';

function buildModuleKotlin(packageName) {
  return `package ${packageName}.ocr

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.googlecode.tesseract.android.TessBaseAPI
import java.io.File
import java.io.FileInputStream
import java.io.InputStream

class TesseractOcrModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "TesseractOcr"

  @ReactMethod
  fun recognizeImage(
    imageUri: String,
    dataPath: String,
    languages: String,
    promise: Promise
  ) {
    Thread {
      var tess: TessBaseAPI? = null
      var bitmap: Bitmap? = null
      try {
        bitmap = loadBitmap(imageUri)
        if (bitmap == null) {
          promise.reject("OCR_IMAGE_ERROR", "ছবি লোড করা যায়নি")
          return@Thread
        }

        tess = TessBaseAPI()
        val initialized = tess.init(dataPath, languages)
        if (!initialized) {
          promise.reject(
            "OCR_INIT_ERROR",
            "Tesseract ডাটা লোড হয়নি। আগে ben.traineddata ডাউনলোড করুন।"
          )
          return@Thread
        }

        tess.setImage(bitmap)
        val text = tess.utF8Text ?: ""
        promise.resolve(text)
      } catch (e: Exception) {
        promise.reject("OCR_ERROR", e.message ?: "OCR প্রক্রিয়ায় ত্রুটি হয়েছে", e)
      } finally {
        try {
          tess?.recycle()
        } catch (_: Exception) {}
        try {
          bitmap?.recycle()
        } catch (_: Exception) {}
      }
    }.start()
  }

  private fun loadBitmap(uriString: String): Bitmap? {
    val cleanUri = uriString.trim()
    var input: InputStream? = null
    return try {
      input = if (cleanUri.startsWith("content://") || cleanUri.startsWith("file://")) {
        reactApplicationContext.contentResolver.openInputStream(Uri.parse(cleanUri))
      } else {
        FileInputStream(File(cleanUri))
      }
      if (input == null) return null

      val opts = BitmapFactory.Options().apply {
        inPreferredConfig = Bitmap.Config.ARGB_8888
      }
      val raw = BitmapFactory.decodeStream(input, null, opts) ?: return null

      // Downscale very large camera images to prevent OOM while keeping printed text crisp
      val maxDim = 2200
      if (raw.width > maxDim || raw.height > maxDim) {
        val ratio = minOf(maxDim.toFloat() / raw.width, maxDim.toFloat() / raw.height)
        val w = (raw.width * ratio).toInt().coerceAtLeast(1)
        val h = (raw.height * ratio).toInt().coerceAtLeast(1)
        val scaled = Bitmap.createScaledBitmap(raw, w, h, true)
        if (scaled != raw) raw.recycle()
        scaled
      } else {
        raw
      }
    } finally {
      try {
        input?.close()
      } catch (_: Exception) {}
    }
  }
}
`;
}

function buildPackageKotlin(packageName) {
  return `package ${packageName}.ocr

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class TesseractOcrPackage : ReactPackage {
  @Suppress("OVERRIDE_DEPRECATION")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(TesseractOcrModule(reactContext))
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return emptyList()
  }
}
`;
}

const withTesseractOcr = (config) => {
  config = withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes('tesseract4android')) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    ${TESSERACT_DEP}`
      );
    }
    return mod;
  });

  config = withMainApplication(config, (mod) => {
    const pkg = config.android?.package || 'com.ashikshanto.smartcasediary';
    const importLine = `import ${pkg}.ocr.TesseractOcrPackage`;

    if (!mod.modResults.contents.includes(importLine)) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /import expo\.modules\.ExpoReactHostFactory/,
        `import expo.modules.ExpoReactHostFactory\n${importLine}`
      );
    }

    if (!mod.modResults.contents.includes('TesseractOcrPackage()')) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        `PackageList(this).packages.apply {\n          add(TesseractOcrPackage())`
      );
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const pkg = config.android?.package || 'com.ashikshanto.smartcasediary';
      const pkgPath = pkg.replace(/\./g, '/');
      const ocrDir = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/java',
        pkgPath,
        'ocr'
      );
      fs.mkdirSync(ocrDir, { recursive: true });
      fs.writeFileSync(
        path.join(ocrDir, 'TesseractOcrModule.kt'),
        buildModuleKotlin(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(ocrDir, 'TesseractOcrPackage.kt'),
        buildPackageKotlin(pkg),
        'utf8'
      );
      return mod;
    },
  ]);

  return config;
};

module.exports = withTesseractOcr;
