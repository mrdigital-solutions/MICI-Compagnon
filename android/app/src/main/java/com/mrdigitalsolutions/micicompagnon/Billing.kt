package com.mrdigitalsolutions.micicompagnon

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject

/**
 * « MICI Premium » via Google Play Billing.
 *
 * Produits à créer dans la Play Console :
 * - abonnement [SUB], forfaits de base « monthly » et « yearly » (offre d'essai gratuit facultative) ;
 * - produit unique [LIFETIME] (achat à vie, facultatif : s'il n'existe pas, l'offre n'apparaît pas).
 *
 * Les données de l'utilisateur ne sont jamais verrouillées : Premium ne fait qu'ouvrir des fonctions.
 */
class Billing(context: Context) : PurchasesUpdatedListener {

    private val ctx = context.applicationContext
    private val prefs = ctx.getSharedPreferences("premium", Context.MODE_PRIVATE)
    @Volatile private var premium = prefs.getBoolean("premium", false)
    private val connectLock = Mutex()
    /** plan -> (produit, jeton d'offre ; null pour l'achat unique) */
    private val offers = mutableMapOf<String, Pair<ProductDetails, String?>>()
    @Volatile private var waiter: CompletableDeferred<JSONObject>? = null
    /** Prévenu quand l'état Premium change (achat, résiliation constatée). */
    var onChange: ((Boolean) -> Unit)? = null

    private val client = BillingClient.newBuilder(ctx)
        .setListener(this)
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    /** Version de test (debug) sans Play Console : achats simulés. */
    private val simulate get() = BuildConfig.DEBUG && offers.isEmpty()

    fun isPremium() = premium || (BuildConfig.DEBUG && prefs.getBoolean("debugPremium", false))

