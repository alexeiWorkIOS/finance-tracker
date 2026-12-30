package ru.mycash.widget

import android.content.Context
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs

/**
 * Хранит последние данные для виджета в SharedPreferences.
 * Обновляется из приложения при каждом рендере главного экрана.
 */
object MyCashWidgetStore {
    private const val PREFS = "mycash_widget"
    private const val KEY_BALANCE = "balance"
    private const val KEY_EXPENSE = "today_expense"
    private const val KEY_CURRENCY = "currency"
    private const val KEY_HIDDEN = "amounts_hidden"
    private const val KEY_DAY = "day"
    private const val DEFAULT_CURRENCY = "₽"

    fun update(
        context: Context,
        balance: Double,
        todayExpense: Double,
        currency: String,
        hidden: Boolean
    ) {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_BALANCE, balance.toString())
            .putString(KEY_EXPENSE, abs(todayExpense).toString())
            .putString(KEY_CURRENCY, currency.trim().ifEmpty { DEFAULT_CURRENCY }.take(8))
            .putBoolean(KEY_HIDDEN, hidden)
            .putString(KEY_DAY, todayKey())
            .apply()
        MyCashWidgetProvider.notifyWidgets(context.applicationContext)
    }

    fun clear(context: Context) {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.edit().clear().apply()
        MyCashWidgetProvider.notifyWidgets(context.applicationContext)
    }

    fun balanceText(context: Context): String {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val currency = prefs.getString(KEY_CURRENCY, DEFAULT_CURRENCY) ?: DEFAULT_CURRENCY
        if (prefs.getBoolean(KEY_HIDDEN, false)) {
            return context.getString(R.string.widget_hidden) + " " + currency
        }
        val raw = prefs.getString(KEY_BALANCE, null) ?: return "— $currency"
        val value = raw.toDoubleOrNull() ?: return "— $currency"
        return formatMoney(value, currency)
    }

    fun expenseText(context: Context): String {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val currency = prefs.getString(KEY_CURRENCY, DEFAULT_CURRENCY) ?: DEFAULT_CURRENCY
        if (prefs.getBoolean(KEY_HIDDEN, false)) {
            return context.getString(R.string.widget_hidden)
        }
        if (prefs.getString(KEY_DAY, "") != todayKey()) {
            return context.getString(R.string.widget_today_empty)
        }
        val raw = prefs.getString(KEY_EXPENSE, null) ?: return context.getString(R.string.widget_today_empty)
        val value = raw.toDoubleOrNull() ?: return context.getString(R.string.widget_today_empty)
        if (abs(value) < 0.005) return context.getString(R.string.widget_today_empty)
        return "−" + formatMoney(abs(value), currency) + " " + context.getString(R.string.widget_today_prefix)
    }

    private fun todayKey(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private fun formatMoney(value: Double, currency: String): String {
        val absValue = abs(value)
        val sign = if (value < 0) "−" else ""
        if (absValue >= 1_000_000_000) {
            return "$sign${formatShort(absValue / 1_000_000_000)} млрд $currency"
        }
        if (absValue >= 1_000_000) {
            return "$sign${formatShort(absValue / 1_000_000)} млн $currency"
        }
        return "$sign${formatShort(absValue)} $currency"
    }

    private fun formatShort(value: Double): String {
        val nf = NumberFormat.getNumberInstance(Locale("ru", "RU"))
        nf.maximumFractionDigits = 2
        nf.minimumFractionDigits = 0
        return nf.format(value)
    }
}
