# MyCash — системный виджет Android 2×2 (вариант 5 «Премиум-градиент»)

Готовый модуль виджета для нативной Android-обёртки приложения (WebView + PWA).
В чистом PWA системный виджет домашнего экрана добавить нельзя — нужна Android-оболочка.

## Что уже сделано в репозитории

- `src/ui/home.js` при каждом рендере главного экрана передаёт в обёртку:
  общий баланс, расходы за сегодня, валюту и флаг скрытых сумм.
- В `index.html` поднята версия кэша до `20261223g`.

## Как встроить в Android-проект

1. Скопируйте файлы из `android-widget/app/src/main/` в соответствующие папки модуля `app`:
   - `java/ru/mycash/widget/*.kt`
   - `res/layout/widget_mycash.xml`
   - `res/xml/mycash_widget_info.xml`
   - `res/drawable/widget_*.xml`, `res/drawable/ic_widget_*.xml`
   - `res/values/strings.xml` (строки добавьте в существующий файл)
2. В `AndroidManifest.xml` внутри `<application>` добавьте `receiver` из `AndroidManifest.snippet.xml`.
3. В `MainActivity` при настройке WebView подключите JS-мост **до загрузки страницы**:

```kotlin
webView.settings.javaScriptEnabled = true
webView.addJavascriptInterface(MyCashWidgetBridge(this), "MyCashWidget")
```

4. Соберите приложение. Виджет появится в списке виджетов Android под названием **«MyCash — баланс»**.
5. Если у приложения другой `namespace`/`applicationId`, замените `package ru.mycash.widget` в трёх `.kt`
   и импорт `R` на пакет вашего приложения. В манифесте поправьте `android:name` у `receiver`.

## Что показывает виджет

- Логотип и название **MyCash** + бейдж **PRO**.
- Заголовок «Общий баланс» и сумму (формат `ru-RU`, для крупных сумм — `млн` / `млрд`).
- Плашку «−2 340 ₽ сегодня» (если трат нет — «Сегодня без трат»).
- Кнопку-стрелку и тап по виджету — открывают приложение.
- Если в приложении скрыты суммы, вместо цифр показывается `•••`.

## Обновление данных

Приложение вызывает `window.MyCashWidget.updateWidget(balance, todayExpense, currency, hidden)`.
Мост сохраняет значения в `SharedPreferences` и сразу обновляет все экземпляры виджета.
Если приложение не открывалось, виджет обновляется раз в 30 минут и при смене даты показывает «Сегодня без трат».

## Макет

Дизайн выбран из `previews/mockups/preview-widget-home-5.html` (вариант 5, компакт 2×2).

## Ограничения

- Это заготовка для Android-проекта: в репозитории нет Gradle-модуля, поэтому код не собирался в APK.
- Для iOS системные виджеты требуют отдельной нативной реализации на Swift/WidgetKit.
