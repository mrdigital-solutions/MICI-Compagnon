package com.mrdigitalsolutions.micicompagnon

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray

/**
 * Rappels J-1 / Jour J : de vraies alarmes Android, qui s'affichent même appli fermée.
 * La page envoie la liste à jour à chaque ouverture et à chaque changement de calendrier.
 */
object Reminders {
    const val PREFS = "mici"
    private const val CHANNEL = "rappels"
    private const val KEY = "reminders"

    fun ensureChannel(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, ctx.getString(R.string.channel_reminders), NotificationManager.IMPORTANCE_HIGH)
        )
    }

    fun hasPermission(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < 33 ||
            ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    /** "granted", "denied" ou "default" (jamais demandé), comme l'API web Notification.permission. */
    fun permissionState(ctx: Context): String = when {
        hasPermission(ctx) && NotificationManagerCompat.from(ctx).areNotificationsEnabled() -> "granted"
        hasPermission(ctx) -> "denied"
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("notifAsked", false) -> "denied"
        else -> "default"
    }

    fun show(ctx: Context, id: Int, title: String, body: String) {
        if (permissionState(ctx) != "granted") return
        ensureChannel(ctx)
        val open = PendingIntent.getActivity(
            ctx, 0,
            Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val n = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_notif)
            .setColor(0xFF0F766E.toInt())
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        try {
            NotificationManagerCompat.from(ctx).notify(id, n)
        } catch (e: SecurityException) {
            // Autorisation retirée entre-temps
        }
    }

    /** Remplace les alarmes programmées par la liste [{id, at, title, body}]. */
    fun schedule(ctx: Context, json: String) {
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        cancelAll(ctx, prefs.getString(KEY, null))
        prefs.edit().putString(KEY, json).apply()
        apply(ctx, json)
    }

    /** Après un redémarrage ou une mise à jour de l'appli : reprogramme ce qui était prévu. */
    fun restore(ctx: Context) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)?.let { apply(ctx, it) }
    }

    private fun apply(ctx: Context, json: String) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        val list = runCatching { JSONArray(json) }.getOrNull() ?: return
        val now = System.currentTimeMillis()
        for (i in 0 until list.length()) {
            val r = list.getJSONObject(i)
            val at = r.optLong("at")
            if (at <= now) continue
            // Alarme non exacte (pas d'autorisation spéciale) : quelques minutes de décalage possibles
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(ctx, r.optInt("id"), r.optString("title"), r.optString("body")))
        }
    }

    private fun cancelAll(ctx: Context, json: String?) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        val list = json?.let { runCatching { JSONArray(it) }.getOrNull() } ?: return
        for (i in 0 until list.length()) am.cancel(pending(ctx, list.getJSONObject(i).optInt("id"), "", ""))
    }

    private fun pending(ctx: Context, id: Int, title: String, body: String): PendingIntent =
        PendingIntent.getBroadcast(
            ctx, id,
            Intent(ctx, ReminderReceiver::class.java).putExtra("id", id).putExtra("title", title).putExtra("body", body),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
}

/** Alarme de rappel arrivée : affiche la notification. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        Reminders.show(ctx, intent.getIntExtra("id", 1), intent.getStringExtra("title").orEmpty(), intent.getStringExtra("body").orEmpty())
    }
}

/** Téléphone redémarré ou appli mise à jour : les alarmes Android sont perdues, on les remet. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        Reminders.restore(ctx)
    }
}
