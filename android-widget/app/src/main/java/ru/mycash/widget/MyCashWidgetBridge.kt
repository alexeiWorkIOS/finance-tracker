package ru.mycash.widget

import android.content.Context
import android.webkit.JavascriptInterface

/**
 * JS-мост для WebView-обёртки.
 *
 * В MainActivity:
 *   webView.addJavascriptInterface(MyCashWidgetBridge(this), "MyCashWidget")
 *
 * В приложении (src/ui/home.js) уже есть вызов:
 *   window.MyCashWidget.updateWidget(balance, todayExpense, currency, hidden)
 */
class MyCashWidgetBridge(context: Context) {
    private val appContext = context.applicationContext

    @JavascriptInterface
    fun updateWidget(balance: String?, todayExpense: String?, currency: String?, hidden: Boolean) {
        val balanceValue = balance?.toDoubleOrNull() ?: 0.0
        val expenseValue = todayExpense?.toDoubleOrNull() ?: 0.0
        val currencyValue = currency?.trim().orEmpty().ifEmpty { "₽" }
        MyCashWidgetStore.update(appContext, balanceValue, expenseValue, currencyValue, hidden)
    }

    @JavascriptInterface
    fun clearWidget() {
        MyCashWidgetStore.clear(appContext)
    }
}
