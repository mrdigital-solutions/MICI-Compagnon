package com.mrdigitalsolutions.micicompagnon

import android.content.ContentValues
import android.content.Intent
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.Toast

/**
 * Fonctions Android appelées par l'interface web (window.MiciNative, voir src/utils/native.ts).
 * Les méthodes @JavascriptInterface tournent hors du fil principal.
 */
class NativeBridge(private val activity: MainActivity) {

    private val ctx = activity.applicationContext

    /** Enregistre un fichier dans Téléchargements/MICI Compagnon, puis l'ouvre si demandé. */
    @JavascriptInterface
    fun saveFile(name: String, mime: String, base64: String, open: Boolean): String = try {
        val bytes = Base64.decode(base64, Base64.DEFAULT)
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name.replace(Regex("[\\\\/:*?\"<>|]"), "_"))
            put(MediaStore.Downloads.MIME_TYPE, mime.substringBefore(';'))
            put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/MICI Compagnon")
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val resolver = ctx.contentResolver
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            ?: throw IllegalStateException("insert")
        resolver.openOutputStream(uri)?.use { it.write(bytes) } ?: throw IllegalStateException("write")
        resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)

        activity.runOnUiThread {
            var opened = false
            if (open) {
                opened = runCatching {
                    activity.startActivity(
                        Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime.substringBefore(';'))
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    )
                }.isSuccess
            }
            if (!opened) {
                val msg = if (open) R.string.no_app_to_open else R.string.saved_downloads
                Toast.makeText(activity, msg, Toast.LENGTH_LONG).show()
            }
        }
        "ok"
    } catch (e: Exception) {
        e.message ?: "erreur"
    }

    @JavascriptInterface
    fun notificationPermission(): String = Reminders.permissionState(ctx)

    @JavascriptInterface
    fun requestNotificationPermission() = activity.requestNotifications()

    @JavascriptInterface
    fun notify(title: String, body: String) = Reminders.show(ctx, 100, title, body)

    @JavascriptInterface
    fun scheduleReminders(json: String) = Reminders.schedule(ctx, json)

    /** Premium actif (dernier état connu, sans attendre Google Play). */
    @JavascriptInterface
    fun premiumActive(): Boolean = activity.billing.isPremium()

    /** Demande asynchrone liée à Premium (voir MainActivity.billingRequest). */
    @JavascriptInterface
    fun billing(action: String, arg: String, reqId: String) = activity.billingRequest(action, arg, reqId)

    /** Ouvre la gestion de l'abonnement dans Google Play. */
    @JavascriptInterface
    fun manageSubscription() = activity.runOnUiThread { activity.billing.manage(activity) }

    /** Mise à jour Google Play : dernier état connu (voir AppUpdate). */
    @JavascriptInterface
    fun updateState(): String = activity.update.state

    @JavascriptInterface
    fun checkUpdate() = activity.runOnUiThread { activity.update.check() }

    @JavascriptInterface
    fun startUpdate() = activity.runOnUiThread { activity.update.start() }

    @JavascriptInterface
    fun installUpdate() = activity.runOnUiThread { activity.update.install() }
}
