/**
 * MyCashᵖʳᵒ: i18n — язык интерфейса: русский и английский.
 * Переводит тексты и подписи на экране по словарю. Новые элементы переводятся сами.
 */
export const LANG_KEY = "appLang";

let lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "ru";

const RU_EN = {
  // Подписи полей и кнопок (атрибуты)
  "12 кг": "12 kg",
  "3 года": "3 years",
  "А123ВС77": "A123BC77",
  "Админ-панель": "Admin panel",
  "Адрес": "Address",
  "Анализ трат": "Spending analysis",
  "Важно: приложение в бета-версии": "Important: the app is in beta",
  "Важные платежи": "Important payments",
  "Валюта": "Currency",
  "Валюта долга": "Debt currency",
  "Валюта обязательства": "Liability currency",
  "Ваше имя": "Your name",
  "Введите код": "Enter code",
  "Введите сумму": "Enter amount",
  "Вернуть до": "Due back",
  "Вес, кг": "Weight, kg",
  "Вид меню профиля и настроек": "Profile and settings menu view",
  "Время напоминания о платеже по кредиту": "Loan payment reminder time",
  "Время напоминания о показаниях": "Meter reading reminder time",
  "Время напоминания о событиях питомцев": "Pet events reminder time",
  "Время напоминания об оплате": "Payment reminder time",
  "Время напоминания по машине": "Car reminder time",
  "Выбрать из телефонной книги": "Pick from contacts",
  "Выбрать имя из телефонной книги": "Pick a name from contacts",
  "Гараж": "Garage",
  "Голосовой ввод суммы": "Voice amount input",
  "Дата взвешивания": "Weighing date",
  "Дата и время": "Date and time",
  "Дата рождения питомца": "Pet birthday",
  "Дата следующего платежа": "Next payment date",
  "Дата события": "Event date",
  "День месяца": "Day of month",
  "День напоминания о показаниях": "Meter reading reminder day",
  "День напоминания об оплате": "Payment reminder day",
  "День рождения": "Birthday",
  "Диаграмма расходов по категориям": "Spending by category chart",
  "Добавить операцию": "Add transaction",
  "Добавить событие": "Add event",
  "Доза (например, 1 таблетка)": "Dose (e.g. 1 tablet)",
  "Долги": "Debts",
  "За сколько дней напоминать": "Days before to remind",
  "За сколько дней напоминать о платеже": "Days before payment to remind",
  "Закрыть": "Close",
  "Изменить аватар": "Change avatar",
  "Имя человека": "Person's name",
  "Исходная валюта": "Source currency",
  "Календарь": "Calendar",
  "Категория": "Category",
  "Категория (своя)": "Category (custom)",
  "Категория расхода": "Expense category",
  "Категория события": "Event category",
  "Кличка": "Name",
  "Комментарий": "Comment",
  "Комментарий (необязательно)": "Comment (optional)",
  "Конструктор аватара": "Avatar builder",
  "Кредиты и рассрочки": "Loans and installments",
  "Курсы валют": "Exchange rates",
  "Курсы валют — подробнее": "Exchange rates — details",
  "Лицевой счёт": "Account number",
  "Название (Прививка, обработка…)": "Name (Vaccination, treatment…)",
  "Название (например, Моя квартира)": "Name (e.g. My apartment)",
  "Название (например, Подписки)": "Name (e.g. Subscriptions)",
  "Название (например, Подушка безопасности)": "Name (e.g. Emergency fund)",
  "Название (например, Холодная вода)": "Name (e.g. Cold water)",
  "Название (например, день рождения)": "Name (e.g. birthday)",
  "Название (необязательно), например «Охрана»": "Name (optional), e.g. \"Security\"",
  "Название и телефон клиники": "Clinic name and phone",
  "Название лекарства": "Medicine name",
  "Назначенное лечение": "Prescribed treatment",
  "Например, 3500": "e.g. 3500",
  "Например, 40": "e.g. 40",
  "Например, 85200": "e.g. 85200",
  "Например, Автокредит Kia Rio": "e.g. Car loan Kia Rio",
  "Например, Альфа-Банк": "e.g. Alfa-Bank",
  "Например, лабрадор": "e.g. Labrador",
  "Начало курса": "Course start",
  "Начальное показание": "Initial reading",
  "Недвижимость": "Property",
  "Необязательно": "Optional",
  "Номер ЕРИП или код платежа": "ERIP number or payment code",
  "Номер ветпаспорта": "Vet passport number",
  "Номер клейма или родословной": "Tattoo or pedigree number",
  "Обновить курсы": "Refresh rates",
  "Описание ошибки": "Describe the issue",
  "Открыть анализ трат": "Open spending analysis",
  "Открыть гараж": "Open garage",
  "Открыть долги": "Open debts",
  "Открыть календарь платежей": "Open payment calendar",
  "Открыть календарь событий": "Open event calendar",
  "Открыть кредиты и рассрочки": "Open loans and installments",
  "Открыть недвижимость": "Open property",
  "Открыть питомцев": "Open pets",
  "Открыть тайник": "Open stash",
  "Открыть цели": "Open goals",
  "Оформление имени": "Name style",
  "Пароль": "Password",
  "Пароль (минимум 6 символов)": "Password (at least 6 characters)",
  "Питомцы": "Pets",
  "Повтор события": "Event repeat",
  "Повторять каждый месяц": "Repeat every month",
  "Показание": "Reading",
  "Поменять валюты местами": "Swap currencies",
  "Пополнить карту": "Top up card",
  "Пополнить копилку": "Top up savings",
  "Пополнить наличку": "Top up cash",
  "Поставщик или расчётный центр": "Provider or billing center",
  "Предыдущая карта": "Previous card",
  "Предыдущая неделя": "Previous week",
  "Предыдущий день": "Previous day",
  "Предыдущий месяц": "Previous month",
  "Премиум": "Premium",
  "Приход": "Income",
  "Причина обращения": "Reason for visit",
  "Профиль": "Profile",
  "Путь в дереве ЕРИП: например, Минск → Водоканал → Лицевой счёт": "ERIP tree path: e.g. Minsk → Vodokanal → Account",
  "Рамка аватара": "Avatar frame",
  "Расход": "Expense",
  "Сколько дней": "Number of days",
  "Скопировать ID": "Copy ID",
  "Скрыть суммы": "Hide amounts",
  "Скрыть уведомление": "Dismiss notification",
  "Следующая карта": "Next card",
  "Следующая неделя": "Next week",
  "Следующий день": "Next day",
  "Следующий месяц": "Next month",
  "Стоимость визита": "Visit cost",
  "Стоимость, необязательно": "Cost, optional",
  "Сумма": "Amount",
  "Сумма из жировки": "Amount from bill",
  "Сумма платежа": "Payment amount",
  "Сундук с личными накоплениями": "Personal savings chest",
  "Счёт": "Account",
  "Счёт для расхода": "Account for expense",
  "Счёт списания": "Debit account",
  "Тайник": "Stash",
  "Тариф": "Plan",
  "Тариф Премиум": "Premium plan",
  "Текущий тариф": "Current plan",
  "Тип обязательства": "Liability type",
  "Тип операции": "Transaction type",
  "Тип сообщения": "Message type",
  "УДАЛИТЬ": "DELETE",
  "Уведомления": "Notifications",
  "Удалить фото": "Remove photo",
  "Услуга": "Service",
  "Фильтр обязательств": "Liability filter",
  "Флаг страны": "Country flag",
  "Фото и PDF к визиту": "Photos and PDFs for visit",
  "Фото счётчика": "Meter photo",
  "Целевая валюта": "Target currency",
  "Целевая сумма": "Target amount",
  "Цели": "Goals",
  "Что пошло не так? Опишите ошибку как можно подробнее…": "What went wrong? Describe the issue in as much detail as you can…",
  "Шкала активности: до 20% серая, до 40% белая, до 60% жёлтая, выше 60% зелёная": "Activity scale: up to 20% gray, up to 40% white, up to 60% yellow, above 60% green",
  "Электронная почта": "Email",

  // Тексты на экранах
  "$ Доллар": "$ Dollar",
  "+ Добавить объект": "+ Add property",
  "0 дней": "0 days",
  "0 операций": "0 transactions",
  "BYN Белорус.": "BYN Belarusian",
  "MyCashᵖʳᵒ · напоминание о долге": "MyCashᵖʳᵒ · debt reminder",
  "MyCashᵖʳᵒ Премиум": "MyCashᵖʳᵒ Premium",
  "MyCashᵖʳᵒ ещё в бета-версии. Возможны ошибки, а возможности могут меняться. Спасибо, что тестируете!": "MyCashᵖʳᵒ is still in beta. Errors are possible and features may change. Thank you for testing!",
  "«Добавить» оставит текущие записи и допишет копию. Категории и связи внутри копии сохранятся. «Заменить» сначала удалит все текущие записи, потом загрузит копию.": "\"Add\" keeps your current records and appends the copy. Categories and links inside the copy stay intact. \"Replace\" first deletes all current records, then loads the copy.",
  "Аватар": "Avatar",
  "Админка": "Admin",
  "Аккаунт": "Account",
  "Активен": "Active",
  "Активна": "Active",
  "Активность": "Activity",
  "Активные": "Active",
  "Активные долги": "Active debts",
  "Активных целей": "Active goals",
  "Акцент": "Accent",
  "Банк или магазин (необязательно)": "Bank or store (optional)",
  "Без имени": "No name",
  "Без рубашки": "No shirt",
  "Бесплатно навсегда": "Free forever",
  "Ближайшие события": "Upcoming events",
  "Больше": "More",
  "Больше возможностей для ваших финансов": "More features for your finances",
  "В месяц": "Per month",
  "В среднем": "Average",
  "В среднем в день": "Average per day",
  "В тайнике": "In stash",
  "В цифрах": "In numbers",
  "Важно": "Important",
  "Ваше сообщение": "Your message",
  "Ваши сообщения": "Your messages",
  "Введите слово УДАЛИТЬ": "Type DELETE",
  "Вернуть до (необязательно)": "Due back (optional)",
  "Вес": "Weight",
  "Вес и график": "Weight and chart",
  "Ветклиника": "Vet clinic",
  "Вид меню": "Menu view",
  "Внести платёж": "Make payment",
  "Возвращено": "Returned",
  "Возраст (если дата рождения не указана)": "Age (if no birthday set)",
  "Войти": "Log in",
  "Восстановить из копии на устройстве": "Restore from device backup",
  "Время напоминания": "Reminder time",
  "Вс": "Sun",
  "Все": "All",
  "Все активные пользователи получат Премиум навсегда при релизе приложения.": "All active users will get Premium forever when the app is released.",
  "Все ваши данные будут удалены навсегда: операции, категории, цели, долги, коммунальные записи, тайник и питомцы. Аккаунт и вход тоже удалятся.": "All your data will be deleted forever: transactions, categories, goals, debts, utility records, stash and pets. The account and login will be deleted too.",
  "Все операции": "All transactions",
  "Все счета": "All accounts",
  "Всего": "Total",
  "Всего времени": "Total time",
  "Всего накоплено": "Total saved",
  "Всего трат": "Total spent",
  "Вставьте текст в Telegram, WhatsApp или SMS": "Paste the text into Telegram, WhatsApp or SMS",
  "Вся сумма": "Full amount",
  "Всё": "All",
  "Вт": "Tue",
  "Второстепенный текст": "Secondary text",
  "Вход в MyCashᵖʳᵒ": "Log in to MyCashᵖʳᵒ",
  "Выберите": "Select",
  "Выберите тариф": "Choose a plan",
  "Выйти": "Log out",
  "Выключенные разделы скрываются с главного экрана. Новые разделы появятся здесь автоматически.": "Hidden sections are removed from the home screen. New sections appear here automatically.",
  "Гараж пока пуст": "Garage is empty",
  "Главный экран": "Home screen",
  "Год": "Year",
  "Год выпуска": "Year of manufacture",
  "Гос номер": "License plate",
  "Готово": "Done",
  "Границы": "Borders",
  "Данные": "Data",
  "Данные общие для всех аккаунтов, подключённых по этому коду. Изменения появляются в реальном времени.": "Data is shared by all accounts connected with this code. Changes appear in real time.",
  "Дата": "Date",
  "Дата рождения": "Birthday",
  "Дача": "Country house",
  "Демо-режим · оплата не подключена": "Demo mode · payment is not connected",
  "Демо-режим: оплата пока не подключена. Кнопка включает Премиум на 7 дней, чтобы посмотреть экран.": "Demo mode: payment is not connected yet. The button enables Premium for 7 days so you can see the screen.",
  "День и время": "Day and time",
  "Для иконки 18+ цвет всегда красный": "For the 18+ icon the color is always red",
  "Дней без трат": "Days without spending",
  "Добавить": "Add",
  "Добавить визит": "Add visit",
  "Добавить долг": "Add debt",
  "Добавить к текущим": "Add to current",
  "Добавить курс": "Add rate",
  "Добавить лекарство": "Add medicine",
  "Добавить машину": "Add car",
  "Добавить обязательство": "Add liability",
  "Добавить расход": "Add expense",
  "Добавить цель": "Add goal",
  "Добавлено!": "Added!",
  "Добавьте квартиру, дачу или съёмное жильё — и ведите счета в одном месте.": "Add an apartment, country house or rental home and keep all bills in one place.",
  "Добавьте машину — и ведите пробег, расход топлива, расходы и напоминания в одном месте.": "Add a car and track mileage, fuel use, expenses and reminders in one place.",
  "Добавьте операцию — и здесь появится анализ.": "Add a transaction and the analysis will appear here.",
  "Долги": "Debts",
  "Достижения": "Achievements",
  "Доходы": "Income",
  "Другое": "Other",
  "Ежедневное напоминание": "Daily reminder",
  "Если у вас есть общий код синхронизации, вы выйдете из общей базы. Если код создали вы и к нему подключены другие люди, общие данные удалятся у всех.": "If you have a shared sync code, you will leave the shared database. If you created the code and other people are connected to it, the shared data will be deleted for everyone.",
  "Ждут ответа": "Awaiting reply",
  "Женский": "Female",
  "Журнал визитов к ветеринару": "Vet visit log",
  "За сколько дней и во сколько": "Days before and time",
  "За этот период расходов нет.": "No expenses for this period.",
  "Забыли пароль?": "Forgot password?",
  "Загружаем курсы…": "Loading rates…",
  "Загрузить копию из файла": "Load backup from file",
  "Загрузка копии": "Loading backup",
  "Заменить всё": "Replace all",
  "Записать вес": "Record weight",
  "Зарегистрированные": "Registered",
  "Зарегистрироваться": "Sign up",
  "Значок": "Icon",
  "Идеи": "Ideas",
  "Идея": "Idea",
  "Изменить профиль": "Edit profile",
  "Иконка": "Icon",
  "Имя": "Name",
  "История платежей": "Payment history",
  "История тайника": "Stash history",
  "История функций и улучшений": "History of features and improvements",
  "Итог:": "Total:",
  "Итого": "Total",
  "К возврату": "To be returned",
  "Каждое утро проверим сроки": "Every morning we check due dates",
  "Каждый год": "Every year",
  "Каждый месяц": "Every month",
  "Календарь обязательных платежей": "Mandatory payment calendar",
  "Календарь платежей": "Payment calendar",
  "Календарь расходов за последние 12 месяцев. Каждый квадрат — один день.": "Spending calendar for the last 12 months. Each square is one day.",
  "Календарь событий": "Event calendar",
  "Карта": "Card",
  "Карточки": "Cards",
  "Категории": "Categories",
  "Категория расхода для платежей": "Expense category for payments",
  "Квартира": "Apartment",
  "Клеймо / родословная": "Tattoo / pedigree",
  "Кнопки": "Buttons",
  "Коммунальные": "Utilities",
  "Компактное": "Compact",
  "Кому": "To whom",
  "Конвертер": "Converter",
  "Копилка": "Savings",
  "Копировать": "Copy",
  "Копия — один файл со всеми операциями, категориями, целями, долгами, коммунальными записями, тайником и питомцами. Приложение также само хранит свежую копию на этом устройстве.": "A backup is one file with all transactions, categories, goals, debts, utility records, stash and pets. The app also keeps a fresh backup on this device by itself.",
  "Короткие ответы и пошаговые инструкции по MyCashᵖʳᵒ.": "Short answers and step-by-step guides for MyCashᵖʳᵒ.",
  "Коротко о главном в этом обновлении.": "The key changes in this update.",
  "Кредит": "Loan",
  "Кредитная карта": "Credit card",
  "Кредиты": "Loans",
  "Кредиты, карты и рассрочки": "Loans, cards and installments",
  "Крупный": "Large",
  "Круто, погнали": "Great, let's go",
  "Кто кому должен": "Who owes whom",
  "Лекарства и курс лечения": "Medicines and treatment course",
  "Литры": "Liters",
  "Личный тайник. Его баланс не входит в общий и виден только вам.": "Personal stash. Its balance is not included in the total and is visible only to you.",
  "Марка и модель": "Make and model",
  "Масло: заменить на пробеге, км": "Oil: change at mileage, km",
  "Машина": "Car",
  "Машины, пробег и расходы": "Cars, mileage and expenses",
  "Мелкий": "Small",
  "Меньше": "Less",
  "Месяц": "Month",
  "Мне должны": "Owed to me",
  "Мои данные": "My data",
  "Мужской": "Male",
  "На что больше всего": "Top spending",
  "На что уходит больше всего": "Where most money goes",
  "Нажмите на пользователя, чтобы увидеть его общий баланс. Нажмите на значок часов, чтобы увидеть последние 5 операций. Активность зависит от времени в приложении и давности последнего визита.": "Tap a user to see their total balance. Tap the clock icon to see the last 5 transactions. Activity depends on time in the app and how recently the user visited.",
  "Назад": "Back",
  "Название": "Name",
  "Наличка": "Cash",
  "Налог": "Tax",
  "Напоминание": "Reminder",
  "Напоминание должнику": "Debtor reminder",
  "Напоминания": "Reminders",
  "Напоминать": "Remind",
  "Напоминать push-уведомлением": "Remind via push notification",
  "Напоминать взвешивать раз в месяц": "Monthly weighing reminder",
  "Напомним записать расходы": "We will remind you to log expenses",
  "Напомним заранее": "We will remind you in advance",
  "Напомним заранее, за 1 день и в день события": "We will remind you in advance, 1 day before and on the day",
  "Напомним о дате платежа": "We will remind you of the payment date",
  "Настройки": "Settings",
  "Наша группа в Telegram": "Our Telegram group",
  "Не активные": "Inactive",
  "Не повторять": "Do not repeat",
  "Неделя": "Week",
  "Новая категория": "New category",
  "Новая цель": "New goal",
  "Новое обязательство": "New liability",
  "Новое показание": "New reading",
  "Новое событие": "New event",
  "Новый год": "New Year",
  "Новый объект": "New property",
  "Новый расход": "New expense",
  "Новый реквизит": "New requisites",
  "Новый счёт": "New account",
  "Номер ветпаспорта": "Vet passport number",
  "Номер и путь сохранятся для этого объекта. Кнопка «Скопировать лицевой счёт» появится рядом с услугой.": "The number and path are saved for this property. The \"Copy account number\" button will appear next to the service.",
  "Номер чипа": "Chip number",
  "ОСАГО до": "Insurance until",
  "ОСАГО, техосмотр, масло и шины": "Insurance, inspection, oil and tires",
  "Общая сумма (стоимость)": "Total amount (cost)",
  "Общий": "All",
  "Общий баланс": "Total balance",
  "Общий баланс: 128 450 ₽": "Total balance: 128 450 ₽",
  "Общий долг": "Total debt",
  "Обычный": "Normal",
  "Один раз": "Once",
  "Онлайн": "Online",
  "Операции": "Transactions",
  "Операций пока нет": "No transactions yet",
  "Опишите проблему — администрация ответит лично вам": "Describe the issue — the admin will reply to you personally",
  "Оплата коммуналки": "Utility payment",
  "Оплата по обязательству": "Liability payment",
  "Оплатить": "Pay",
  "Оплатить без пени — до 25 числа": "Pay without penalties — by the 25th",
  "Осень": "Autumn",
  "Основание": "Reason",
  "Основное": "General",
  "Основные": "Main",
  "Осталось вернуть": "Left to return",
  "Остаток долга": "Remaining debt",
  "Отдельное уведомление": "Separate notification",
  "Отключить демо-режим": "Turn off demo mode",
  "Отключиться от синхронизации": "Disconnect from sync",
  "Открыть": "Open",
  "Отлично": "Great",
  "Отмена": "Cancel",
  "Отменить": "Cancel",
  "Отменить последний платёж": "Undo last payment",
  "Отправить": "Send",
  "Оформление": "Appearance",
  "Ошибка": "Error",
  "Пароль от аккаунта": "Account password",
  "Паспорт и здоровье": "Passport and health",
  "Пастель": "Pastel",
  "Платежи по кредитам и рассрочкам": "Loan and installment payments",
  "Платежи, ОСАГО и события питомцев": "Payments, insurance and pet events",
  "Платёж в месяц": "Monthly payment",
  "Пн": "Mon",
  "По типам": "By type",
  "Повтор": "Repeat",
  "Погашение долга": "Debt repayment",
  "Поделиться приложением": "Share the app",
  "Подключиться по коду": "Connect by code",
  "Пока нет объектов.": "No properties yet.",
  "Показания": "Readings",
  "Показания счётчиков": "Meter readings",
  "Показать выполненные": "Show completed",
  "Показать закрытые": "Show closed",
  "Пол": "Gender",
  "Половина": "Half",
  "Пользователей": "Users",
  "Поля": "Fields",
  "Помощь": "Help",
  "Понятно": "Got it",
  "Пополнить": "Top up",
  "Попробовать 7 дней": "Try for 7 days",
  "Пора подать показания — 15–20 число": "Time to submit readings — 15th–20th",
  "Порода": "Breed",
  "Потрачено": "Spent",
  "Праздники": "Holidays",
  "Предыдущее показание": "Previous reading",
  "Премиум активен": "Premium is active",
  "Прививки, обработки и визиты": "Vaccinations, treatments and visits",
  "Приложение в BETA": "App is in BETA",
  "Присоединяйтесь к сообществу": "Join the community",
  "Приход (+)": "Income (+)",
  "Приход:": "Income:",
  "Пробег и расход": "Mileage and fuel use",
  "Пробег на одометре, км": "Odometer reading, km",
  "Пробег, км": "Mileage, km",
  "Проверить": "Check",
  "Проверка правил базы": "Checking database rules",
  "Проверяем платежи каждый день": "We check payments every day",
  "Пт": "Fri",
  "Размер": "Size",
  "Размер шрифта": "Font size",
  "Размер шрифта меняет только текст. Настройка сохраняется на устройстве.": "Font size changes text only. The setting is saved on this device.",
  "Рамка": "Frame",
  "Рассрочка": "Installment",
  "Рассрочки": "Installments",
  "Расход (-)": "Expense (-)",
  "Расход:": "Expense:",
  "Расходы": "Expenses",
  "Расходы на машину": "Car expenses",
  "Регулярные платежи": "Recurring payments",
  "Редактировать операцию": "Edit transaction",
  "Резервная копия": "Backup",
  "Ремонт": "Repair",
  "Рубашки": "Shirts",
  "С ответом": "Answered",
  "Сакура": "Sakura",
  "Сакура+": "Sakura+",
  "Самая большая": "Largest",
  "Сб": "Sat",
  "Сбросить": "Reset",
  "Светлая": "Light",
  "Свои события": "Custom events",
  "Своя": "Custom",
  "Своя палитра": "Custom palette",
  "Сегодня": "Today",
  "Синхронизация": "Sync",
  "Скачать копию в файл": "Download backup file",
  "Скопировать текст": "Copy text",
  "Скоро": "Soon",
  "Снять": "Remove",
  "События питомцев": "Pet events",
  "Создайте код на одном аккаунте и введите его на другом — операции и категории станут общими.": "Create a code on one account and enter it on another — transactions and categories become shared.",
  "Создать код синхронизации": "Create sync code",
  "Сообщения об ошибках": "Bug reports",
  "Сообщить об ошибке": "Report a bug",
  "Сохранить": "Save",
  "Список": "List",
  "Ср": "Wed",
  "Срок": "Term",
  "Срок, мес. (необязательно)": "Term, months (optional)",
  "Ставка, % (необязательно)": "Rate, % (optional)",
  "Старое": "Old",
  "Старт": "Start",
  "Стиль имени": "Name style",
  "Страховка": "Insurance",
  "Сумма и тип": "Amount and type",
  "Сумма из жировки важнее расчёта по тарифу — заполните её, когда придёт официальная квитанция. Фото сохранится вместе с показанием.": "The bill amount is more important than the tariff calculation — fill it in when the official bill arrives. The photo is saved with the reading.",
  "Счётчик": "Meter",
  "Счётчики, тарифы и платежи": "Meters, tariffs and payments",
  "Съёмное жильё": "Rental home",
  "ТО": "Maintenance",
  "Так будет выглядеть текст в приложении.": "This is how text will look in the app.",
  "Текст": "Text",
  "Тепловая карта трат": "Spending heatmap",
  "Техосмотр до": "Inspection until",
  "Тип расхода": "Expense type",
  "Топ категория": "Top category",
  "Топливо": "Fuel",
  "Тёмная": "Dark",
  "Удаление аккаунта": "Delete account",
  "Удаление стирает все операции, категории, цели, долги и питомцев. Вернуть данные нельзя. Сначала сделайте экспорт в CSV.": "Deleting erases all transactions, categories, goals, debts and pets. Data cannot be restored. Export to CSV first.",
  "Удалить": "Delete",
  "Удалить аккаунт и данные": "Delete account and data",
  "Удалить навсегда": "Delete forever",
  "Удалить обязательство": "Delete liability",
  "Удалить операцию": "Delete transaction",
  "Удалить показание": "Delete reading",
  "Удалить счётчик": "Delete meter",
  "Уже оплачен": "Already paid",
  "Уровень": "Level",
  "Уровень и достижения": "Level and achievements",
  "Финансовый пульс": "Financial pulse",
  "Финансы": "Finances",
  "Флаг": "Flag",
  "Фон": "Background",
  "Фонарик": "Flashlight",
  "Фото и PDF до 500 КБ. Можно прикрепить несколько.": "Photos and PDFs up to 500 KB. You can attach several.",
  "Цвет": "Color",
  "Цели и накопления": "Goals and savings",
  "Цель в работе": "Active goal",
  "Цены указаны в рублях и белорусских рублях. Оплата появится в следующем обновлении.": "Prices are in Russian rubles and Belarusian rubles. Payment will appear in the next update.",
  "Чт": "Thu",
  "Что входит в Премиум": "What Premium includes",
  "Что нового": "What's new",
  "Что нового в MyCashᵖʳᵒ": "What's new in MyCashᵖʳᵒ",
  "Что считаем": "What we count",
  "Шины": "Tires",
  "Шины: сменить до": "Tires: change by",
  "Экспорт операций в CSV": "Export transactions to CSV",
  "Элементы": "Elements",
  "Эффекты поверх любой темы — цвета темы не меняются.": "Effects over any theme — theme colors do not change.",
  "Я должен": "I owe",
  "во всех сессиях": "in all sessions",
  "высокая": "high",
  "дн.": "days",
  "до 20%": "up to 20%",
  "до 40%": "up to 40%",
  "до 60%": "up to 60%",
  "записей": "records",
  "зарегистрированных пользователей": "registered users",
  "зарегистрировано": "registered",
  "м³": "m³",
  "макс. операция": "max transaction",
  "мес.": "mo.",
  "на пользователя": "per user",
  "нет обязательств": "no liabilities",
  "нет платежей": "no payments",
  "первая запись": "first record",
  "подушка": "cushion",
  "пользователей уже в MyCashᵖʳᵒ": "users already in MyCashᵖʳᵒ",
  "с бюджетом": "with budget",
  "сейчас в приложении": "in the app now",
  "— Что нового": "— What's new",
  "€ Евро": "€ Euro",
  "₽ Рубль": "₽ Ruble",

  // Категории по умолчанию
  "Продукты": "Groceries",
  "Кафе и рестораны": "Cafes and restaurants",
  "Транспорт": "Transport",
  "Авто": "Car",
  "Дом и ЖКХ": "Home and utilities",
  "Подписки": "Subscriptions",
  "Здоровье": "Health",
  "Одежда": "Clothes",
  "Развлечения": "Entertainment",
  "Зарплата": "Salary",
  "Подработка": "Side job",
  "Подарки": "Gifts",
  "Проценты": "Interest",

  // Частые сообщения и подписи из кода
  "Баланс карты": "Card balance",
  "Баланс наличных": "Cash balance",
  "Баланс копилки": "Savings balance",
  "Введите сумму": "Enter an amount",
  "Введите название": "Enter a name",
  "Сначала добавьте категорию в разделе «Категории»": "First add a category in the Categories section",
  "Нет категорий — добавьте в «Категории»": "No categories — add one in Categories",
  "Ошибка сохранения: ": "Save error: ",
  "Операция добавлена, но повтор не сохранился: ": "Transaction added, but the repeat was not saved: ",
  "Платёж: ": "Payment: ",
  "Ветеринар: ": "Vet: ",
  "Повтор каждый месяц, ": "Repeat every month, ",
  " числа": " day",
  " напомним в день платежа": " · we will remind on the payment day",
  "Приход": "Income",
  "Расход": "Expense",
  "Добавил: ": "Added by: ",
  "Вы": "You",
  "Участник": "Member",
  "Нет операций": "No transactions",
  "Удалить операцию?": "Delete transaction?",
  "Удалить цель?": "Delete goal?",
  "Удалить долг?": "Delete debt?",
  "Приостановить": "Pause",
  "Продолжить": "Resume",
  "Приостановлен": "Paused",
  "напоминание": "reminder",
  "Разделов пока нет.": "No sections yet.",
  "Вы забанены": "You are banned",
  "Администратор закрыл доступ к аккаунту. Если это ошибка — напишите нам, мы проверим.": "The administrator has closed access to this account. If this is a mistake, write to us and we will check.",
  "Написать в поддержку": "Contact support",
  "Опишите ситуацию…": "Describe your situation…",
  "Опишите ситуацию": "Describe your situation",
  "Ответ придёт на вашу почту": "We will reply to your email",
  "Отправляем…": "Sending…",
  "Напишите пару слов о ситуации": "Write a few words about your situation",
  "Не удалось отправить сообщение. Попробуйте ещё раз.": "Could not send the message. Please try again.",
  "Сообщение отправлено. Ответ придёт на вашу почту.": "Message sent. We will reply to your email.",
  "Премиум активен": "Premium is active",
  "Премиум активен · подарок": "Premium is active · gift",
  "Премиум в подарок до ": "Premium gift until ",
  "онлайн": "online",
  "польз.": "users",
  "нет данных": "no data",
  "Забанен": "Banned",
  "Подарить Премиум": "Gift Premium",
  "Карта · нал. · копилка": "Card · cash · savings",
  "Проверка правил базы — в кнопке «…» в шапке.": "Database rules check — the «…» button in the header.",
  "Забанить по email": "Ban by email",
  "Заблокировать по email": "Block by email",
  "Блокировка по email": "Block by email",
  "Заблокировать": "Block",
  "Разблокировать": "Unblock",
  "Разбанен": "Unbanned",
  "Причина": "Reason",
  "причина не указана": "no reason",
  "навсегда": "forever",
  "1 день": "1 day",
  "7 дней": "7 days",
  "30 дней": "30 days",
  "Навсегда": "Forever",
  "Оскорбления и агрессия": "Abuse and aggression",
  "Мошенничество и обман": "Fraud and deception",
  "Спам и реклама": "Spam and ads",
  "Фейковые данные": "Fake data",
  "Нарушение правил сервиса": "Violation of service rules",
  "Выберите причину блокировки": "Choose a ban reason",
  "Введите корректный email": "Enter a valid email",
  "Журнал блокировок": "Ban log",
  "Журнал": "Log",
  "Правила базы": "Database rules",
  "Недавние": "Recent",
  "не проверялись": "not checked",
  "проверяем…": "checking…",
  "есть ошибки": "has errors",
  "Скрыть проверку": "Hide check",
  "Ничего не найдено.": "Nothing found.",
  "Операции": "Operations",
  "Забанить": "Ban",
  "Выдать Премиум": "Grant Premium",
  "Найти пользователя: имя, ID или email": "Find a user: name, ID or email",
  "Поиск по пользователям": "Search users",
  "Открыть сообщения об ошибках": "Open bug reports",
  "Проверка правил базы — в нижней панели админки.": "Database rules check — in the bottom panel of the admin screen.",
  "Действий пока нет.": "No actions yet.",
  "Пользователь с этим email не сможет войти в приложение до конца срока.": "A user with this email cannot sign in until the term ends.",
  "Перевод между счетами": "Transfer between accounts",
  "Перевести": "Transfer",
  "Откуда": "From",
  "Куда": "To",
  "Сумма перевода": "Transfer amount",
  "Выберите разные счета": "Choose different accounts",
  "Введите сумму больше нуля": "Enter an amount greater than zero",

  // Установка приложения на телефон
  "Установить на телефон": "Install on phone",
  "Добавьте MyCashᵖʳᵒ на экран «Домой» — приложение откроется без адресной строки и будет работать как обычное.": "Add MyCashᵖʳᵒ to your Home Screen — the app opens without the address bar and works like a regular app.",
  "Добавьте MyCashᵖʳᵒ на главный экран — приложение откроется без адресной строки и будет работать как обычное.": "Add MyCashᵖʳᵒ to your home screen — the app opens without the address bar and works like a regular app.",
  "Откройте MyCashᵖʳᵒ на телефоне в браузере и добавьте на главный экран.": "Open MyCashᵖʳᵒ on your phone in a browser and add it to your home screen.",
  "После установки MyCashᵖʳᵒ откроется без адресной строки и будет работать как обычное приложение.": "After installation, MyCashᵖʳᵒ opens without the address bar and works like a regular app.",
  "Safari на iPhone и iPad": "Safari on iPhone and iPad",
  "Chrome на Android": "Chrome on Android",
  "iPhone и iPad (Safari)": "iPhone and iPad (Safari)",
  "Нажмите «⋮» в правом верхнем углу браузера.": "Tap «⋮» in the top-right corner of the browser.",
  "Выберите «Установить приложение» или «Добавить на главный экран».": "Choose “Install app” or “Add to Home screen”.",
  "Подтвердите установку — значок MyCashᵖʳᵒ появится на главном экране.": "Confirm the installation — the MyCashᵖʳᵒ icon will appear on your home screen.",
  "Нажмите кнопку «Поделиться» (квадрат со стрелкой) внизу экрана Safari.": "Tap «Share» (square with an arrow) at the bottom of the Safari screen.",
  "Прокрутите список и выберите «На экран „Домой“».": "Scroll the list and choose “Add to Home Screen”.",
  "Нажмите «Добавить» — значок MyCashᵖʳᵒ появится на главном экране.": "Tap “Add” — the MyCashᵖʳᵒ icon will appear on your home screen.",

  // Новогоднее поздравление 2027
  "MyCash Pro · Новый год": "MyCash Pro · New Year",
  "С Новым 2027 годом!": "Happy New Year 2027!",
  "Пусть новый год принесёт достаток, спокойствие и исполнение всех финансовых целей. Спасибо, что вы с нами!": "May the new year bring prosperity, peace, and the fulfillment of all your financial goals. Thank you for being with us!",
  "С уважением,": "Best regards,",
  "команда MyCash Pro": "the MyCash Pro team",
  "Спасибо!": "Thank you!",
  "Пользователь": "User",
  "Пользователь нажал «Спасибо!»": "A user pressed “Thank you!”",
  "Пользователи нажали «Спасибо!»": "Users pressed “Thank you!”",
  "Нажали «Спасибо»": "Pressed “Thank you”",
  "Нажали «Спасибо!»": "Pressed “Thank you!”",
  "Пока никто не нажал «Спасибо!».": "No one has pressed “Thank you!” yet.",
  "Скрыть список": "Hide list",
  "Спасибо за Новый год": "New Year thanks"
};

