# MyCashᵖʳᵒ — архитектура

## Что это

Одностраничное веб-приложение (PWA) для учёта личных финансов. Чистый HTML + CSS + JavaScript (ES-модули), без сборки и без npm-зависимостей для самого приложения. Хостинг — GitHub Pages. База, вход и push — Firebase (Firestore, Auth, FCM). Firebase SDK подключается с CDN в `src/config/firebase.js`.

## Карта папок

```
index.html                  Все экраны приложения (один HTML) + подключение стилей и main.js
manifest.json               PWA-манифест
sw.js                       Service worker: PWA и фоновые push (FCM)
firebase-messaging-sw.js    Service worker для Firebase Messaging
firebase.json               Настройки Firebase CLI (правила Firestore)
firestore.rules             Правила безопасности Firestore
.firebaserc                 Проект Firebase (moneytrack-001)
.github/workflows/          GitHub Actions: рассылка push-уведомлений
scripts/                    Node-скрипт рассылки пушей (firebase-admin)

styles/app.css              Все стили приложения (один файл, блоки по разделам)
src/
  main.js                   Точка входа: авторизация, подписки, сброс UI при выходе
  i18n.js                   Переводы RU→EN (словарь RU_EN + переключатель языка)
  config/
    firebase.js             Инициализация Firebase и реэкспорт SDK-функций
    appEnv.js               Константы окружения (ADMIN_PUBLIC_ID и др.)
    constants.js            Общие константы
    content.js              Тексты и контент (тарифы, обновления и т.д.)
    achievements.js         Список достижений
  services/
    firestore.js            Пути к коллекциям пользователя (getUserCol)
    data.js                 Основные данные операций, категорий, профиля
    profile.js              Профиль, баланс, время сессии, lastSeen
    sync.js                 Синхронизация (коды пространств)
    bans.js                 Баны по email, подарки Премиума, журнал, поддержка
    author.js               Автор в синхронизации
    push.js                 Push-уведомления и настройки напоминаний
  state/
    store.js                Единое изменяемое состояние приложения (state)
  ui/
    boot.js                 Вход/регистрация/сброс пароля
    admin.js                Админка: пользователи, баны, подарки, журнал
    banScreen.js            Экран блокировки
    home.js, homeSections.js Главная и порядок блоков
    transactions.js, operationEdit.js, operations.js  Операции
    analytics.js            Анализ трат
    eventsCalendar.js       Календарь событий
    recurring.js            Регулярные платежи
    debts.js, credits.js, goals.js, stash.js          Долги, кредиты, цели, копилка
    cars.js, pets.js, property*.js                    Машины, питомцы, недвижимость
    rates.js                Курсы валют
    profileScreen.js, profileStats.js, achievements.js, avatar.js, nameStyle.js, profileFlag.js  Профиль и оформление
    premium.js              Экран Премиум и статус Премиума
    notifications.js, settings.js, theme.js, uiScale.js, syncSettings.js  Настройки и темы
    suggestions.js, updateVotes.js, updatesView.js, whatsNew.js, faq.js  Обратная связь и обновления
    deleteAccount.js, voiceAmount.js, overlays.js     Прочее
  utils/
    format.js               Форматирование чисел, строк, экранирование
    icons.js                Обёртка над icons/icons.js (svgIcon)
    backup.js, csv.js       Экспорт/импорт и резервная копия
    carBrands.js, propertyData.js  Справочники

icons/                      Иконки PWA и спрайт иконок icons.js
presentation/               Презентация и макеты
previews/
  mockups/                  HTML-макеты вариантов дизайна и их картинки
  screenshots/              Скриншоты
```

## Правила архитектуры

- **Один HTML.** Все экраны — блоки в `index.html` (обычно `id="*-view"`). Показ экрана: скрыть остальные и показать нужный. Общая функция переключения — в модуле экрана.
- **Модули экранов.** Каждый экран — отдельный ES-модуль в `src/ui/`. Модуль сам вешает обработчики на свои элементы и экспортирует функции открытия/обновления. `src/main.js` только подключает модули и управляет жизненным циклом при входе/выходе.
- **Состояние.** Всё изменяемое состояние — в `state` (`src/state/store.js`). Подписки Firestore хранятся в `state.unsub*` и отписываются при выходе и закрытии экранов.
- **Доступ к базе.** Firebase импортируется только из `src/config/firebase.js`. Запросы к данным выносятся в `src/services/`, а не пишутся напрямую в разметке.
- **Стили.** Все стили — в `styles/app.css`, в конце файла добавляется блок с комментарием `/* ===== Название ===== */`. Для тем используются `var(--...)` и селекторы `body[data-theme="dark"]`, `body.custom-dark`.
- **Иконки.** В разметке: `<span data-icon="name" data-icon-size="18"></span>`; в JS: `svgIcon("name", size)`. Новые иконки — в `icons/icons.js`.
- **Переводы.** Любая новая видимая строка добавляется в `RU_EN` в `src/i18n.js` (ключ — русский текст).
- **Кэш.** После изменения `app.css` или JS менять `?v=...` в `index.html`, иначе пользователи получат старые файлы.

## Данные Firestore

- `users/{uid}/...` — операции, категории, счета пользователя (пути — `getUserCol` в `src/services/firestore.js`).
- `profiles/{uid}` — публичный профиль для синхронизации и админки (имя, publicId, email, баланс, lastSeen, totalTime).
- `spaces/{code}` — пространства синхронизации.
- `bans/{email}` — баны по email (причина, срок `until`, 0 — навсегда).
- `banLogs/{id}` — журнал банов и разбанов (только чтение админом).
- `gifts/{uid}` — подарок Премиума (`premiumUntil`).
- `banAppeals/{id}` — обращения забаненных пользователей.
- `suggestions/{id}` — сообщения об ошибках и предложения.
- `stats/users` — счётчик пользователей.

Админ определяется по `ADMIN_PUBLIC_ID` из `src/config/appEnv.js`. Доступ к коллекциям описан в `firestore.rules`.

## Премиум

Премиум активен, если истёк срок подарка (`gifts/{uid}.premiumUntil`) или локального пробного периода. Логика — в `src/ui/premium.js` (`isPremiumDemo`, `syncGiftPremium`).

## Проверка изменений

Сборка (без node): `"$FREEBUFF_BUN" build <file> --target=browser --external '*' --outfile /tmp/chk.js`.
