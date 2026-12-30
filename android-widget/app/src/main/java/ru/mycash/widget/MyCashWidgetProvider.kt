package ru.mycash.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.widget.RemoteViews

/**
 * Системный виджет Android 2×2 «MyCash PRO» (вариант 5).
 * Данные приходят из WebView-обёртки через MyCashWidgetBridge.
 */
class MyCashWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (widgetId in appWidgetIds) updateWidget(context, appWidgetManager, widgetId)
    }

    override fun onEnabled(context: Context) {
        notifyWidgets(context)
    }

    companion object {
        fun notifyWidgets(context: Context) {
            val appContext = context.applicationContext
            val manager = AppWidgetManager.getInstance(appContext)
            val ids = manager.getAppWidgetIds(ComponentName(appContext, MyCashWidgetProvider::class.java))
            for (widgetId in ids) updateWidget(appContext, manager, widgetId)
        }

        private fun updateWidget(context: Context, manager: AppWidgetManager, widgetId: Int) {
            val views = RemoteViews(context.packageName, R.layout.widget_mycash)
            views.setTextViewText(R.id.widget_balance, MyCashWidgetStore.balanceText(context))
            views.setTextViewText(R.id.widget_today, MyCashWidgetStore.expenseText(context))

            val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                val immutableFlag = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    PendingIntent.FLAG_IMMUTABLE
                } else {
                    0
                }
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or immutableFlag
                val pending = PendingIntent.getActivity(context, widgetId, launch, flags)
                views.setOnClickPendingIntent(R.id.widget_root, pending)
                views.setOnClickPendingIntent(R.id.widget_open, pending)
            }

            manager.updateAppWidget(widgetId, views)
        }
    }
}
