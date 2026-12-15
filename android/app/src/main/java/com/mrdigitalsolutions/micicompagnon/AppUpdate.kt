package com.mrdigitalsolutions.micicompagnon

import android.content.Intent
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.appupdate.testing.FakeAppUpdateManager
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability

/**
 * Mise à jour proposée dans l'appli (Google Play « In-app updates », mode souple) : la nouvelle
 * version se télécharge pendant l'utilisation, puis s'installe quand la personne touche « Redémarrer ».
 * Jamais bloquant : sans Google Play ou hors connexion, il ne se passe rien.
 *
 * États envoyés à la page (src/utils/appUpdate.ts) : none, available, downloading, ready, failed.
 */
class AppUpdate(
    private val activity: ComponentActivity,
    private val launcher: ActivityResultLauncher<IntentSenderRequest>,
    private val onChange: (state: String, percent: Int) -> Unit,
) {
    /** Essai sur émulateur (debug) : adb shell am start -n …/.MainActivity --ez fakeUpdate true */
    private val fake: FakeAppUpdateManager? =
        if (BuildConfig.DEBUG && activity.intent.getBooleanExtra("fakeUpdate", false)) {
            FakeAppUpdateManager(activity).apply { setUpdateAvailable(BuildConfig.VERSION_CODE + 1) }
        } else null

    private val manager: AppUpdateManager = fake ?: AppUpdateManagerFactory.create(activity.applicationContext)
    private var info: AppUpdateInfo? = null

    @Volatile var state = "none"
        private set

    private val listener = InstallStateUpdatedListener { s ->
        when (s.installStatus()) {
            InstallStatus.PENDING -> set("downloading", 0)
            InstallStatus.DOWNLOADING -> {
                val total = s.totalBytesToDownload()
                set("downloading", if (total > 0) (s.bytesDownloaded() * 100 / total).toInt() else 0)
            }
            InstallStatus.DOWNLOADED -> set("ready")
            InstallStatus.FAILED -> set("failed")
            InstallStatus.CANCELED -> check()
            else -> Unit
        }
    }

    init {
        manager.registerListener(listener)
    }

    private fun set(value: String, percent: Int = 0) {
        state = value
        onChange(value, percent)
    }

    /** Interroge Google Play : au lancement, au retour dans l'appli, puis de temps en temps. */
    fun check() {
        manager.appUpdateInfo.addOnSuccessListener { i ->
            info = i
            when {
                i.installStatus() == InstallStatus.DOWNLOADED -> set("ready")
                // Téléchargement en cours : le suivi est déjà assuré par listener
                i.installStatus() == InstallStatus.DOWNLOADING || i.installStatus() == InstallStatus.PENDING ->
                    if (state != "downloading") set("downloading")
                i.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE -> set("available")
                else -> set("none")
            }
        }
    }

    /** « Mettre à jour » : demande de Google Play, puis téléchargement en arrière-plan. */
    fun start() {
        val i = info
        if (state == "failed" || i == null || !i.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) return openStore()
        info = null // une réponse de Google Play ne sert qu'une fois : check() en redemande une
        val started = runCatching {
            manager.startUpdateFlowForResult(
                i, launcher, AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build(),
            )
        }.getOrDefault(false)
        if (!started) return openStore()
        // Émulateur : simule l'accord puis le téléchargement
        fake?.run {
            userAcceptsUpdate()
            setTotalBytesToDownload(100)
            downloadStarts()
            setBytesDownloaded(40)
            activity.window.decorView.postDelayed({ downloadCompletes() }, 6000)
        }
    }

    /** « Redémarrer » : installe la version téléchargée, l'appli se relance seule. */
    fun install() {
        manager.completeUpdate().addOnFailureListener { set("failed") }
    }

    fun release() = manager.unregisterListener(listener)

    private fun openStore() {
        val page = "details?id=${activity.packageName}"
        runCatching { activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://$page"))) }
            .onFailure {
                runCatching {
                    activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/$page")))
                }
            }
    }
}