const origText = new WeakMap();
const origAttr = new WeakMap();
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "NOSCRIPT", "CODE", "PRE"]);
const ATTRS = ["placeholder", "aria-label", "title"];
let observer = null;
const OBSERVE_OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };

function translateString(value) {
  if (!value || !/[\u0400-\u04FF]/.test(value)) return value;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(value);
  if (!m) return value;
  const core = m[2];
  const en = RU_EN[core];
  if (en === undefined) return value;
  return m[1] + en + m[3];
}

function translateTextNode(node) {
  const cur = node.nodeValue || "";
  if (!/[\u0400-\u04FF]/.test(cur) && !origText.has(node)) return;
  const stored = origText.get(node);
  if (lang === "ru") {
    if (stored !== undefined && cur === translateString(stored)) {
      node.nodeValue = stored;
    }
    origText.delete(node);
    return;
  }
  let base = cur;
  if (stored !== undefined) {
    const expected = translateString(stored);
    if (cur === expected || cur === stored) base = stored;
  }
  const next = translateString(base);
  if (next !== base) {
    origText.set(node, base);
    // Do not write the same text again: that fires the observer forever.
    if (node.nodeValue !== next) node.nodeValue = next;
  } else {
    origText.delete(node);
  }
}

function translateAttrs(el) {
  if (!el || el.nodeType !== 1) return;
  let store = origAttr.get(el);
  for (const name of ATTRS) {
    if (!el.hasAttribute || !el.hasAttribute(name)) continue;
    const cur = el.getAttribute(name) || "";
    const stored = store && store[name];
    if (lang === "ru") {
      if (stored !== undefined && cur === translateString(stored) && cur !== stored) el.setAttribute(name, stored);
      if (store) delete store[name];
      continue;
    }
    let base = cur;
    if (stored !== undefined) {
      const expected = translateString(stored);
      if (cur === expected || cur === stored) base = stored;
    }
    const next = translateString(base);
    if (next !== base) {
      if (!store) { store = {}; origAttr.set(el, store); }
      store[name] = base;
      // Do not write the same value again: that fires the observer forever.
      if (cur !== next) el.setAttribute(name, next);
    } else if (store) {
      delete store[name];
    }
  }
}