    private suspend fun connect(): Boolean = connectLock.withLock {
        if (client.isReady) return true
        val d = CompletableDeferred<Boolean>()
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(r: BillingResult) {
                d.complete(r.responseCode == BillingClient.BillingResponseCode.OK)
            }
            override fun onBillingServiceDisconnected() { d.complete(false) }
        })
        withTimeoutOrNull(10_000) { d.await() } ?: false
    }

    private fun setPremium(v: Boolean) {
        val before = isPremium()
        premium = v
        prefs.edit().putBoolean("premium", v).apply()
        if (before != isPremium()) onChange?.invoke(isPremium())
    }

    private suspend fun query(type: String): List<Purchase>? {
        val d = CompletableDeferred<List<Purchase>?>()
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(type).build()) { r, list ->
            d.complete(if (r.responseCode == BillingClient.BillingResponseCode.OK) list else null)
        }
        return withTimeoutOrNull(10_000) { d.await() }
    }

    /** Relit les achats auprès de Google Play (hors ligne : garde la dernière valeur connue). */
    suspend fun refresh(): Boolean {
        if (!connect()) return isPremium()
        val subs = query(BillingClient.ProductType.SUBS) ?: return isPremium()
        val inapp = query(BillingClient.ProductType.INAPP) ?: return isPremium()
        // Évaluer chaque achat (pas de court-circuit) : tous doivent être validés
        val owned = (subs + inapp).map { handle(it) }.any { it }
        setPremium(owned)
        return isPremium()
    }

    /** Valide (acknowledge) un achat ; renvoie vrai s'il donne accès à Premium. */
    private fun handle(p: Purchase): Boolean {
        if (p.products.none { it == SUB || it == LIFETIME } || p.purchaseState != Purchase.PurchaseState.PURCHASED) return false
        if (!p.isAcknowledged) {
            client.acknowledgePurchase(
                AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()
            ) { }
        }
        return true
    }

    private suspend fun details(id: String, type: String): List<ProductDetails> {
        val d = CompletableDeferred<List<ProductDetails>>()
        val params = QueryProductDetailsParams.newBuilder().setProductList(listOf(
            QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(type).build()
        )).build()
        client.queryProductDetailsAsync(params) { r, res ->
            d.complete(if (r.responseCode == BillingClient.BillingResponseCode.OK) res.productDetailsList else emptyList())
        }
        return withTimeoutOrNull(10_000) { d.await() }.orEmpty()
    }

    /** Offres disponibles : [{plan, price, priceMicros, currency, period, trialDays}] */
    suspend fun products(): JSONArray {
        val out = JSONArray()
        if (connect()) {
            offers.clear()
            for (pd in details(SUB, BillingClient.ProductType.SUBS)) {
                for ((plan, list) in pd.subscriptionOfferDetails.orEmpty().groupBy { it.basePlanId }) {
                    // L'offre d'essai gratuit si elle existe (Google ne la propose qu'aux nouveaux abonnés), sinon le forfait de base
                    val offer = list.firstOrNull { o -> o.offerId != null && o.pricingPhases.pricingPhaseList.any { it.priceAmountMicros == 0L } }
                        ?: list.firstOrNull { it.offerId == null } ?: list.first()
                    val phases = offer.pricingPhases.pricingPhaseList
                    val base = phases.last()
                    val trial = phases.firstOrNull { it.priceAmountMicros == 0L }
                    offers[plan] = pd to offer.offerToken
                    out.put(JSONObject()
                        .put("plan", plan)
                        .put("price", base.formattedPrice)
                        .put("priceMicros", base.priceAmountMicros)
                        .put("currency", base.priceCurrencyCode)
                        .put("period", base.billingPeriod)
                        .put("trialDays", trial?.let { days(it.billingPeriod) } ?: 0))
                }
            }
            for (pd in details(LIFETIME, BillingClient.ProductType.INAPP)) {
                val price = pd.oneTimePurchaseOfferDetails ?: continue
                offers["lifetime"] = pd to null
                out.put(JSONObject()
                    .put("plan", "lifetime")
                    .put("price", price.formattedPrice)
                    .put("priceMicros", price.priceAmountMicros)
                    .put("currency", price.priceCurrencyCode)
                    .put("period", "")
                    .put("trialDays", 0))
            }
        }
        if (out.length() > 0 || !BuildConfig.DEBUG) return out
        // Debug : fausses offres pour essayer l'écran Premium sur l'émulateur
        return JSONArray()
            .put(JSONObject().put("plan", "monthly").put("price", "1,99 € (test)").put("priceMicros", 1_990_000).put("currency", "EUR").put("period", "P1M").put("trialDays", 0))
            .put(JSONObject().put("plan", "yearly").put("price", "14,99 € (test)").put("priceMicros", 14_990_000).put("currency", "EUR").put("period", "P1Y").put("trialDays", 0))
            .put(JSONObject().put("plan", "lifetime").put("price", "29,99 € (test)").put("priceMicros", 29_990_000).put("currency", "EUR").put("period", "").put("trialDays", 0))
    }

    /** Lance l'achat d'une offre (« monthly », « yearly » ou « lifetime »). */
    suspend fun buy(activity: Activity, plan: String): JSONObject {
        if (simulate) {
            val before = isPremium()
            prefs.edit().putBoolean("debugPremium", true).apply()
            if (!before) onChange?.invoke(true)
            return JSONObject().put("premium", true).put("test", true)
        }
        val (pd, token) = offers[plan] ?: return JSONObject().put("error", "unavailable")
        val w = CompletableDeferred<JSONObject>()
        waiter = w
        val params = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd)
        if (token != null) params.setOfferToken(token)
        val r = withContext(Dispatchers.Main) {
            client.launchBillingFlow(activity, BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(listOf(params.build())).build())
        }
        if (r.responseCode != BillingClient.BillingResponseCode.OK) {
            waiter = null
            return JSONObject().put("error", "launch_${r.responseCode}")
        }
        return w.await()
    }

    override fun onPurchasesUpdated(r: BillingResult, purchases: List<Purchase>?) {
        val res = when (r.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val ok = purchases.orEmpty().map { handle(it) }.any { it }
                if (ok) setPremium(true)
                when {
                    ok -> JSONObject().put("premium", true)
                    purchases.orEmpty().any { it.purchaseState == Purchase.PurchaseState.PENDING } ->
                        JSONObject().put("pending", true)
                    else -> JSONObject().put("premium", isPremium())
                }
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> JSONObject().put("cancelled", true)
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> { setPremium(true); JSONObject().put("premium", true) }
            else -> JSONObject().put("error", "purchase_${r.responseCode}")
        }
        waiter?.complete(res)
        waiter = null
    }

    /** Ouvre la gestion des abonnements de Google Play (debug : « résilie » l'achat simulé). */
    fun manage(activity: Activity) {
        if (BuildConfig.DEBUG && !premium && prefs.getBoolean("debugPremium", false)) {
            prefs.edit().putBoolean("debugPremium", false).apply()
            onChange?.invoke(false)
            return
        }
        val uri = Uri.parse("https://play.google.com/store/account/subscriptions?sku=$SUB&package=${ctx.packageName}")
        runCatching { activity.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
    }

    private fun days(iso: String): Int {
        val m = Regex("P(?:(\\d+)Y)?(?:(\\d+)M)?(?:(\\d+)W)?(?:(\\d+)D)?").matchEntire(iso) ?: return 0
        val (y, mo, w, d) = m.destructured
        return (y.toIntOrNull() ?: 0) * 365 + (mo.toIntOrNull() ?: 0) * 30 + (w.toIntOrNull() ?: 0) * 7 + (d.toIntOrNull() ?: 0)
    }

    companion object {
        const val SUB = "mici_premium"
        const val LIFETIME = "mici_premium_lifetime"
    }
}
