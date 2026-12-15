package com.mrdigitalsolutions.micicompagnon

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.FrameLayout
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.net.URLConnection

/**
 * MICI Compagnon : l'interface (React) est embarquée dans l'APK et servie depuis
 * https://appassets.androidplatform.net/assets/ — aucune dépendance à un site web.
 * Les données restent dans le stockage de l'appli (IndexedDB de la WebView).
 */
class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    val billing by lazy { Billing(this) }

    private val pickFile = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
        fileCallback = null
    }

    /** Refus de la demande de Google Play : rien à faire, la proposition reviendra plus tard. */
    private val askUpdate: ActivityResultLauncher<IntentSenderRequest> = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) {
        update.check()
    }
    val update: AppUpdate by lazy {
        AppUpdate(this, askUpdate) { state, percent ->
            runOnUiThread {
                if (::web.isInitialized) {
                    web.evaluateJavascript("window.__miciUpdateChanged && window.__miciUpdateChanged('$state', $percent)", null)
                }
            }
        }
    }

    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        sendNotifState()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        Reminders.ensureChannel(this)

        web = WebView(this)
        // La WebView ignore sa propre marge : un conteneur garde le jeu hors des barres système
        val root = FrameLayout(this)
        root.setBackgroundColor(getColor(R.color.splash_bg))
        root.addView(web, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", AssetHandler())
            .build()

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
        }
        web.setBackgroundColor(getColor(R.color.splash_bg))
        web.addJavascriptInterface(NativeBridge(this), "MiciNative")
        billing.onChange = { active ->
            runOnUiThread {
                if (::web.isInitialized) web.evaluateJavascript("window.__miciPremiumChanged && window.__miciPremiumChanged($active)", null)
            }
        }

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                // Liens externes (Messenger, confidentialité…) : ouverts dans le navigateur ou l'appli concernée
                if (request.url.host != HOST) {
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                    return true
                }
                return false
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            // <input type="file"> : import des bilans PDF, de la sauvegarde, photo de la carte urgence
            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams,
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    pickFile.launch(params.createIntent())
                    true
                } catch (e: Exception) {
                    fileCallback = null
                    false
                }
            }
        }

        if (savedInstanceState == null) web.loadUrl(START_URL) else web.restoreState(savedInstanceState)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        // Retour des paramètres Android : l'état des notifications a pu changer
        if (::web.isInitialized) web.evaluateJavascript("window.dispatchEvent(new Event('focus'))", null)
        // Abonnement résilié ou acheté ailleurs : relire les achats Google Play
        lifecycleScope.launch { runCatching { billing.refresh() } }
        update.check()
    }

    override fun onDestroy() {
        update.release()
        super.onDestroy()
    }

    /**
     * Demande de la page liée à Premium : « products », « buy » (arg = forfait), « refresh ».
     * La réponse (JSON) revient par window.__miciBillingResult(reqId, json).
     */
    fun billingRequest(action: String, arg: String, reqId: String) = runOnUiThread {
        lifecycleScope.launch {
            val json = runCatching {
                when (action) {
                    "products" -> billing.products().toString()
                    "buy" -> billing.buy(this@MainActivity, arg).toString()
                    "refresh" -> JSONObject().put("premium", billing.refresh()).toString()
                    else -> JSONObject().put("error", "unknown").toString()
                }
            }.getOrElse { JSONObject().put("error", it.message ?: "error").toString() }
            web.evaluateJavascript(
                "window.__miciBillingResult && window.__miciBillingResult(${JSONObject.quote(reqId)}, $json)", null,
            )
        }
    }

    /** Appelé par la page (via le pont) pour demander l'autorisation des notifications. */
    fun requestNotifications() = runOnUiThread {
        if (Build.VERSION.SDK_INT >= 33 && !Reminders.hasPermission(this)) {
            getSharedPreferences(Reminders.PREFS, MODE_PRIVATE).edit().putBoolean("notifAsked", true).apply()
            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            sendNotifState()
        }
    }

    private fun sendNotifState() {
        val state = JSONObject.quote(Reminders.permissionState(this))
        web.evaluateJavascript("window.__miciNotifResult && window.__miciNotifResult($state)", null)
    }

    /** Sert les fichiers de l'interface avec le bon type (les modules .mjs de pdf.js l'exigent). */
    private inner class AssetHandler : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            val clean = path.substringBefore('?').ifEmpty { "index.html" }
            return try {
                val stream = assets.open(clean)
                WebResourceResponse(mimeOf(clean), if (isText(clean)) "utf-8" else null, stream)
            } catch (e: Exception) {
                null
            }
        }
    }

    companion object {
        const val HOST = "appassets.androidplatform.net"
        const val START_URL = "https://$HOST/assets/index.html"

        private fun isText(path: String) =
            path.substringAfterLast('.').lowercase() in setOf("html", "js", "mjs", "css", "json", "svg", "webmanifest", "txt")

        fun mimeOf(path: String): String = when (path.substringAfterLast('.').lowercase()) {
            "html" -> "text/html"
            "js", "mjs" -> "text/javascript"
            "css" -> "text/css"
            "json", "webmanifest" -> "application/json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "ico" -> "image/x-icon"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "wasm" -> "application/wasm"
            else -> URLConnection.guessContentTypeFromName(path) ?: "application/octet-stream"
        }
    }
}