function skipNode(node) {
  let el = node.nodeType === 1 ? node : node.parentElement;
  while (el && el !== document.documentElement) {
    if (SKIP_TAGS.has(el.tagName) || el.hasAttribute("data-no-i18n")) return true;
    el = el.parentElement;
  }
  return false;
}

function walk(node) {
  if (!node) return;
  if (node.nodeType === 3) {
    if (!skipNode(node)) translateTextNode(node);
    return;
  }
  if (node.nodeType !== 1 && node.nodeType !== 11) return;
  if (node.nodeType === 1) {
    if (skipNode(node)) return;
    translateAttrs(node);
  }
  let child = node.firstChild;
  while (child) {
    walk(child);
    child = child.nextSibling;
  }
}

export function currentLang() {
  return lang;
}

export function applyLanguage() {
  document.documentElement.lang = lang === "en" ? "en" : "ru";
  // Pause the observer while we translate, so our own edits do not call us again.
  if (observer) observer.disconnect();
  try {
    walk(document.body);
    syncLangButtons();
  } finally {
    if (observer) observer.observe(document.body, OBSERVE_OPTS);
  }
}

function syncLangButtons() {
  document.querySelectorAll("#lang-seg .seg-btn").forEach(btn => {
    const on = btn.dataset.lang === lang;
    btn.classList.toggle("sel", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

export function setLanguage(next) {
  const value = next === "en" ? "en" : "ru";
  if (value === lang) { syncLangButtons(); return; }
  lang = value;
  localStorage.setItem(LANG_KEY, lang);
  applyLanguage();
  window.dispatchEvent(new Event("langchange"));
}

function startObserver() {
  if (observer || typeof MutationObserver === "undefined") return;
  observer = new MutationObserver(mutations => {
    if (lang !== "en") return;
    for (const mut of mutations) {
      if (mut.type === "characterData") {
        if (!skipNode(mut.target)) translateTextNode(mut.target);
      } else if (mut.type === "attributes") {
        if (mut.target.nodeType === 1 && !skipNode(mut.target)) translateAttrs(mut.target);
      } else if (mut.type === "childList") {
        mut.addedNodes.forEach(n => walk(n));
      }
    }
  });
  observer.observe(document.body, OBSERVE_OPTS);
}

document.addEventListener("click", e => {
  const btn = e.target.closest && e.target.closest("#lang-seg .seg-btn");
  if (btn) setLanguage(btn.dataset.lang);
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => { applyLanguage(); startObserver(); });
} else {
  applyLanguage();
  startObserver();
}

window.addEventListener("langchange", () => {
  if (typeof window.hydrateIcons === "function") window.hydrateIcons();
});
