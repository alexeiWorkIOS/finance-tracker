
const sdkPath = "https://" + ["www", "gstatic", "com"].join(".") + "/firebasejs/10.12.0";
const { initializeApp } = await import(sdkPath + "/firebase-app.js");
const { getFirestore, collection, addDoc, onSnapshot, query, orderBy, deleteDoc, doc, updateDoc, writeBatch, getDoc, getDocs, setDoc, arrayUnion, arrayRemove, runTransaction, increment } = await import(sdkPath + "/firebase-firestore.js");
const { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut, updateProfile } = await import(sdkPath + "/firebase-auth.js");

const firebaseConfig = {
  apiKey: "AIzaSyDhi4TZC8VWF1hkBDXo-hZlunt1uqgtA0U",
  authDomain: ["moneytrack-001", "firebaseapp", "com"].join("."),
  projectId: "moneytrack-001",
  storageBucket: ["moneytrack-001", "firebasestorage", "app"].join("."),
  messagingSenderId: "778536625147",
  appId: "1:778536625147:web:b63d88be02d8e81b15e15e"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const ADMIN_PUBLIC_ID = "MC-8FA9UKWD";

const svgIcon = window.svgIcon;
const resolveIconName = window.resolveIconName;

let currentTab = "all", allDocs = [], categories = [], currentUser = null, unsub = null, unsubCats = null, unsubDebts = null;
let catType = "expense", selectedIcon = "shopping-cart", selectedColor = "#22c55e";
let opsFilter = "all", opsType = "all";
let anaPeriod = "month", anaAccount = "all";
let debtDocs = [], debtType = "lent", debtsShowClosed = false;
let goalDocs = [], unsubGoals = null, goalsShowClosed = false, goalTopupId = null;
let unsubAdmin = null, unsubAdminSpaces = null, adminProfiles = [], adminSpaces = {}, sessionTimer = null, activeSince = 0;
let adminOpenUser = null, lastPublishedBalances = "";
let suggestionDocs = [], unsubSuggestions = null, suggestionsLive = false, suggestionsError = "";
let sgEditingId = null, sgDrafts = {}, sgToastTimer = null, sgToastHideTimer = null;
let syncCode = "";
const getCol = () => syncCode ? collection(db, "spaces", syncCode, "transactions") : collection(db, "users", currentUser.uid, "transactions");
const getCatCol = () => syncCode ? collection(db, "spaces", syncCode, "categories") : collection(db, "users", currentUser.uid, "categories");
const getDebtCol = () => syncCode ? collection(db, "spaces", syncCode, "debts") : collection(db, "users", currentUser.uid, "debts");
const getGoalCol = () => syncCode ? collection(db, "spaces", syncCode, "goals") : collection(db, "users", currentUser.uid, "goals");
const getPropertyCol = () => syncCode ? collection(db, "spaces", syncCode, "properties") : collection(db, "users", currentUser.uid, "properties");
const getPropertyBillCol = () => syncCode ? collection(db, "spaces", syncCode, "propertyBills") : collection(db, "users", currentUser.uid, "propertyBills");
const getPropertyMeterCol = () => syncCode ? collection(db, "spaces", syncCode, "propertyMeters") : collection(db, "users", currentUser.uid, "propertyMeters");
const getPropertyRequisiteCol = () => syncCode ? collection(db, "spaces", syncCode, "propertyRequisites") : collection(db, "users", currentUser.uid, "propertyRequisites");
const syncStorageKey = uid => "syncSpace:" + uid;

const DEFAULT_CATS = [
  { name: "Продукты", type: "expense", icon: "shopping-cart", color: "#22c55e" },
  { name: "Кафе и рестораны", type: "expense", icon: "coffee", color: "#f59e0b" },
  { name: "Транспорт", type: "expense", icon: "bus", color: "#3b82f6" },
  { name: "Авто", type: "expense", icon: "car", color: "#6366f1" },
  { name: "Дом и ЖКХ", type: "expense", icon: "house", color: "#0ea5e9" },
  { name: "Подписки", type: "expense", icon: "calendar-clock", color: "#a855f7" },
  { name: "Здоровье", type: "expense", icon: "heart-pulse", color: "#ef4444" },
  { name: "Одежда", type: "expense", icon: "shirt", color: "#ec4899" },
  { name: "Развлечения", type: "expense", icon: "film", color: "#f97316" },
  { name: "Другое", type: "expense", icon: "package", color: "#64748b" },
  { name: "Зарплата", type: "income", icon: "wallet", color: "#16a34a" },
  { name: "Подработка", type: "income", icon: "briefcase", color: "#0ea5e9" },
  { name: "Подарки", type: "income", icon: "gift", color: "#a855f7" },
  { name: "Проценты", type: "income", icon: "trending-up", color: "#f59e0b" },
  { name: "Другое", type: "income", icon: "package", color: "#64748b" }
];

const ICONS = window.ICON_LIST;
const COLORS = ["#22c55e", "#16a34a", "#0ea5e9", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#ef4444", "#f97316", "#f59e0b", "#84cc16", "#14b8a6", "#64748b", "#111827"];
const AGE18_ICON = "age-18";
const AGE18_COLOR = "#dc2626";

const UPDATES = [
  {
    version: "v0.0.16",
    name: "MyCash",
    date: "14 декабря 2026",
    items: [
      { icon: "sparkles", title: "Предложения", text: "Новая кнопка на главном экране: поделитесь идеей, а администрация ответит — все предложения и ответы видны в общей ленте." },
      { icon: "bell", title: "Уведомления об ответах", text: "Когда администрация отвечает на ваше предложение, в приложении появляется уведомление с текстом ответа." }
    ]
  },
  {
    version: "v0.0.15",
    name: "MyCash",
    date: "14 декабря 2026",
    items: [
      { icon: "copy", title: "Реквизиты и ЕРИП", text: "Лицевые счета, номера ЕРИП и путь в дереве ЕРИП по каждой услуге — с кнопкой «Скопировать»." },
      { icon: "bell", title: "Напоминания по этапам", text: "Два отдельных уведомления: подать показания счётчиков и оплатить коммуналку до 25-го." }
    ]
  },
  {
    version: "v0.0.14",
    name: "MyCash",
    date: "14 декабря 2026",
    items: [
      { icon: "chart-line", title: "Ресурсы и деньги", text: "Две линии на одном графике: видно, счёт вырос из-за расхода или из-за тарифа." },
      { icon: "trending-down", title: "Год к году", text: "Сравнение выбранного месяца с тем же месяцем год назад — честная оценка отопительного сезона." },
      { icon: "leaf", title: "Эко-бейдж", text: "Если вода или свет снижаются три месяца подряд, карточка покажет экономию по тарифам." }
    ]
  },
  {
    version: "v0.0.13",
    name: "MyCash",
    date: "14 декабря 2026",
    items: [
      { icon: "gauge", title: "Счётчики и тарифы", text: "Вода, свет, газ и отопление: предыдущее показание, расход и сумма по тарифу — в одном экране." },
      { icon: "flashlight", title: "Фонарик и фото", text: "Кнопка фонарика прямо в форме показаний и фото счётчика на случай споров с расчётным центром." },
      { icon: "receipt", title: "Фиксированные платежи", text: "Интернет, домофон, капремонт и вывоз мусора — отдельный блок без кубов и киловатт." }
    ]
  },
  {
    version: "v0.0.12",
    name: "MyCash",
    date: "14 декабря 2026",
    items: [
      { icon: "house", title: "Недвижимость", text: "Несколько объектов — квартира, дача, съёмное жильё — с отдельными счетами и историей." },
      { icon: "wallet", title: "Оплата месяца", text: "Шкала прогресса показывает, сколько счетов закрыто и на какую сумму." },
      { icon: "zap", title: "Светофор аномалий", text: "Рост счёта на 18% и больше подсвечивается с подсказкой: вырос расход или тариф." },
      { icon: "user", title: "Аватар профиля", text: "Четыре аватара на выбор — карандаш рядом с фото открывает редактирование имени." }
    ]
  },
  {
    version: "v0.0.11",
    name: "MyCash",
    date: "13 декабря 2026",
    items: [
      { icon: "paw-print", title: "Питомцы", text: "Паспорт питомца, события (обработки, прививки) и журнал визитов к ветеринару с фото и PDF." },
      { icon: "heart-pulse", title: "Финансовый пульс", text: "Уровень дисциплины, серия дней без пропусков и подушка на случай трат." },
      { icon: "target", title: "Цели и накопления", text: "Цели с прогрессом, пополнением и отметкой о выполнении." },
      { icon: "eye", title: "Скрытие сумм", text: "Глаз в шапке прячет все суммы на экране — вместо цифр «•••»." },
      { icon: "bell", title: "Уведомления", text: "Колокольчик в шапке показывает новые обновления и открывает «Что нового»." },
      { icon: "book-open", title: "Помощь (FAQ)", text: "Ответы на частые вопросы — теперь в профиле." },
      { icon: "credit-card", title: "Иллюстрации счетов", text: "На карточках появились банковская карта, купюры и копилка." },
      { icon: "palette", title: "Цветной баланс", text: "Карточка баланса подсвечивается цветом выбранного счёта, с лёгким глянцем." },
      { icon: "trending-up", title: "Пилюли приход/расход", text: "Суммы дохода и расхода в цветных пилюлях со стрелками тренда." },
      { icon: "layout-dashboard", title: "Обновлённая шапка", text: "Имя пользователя, плоские иконки без кружков, аккуратный логотип и бейдж BETA." },
      { icon: "user", title: "Красивый профиль", text: "Градиентный аватар и цветные плитки меню." }
    ]
  },
  {
    version: "v0.0.10",
    name: "MyCash",
    date: "12 декабря 2026",
    items: [
      { icon: "folder-tree", title: "Категории и подкатегории", text: "Свои иконки, цвета и вложенность." },
      { icon: "receipt", title: "Операции", text: "Фильтры по счёту и типу, время операции и комментарии." },
      { icon: "credit-card", title: "Карты счетов", text: "Свайпаемые карточки с балансом, приходом и расходом." },
      { icon: "trending-up", title: "Компактные суммы", text: "Большие суммы сокращаются и не ломают вёрстку." },
      { icon: "calendar-days", title: "Тепловая карта трат", text: "Календарь расходов за последние 12 месяцев." },
      { icon: "target", title: "Анализ трат", text: "Анимированная диаграмма по категориям за неделю, месяц, год или всё время." },
      { icon: "scale", title: "Долги", text: "«Мне должны» и «Я должен», погашение и история." },
      { icon: "contact", title: "Имя из телефонной книги", text: "В форме долга имя можно выбрать из контактов или ввести вручную (Chrome на Android)." },
      { icon: "key", title: "Тайник", text: "Личный сундук с суммой и своими категориями. Не входит в общий баланс." },
      { icon: "users", title: "Синхронизация по коду", text: "Несколько аккаунтов могут вести общие операции и категории." },
      { icon: "users", title: "Счётчик пользователей", text: "Плашка показывает, сколько людей уже в MyCash — на входе и в профиле." },
      { icon: "user", title: "Личный ID", text: "Уникальный идентификатор, который не меняется. Копируется нажатием." },
      { icon: "palette", title: "Пол и цвет имени", text: "В настройках можно выбрать пол: имя станет синим или розовым." },
      { icon: "settings", title: "Настройки", text: "Тёмная тема, валюта и экспорт операций в CSV." },
      { icon: "smartphone", title: "PWA", text: "Приложение можно установить на главный экран телефона." },
      { icon: "trending-up", title: "Бренд MyCash", text: "Изумрудный градиент, анимированный логотип, плашка BETA с бликом и версией." },
      { icon: "palette", title: "Темы", text: "Светлая, тёмная, серая и пять готовых: Морская, Закат, Лесная, Лаванда и Графит — с превью в настройках." },
      { icon: "brush", title: "Своя палитра", text: "Отдельное окно с живым предпросмотром и 10 цветами: основные, элементы и финансы." },
      { icon: "settings", title: "Сохранение оформления", text: "Цвета применяются сразу и запоминаются на устройстве." },
      { icon: "gift", title: "Новогоднее оформление", text: "Гирлянда, снегопад, шапка Деда Мороза и снег на карточках." },
      { icon: "lightbulb", title: "Шторка «Что нового»", text: "Главные изменения показываются при первом запуске после обновления." },
      { icon: "smile", title: "Оценки обновлений", text: "Ставьте лайк или дизлайк обновлениям." }
    ]
  }
];
const FAQ = [
  {
    title: "Начало работы",
    icon: "book-open",
    items: [
      {
        q: "С чего начать?",
        short: "Добавьте первую операцию — баланс посчитается сам.",
        text: [
          "В приложении уже есть счета «Карта», «Наличка» и «Копилка», а также базовые категории. Их можно использовать сразу или настроить под себя.",
          "Нажмите «+» на главном экране, выберите доход или расход, укажите сумму, счёт и категорию. Операция сразу появится в списке и изменит баланс."
        ]
      },
      {
        q: "Как установить MyCash на телефон?",
        short: "Добавьте сайт на главный экран — он будет работать как приложение.",
        text: [
          "MyCash — это PWA. После установки он открывается без адресной строки и выглядит как обычное приложение."
        ],
        steps: [
          "Откройте MyCash в Chrome и нажмите меню «⋮» в правом верхнем углу.",
          "Выберите «Установить приложение» или «Добавить на главный экран».",
          "На iPhone откройте сайт в Safari, нажмите «Поделиться» и выберите «На экран „Домой“»."
        ]
      },
      {
        q: "Как сменить тему и валюту?",
        short: "В профиле → «Настройки».",
        text: [
          "В настройках можно выбрать светлую, тёмную, серую или свою палитру, а также валюту: рубль, доллар, евро или белорусский рубль.",
          "Там же выбирается пол — от него зависит цвет имени в профиле."
        ]
      }
    ]
  },
  {
    title: "Счета и операции",
    icon: "wallet",
    items: [
      {
        q: "Чем отличаются Карта, Наличка и Копилка?",
        short: "Это три счёта с отдельными балансами.",
        text: [
          "На главном экране карточки счетов можно листать. У каждого счёта свой баланс, а общий баланс складывается из всех трёх.",
          "Копилка входит в общий баланс. Тайник — нет: это отдельное личное хранилище."
        ]
      },
      {
        q: "Как удалить операцию?",
        short: "Через список «Все операции».",
        text: [
          "Откройте «Все операции» в профиле или нажмите на последнюю операцию на главном экране.",
          "Найдите нужную запись и нажмите корзину справа. Баланс пересчитается автоматически."
        ]
      },
      {
        q: "Что такое Тайник?",
        short: "Личный сундук, который не входит в общий баланс.",
        text: [
          "Тайник открывается кнопкой на карточке баланса. В нём можно хранить сумму и вести отдельные операции со своими категориями.",
          "Тайник виден только вам и не учитывается в общем балансе, анализе трат и экспорте."
        ]
      },
      {
        q: "Как работают долги?",
        short: "Раздел «Долги» показывает, кто кому должен.",
        text: [
          "В разделе «Долги» есть две категории: «Мне должны» и «Я должен». Добавьте имя, сумму и при желании комментарий.",
          "Когда долг возвращён, нажмите галочку — запись закроется и перейдёт в историю. Закрытые долги можно показать кнопкой внизу."
        ]
      },
      {
        q: "Как скрыть суммы на экране?",
        short: "Иконка глаза в шапке.",
        text: [
          "Нажмите иконку глаза в верхней части экрана — все суммы заменятся на «•••», чтобы скрыть финансы от посторонних.",
          "Повторное нажатие возвращает цифры. Настройка запоминается на устройстве."
        ]
      },
      {
        q: "Как копить на цель?",
        short: "Профиль → «Цели» → «Добавить цель».",
        text: [
          "Создайте цель с названием и суммой. Приложение покажет прогресс: сколько накоплено и сколько осталось до цели.",
          "Кнопка «+» на цели пополняет её на нужную сумму, галочка отмечает цель выполненной, а выполненные цели можно показать отдельно."
        ]
      }
    ]
  },
  {
    title: "Категории и анализ",
    icon: "receipt",
    items: [
      {
        q: "Как создать свою категорию?",
        short: "В профиле → «Категории» → «Добавить категорию».",
        text: [
          "У категории можно выбрать название, иконку и цвет. Категории бывают для доходов и расходов.",
          "Внутри категории можно создать подкатегорию — она будет вложена в родительскую и поможет точнее разбирать траты."
        ]
      },
      {
        q: "Как посмотреть, куда уходят деньги?",
        short: "Кнопка анализа в блоке счетов.",
        text: [
          "Нажмите кнопку с диаграммой в блоке счетов. Откроется разбор расходов по категориям.",
          "Период можно переключить на неделю, месяц, год или всё время, а также выбрать все счета или только один."
        ]
      },
      {
        q: "Что показывает тепловая карта?",
        short: "Календарь трат за последние 12 месяцев.",
        text: [
          "Нажмите иконку календаря в блоке счетов. Каждая клетка — день, а цвет показывает, сколько вы потратили: от спокойного зелёного до красного.",
          "Карта помогает заметить дни с необычно большими расходами."
        ]
      },
      {
        q: "Что такое «Финансовый пульс»?",
        short: "Оценка регулярности учёта и подушка на траты.",
        text: [
          "В профиле карточка «Финансовый пульс» показывает, насколько регулярно вы ведёте учёт: серию дней без пропусков и уровень от «Разгон» до «Автопилот».",
          "Там же считается «подушка» — на сколько месяцев текущего баланса хватит при среднем уровне расходов."
        ]
      }
    ]
  },
  {
    title: "Питомцы",
    icon: "paw-print",
    items: [
      {
        q: "Как добавить питомца?",
        short: "Профиль → «Питомцы» → «+».",
        text: [
          "Откройте раздел «Питомцы» в профиле и нажмите кнопку «+». Выберите эмодзи-аватар и цвет, укажите кличку, возраст, вес и номер чипа.",
          "Питомцев можно добавить несколько — переключайтесь между ними кнопками-аватарами сверху."
        ]
      },
      {
        q: "Что такое события и визиты к ветеринару?",
        short: "Напоминания об обработках и история здоровья.",
        text: [
          "В карточке питомца два списка. «События» — это обработки от блох и клещей, прививки и другие плановые процедуры с датой: приложение показывает, сколько дней осталось.",
          "«Визиты к ветеринару» — журнал посещений, куда можно прикрепить фото и PDF результатов."
        ]
      }
    ]
  },
  {
    title: "Недвижимость",
    icon: "house",
    items: [
      {
        q: "Как добавить квартиру или дачу?",
        short: "Главный экран → «Недвижимость» → «+ Добавить объект».",
        text: [
          "Укажите название, адрес, лицевой счёт и тип объекта — квартира, дача, съёмное жильё или другое. Объектов может быть несколько: переключайтесь между ними кнопками сверху.",
          "Для каждого объекта ведите счета за месяц: вода, электричество, отопление, квартплата, интернет и другие. Отмечайте оплату галочкой — шкала прогресса покажет, сколько счетов закрыто и на какую сумму."
        ]
      },
      {
        q: "Как работают счётчики и тарифы?",
        short: "Показание → расход → сумма по тарифу.",
        text: [
          "Добавьте счётчик в блоке «Счётчики» и укажите тариф. Затем нажмите «Внести показания»: форма покажет предыдущее показание, посчитает расход и сумму к оплате по тарифу ещё до того, как придёт официальная жировка.",
          "Когда квитанция придёт, впишите сумму из неё — она заменит расчёт по тарифу. Кнопка фонарика пригодится у тёмного щитка, а фото счётчика сохранится на случай споров с расчётным центром.",
          "Фиксированные платежи — интернет, домофон, капремонт, вывоз мусора — ведутся в отдельном блоке без кубов и киловатт."
        ]
      },
      {
        q: "Как читать график «Ресурсы и деньги»?",
        short: "Цветная линия — расход, фиолетовая — сумма.",
        text: [
          "В блоке «Аналитика» выберите счётчик кнопками сверху. Цветная линия показывает расход в кубах или киловаттах, фиолетовая — сумму за те же месяцы.",
          "Под графиком — вывод: если сумма растёт быстрее расхода, вероятно вырос тариф, а если быстрее растёт расход — проверьте показания.",
          "Ниже карточка «Год к году»: выбранный месяц сравнивается с тем же месяцем год назад. Так отопительный сезон видно без искажений летними месяцами. Эко-бейдж появляется, когда вода или электричество снижаются три месяца подряд; экономия считается по тарифам этих месяцев."
        ]
      },
      {
        q: "Где хранить лицевые счета и номера ЕРИП?",
        short: "В блоке «Реквизиты и ЕРИП» внутри объекта.",
        text: [
          "Добавьте услугу, укажите лицевой счёт, номер ЕРИП и путь в дереве ЕРИП — например, «ЕРИП → Минск → Водоканал → Лицевой счёт». Реквизиты сохранятся для каждого объекта отдельно.",
          "Кнопка «Скопировать лицевой счёт» рядом с услугой перенесёт номер в буфер обмена, чтобы не искать его в старых квитанциях. Номер ЕРИП тоже можно скопировать одним нажатием."
        ]
      },
      {
        q: "Как включить напоминания о показаниях и оплате?",
        short: "Настройки → «Коммунальные напоминания».",
        text: [
          "Включите два отдельных напоминания и выберите дни. Первое приходит с 15 по 20 число: «Пора подать показания счётчиков». Второе — с 20 по 25 число: «Оплатить коммуналку без пени».",
          "Время настраивается для каждого напоминания отдельно. Если счета уже оплачены или показания внесены, приложение не будет напоминать зря."
        ]
      },
      {
        q: "Почему счёт подсвечен жёлтым?",
        short: "Светофор аномалий заметил рост на 18% и больше.",
        text: [
          "Сумма счёта сравнивается с прошлым месяцем и с тем же месяцем год назад. Если она выросла на 18% и больше, карточка и счёт подсвечиваются жёлтым.",
          "В подсказке видно, что именно произошло: вырос расход (например, воды или электричества) или сумма изменилась при том же расходе — вероятно, повысился тариф."
        ]
      }
    ]
  },
  {
    title: "Синхронизация",
    icon: "users",
    items: [
      {
        q: "Как вести общий бюджет с другим человеком?",
        short: "Создайте код и подключитесь по нему на втором аккаунте.",
        text: [
          "В настройках нажмите «Создать код синхронизации». Затем на другом аккаунте введите этот код в поле «Введите код» и нажмите «Подключиться».",
          "Операции, категории и долги станут общими и будут обновляться в реальном времени. Код можно скопировать кнопкой рядом с ним."
        ]
      },
      {
        q: "Как отключиться от синхронизации?",
        short: "В настройках → «Отключиться от синхронизации».",
        text: [
          "Аккаунт вернётся к личным данным, а общие записи останутся у остальных участников.",
          "Чтобы снова подключиться, введите тот же код ещё раз."
        ]
      }
    ]
  },
  {
    title: "Данные и приложение",
    icon: "download",
    items: [
      {
        q: "Где хранятся данные?",
        short: "В облаке — они доступны после входа с любого устройства.",
        text: [
          "Операции, категории, долги и настройки профиля сохраняются в Firebase и привязываются к вашему аккаунту.",
          "Чтобы данные появились на новом устройстве, войдите под тем же email и паролем. Для синхронизации нужен интернет."
        ]
      },
      {
        q: "Как выгрузить операции?",
        short: "Настройки → «Экспорт операций в CSV».",
        text: [
          "Файл CSV откроется в Excel, Google Таблицах или Numbers. В него попадают все операции: дата, тип, счёт, категория, комментарий и сумма.",
          "Тайник в экспорт не входит — он хранится отдельно."
        ]
      },
      {
        q: "Что означают лайки и дизлайки в «Что нового»?",
        short: "Так можно оценить обновление.",
        text: [
          "Под каждым обновлением есть кнопки 👍 и 👎, а между ними — общий счётчик.",
          "Если лайков больше, число зелёное; если больше дизлайков — красное. Повторное нажатие убирает ваш голос."
        ]
      },
      {
        q: "Что такое личный ID?",
        short: "Постоянный идентификатор аккаунта в профиле.",
        text: [
          "ID показан в профиле. Он не меняется и одинаков на всех устройствах.",
          "Нажмите на ID, чтобы скопировать его."
        ]
      }
    ]
  }
];

const APP_VERSION = UPDATES[0].version;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

let currency = localStorage.getItem("currency") || "₽";
if (currency === "Br") { currency = "BYN"; localStorage.setItem("currency", "BYN"); }
let amountsHidden = localStorage.getItem("hideAmounts") === "1";
const HIDE_MASK = "•••";
const fmt = (n, cur = currency) => amountsHidden ? HIDE_MASK : (n.toFixed(2) + " " + cur);
const fmtCompact = (n, cur = currency) => {
  if (amountsHidden) return HIDE_MASK;
  const abs = Math.abs(n);
  const unit = abs >= 1e9 ? [1e9, "млрд"] : abs >= 1e6 ? [1e6, "млн"] : null;
  if (!unit) return fmt(n, cur);
  const v = (n / unit[0]).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
  return v + " " + unit[1] + " " + cur;
};
const fmtShort = n => {
  if (amountsHidden) return HIDE_MASK;
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " млрд " + currency;
  if (abs >= 1e6) return (n / 1e6).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " млн " + currency;
  return Math.round(n).toLocaleString("ru-RU") + " " + currency;
};

/* Разделы главного экрана: включаются и выключаются в настройках */
const HOME_SECTIONS_KEY = "homeSectionsHidden";
function loadHiddenHomeSections() {
  try {
    const saved = JSON.parse(localStorage.getItem(HOME_SECTIONS_KEY) || "[]");
    return new Set(Array.isArray(saved) ? saved.filter(k => typeof k === "string" && k) : []);
  } catch (_) { return new Set(); }
}
let hiddenHomeSections = loadHiddenHomeSections();

function homeSectionEls() {
  const app = document.getElementById("app-view");
  if (!app) return [];
  const marked = [...app.querySelectorAll("[data-home-section]")];
  const auto = [...app.querySelectorAll(".balance-card > button[class*='-strip']")]
    .filter(el => !el.dataset.homeSection);
  auto.forEach(el => {
    const cls = [...el.classList].find(c => c.endsWith("-strip"));
    if (cls) el.dataset.homeSection = cls.slice(0, -6);
  });
  return [...marked, ...auto].filter(el => el.dataset.homeSection);
}

function homeSectionTitle(el) {
  if (el.dataset.homeTitle) return el.dataset.homeTitle;
  const titleEl = el.querySelector('[class$="-strip-title"], .home-section-title');
  const text = titleEl ? titleEl.textContent.trim() : "";
  return text || el.dataset.homeSection;
}

function applyHomeSections() {
  homeSectionEls().forEach(el => {
    el.style.display = hiddenHomeSections.has(el.dataset.homeSection) ? "none" : "";
  });
}

function saveHomeSections() {
  localStorage.setItem(HOME_SECTIONS_KEY, JSON.stringify([...hiddenHomeSections]));
}

function renderHomeSectionsSettings() {
  const box = document.getElementById("home-sections-settings");
  if (!box) return;
  box.innerHTML = "";
  const sections = homeSectionEls();
  if (!sections.length) {
    box.innerHTML = '<div class="sync-hint" style="margin:0;">Разделов пока нет.</div>';
    return;
  }
  sections.forEach(el => {
    const key = el.dataset.homeSection;
    const row = document.createElement("div");
    row.className = "notif-row";
    const text = document.createElement("div");
    text.className = "notif-row-text";
    const title = document.createElement("div");
    title.className = "notif-row-title";
    title.textContent = homeSectionTitle(el);
    text.appendChild(title);
    const label = document.createElement("label");
    label.className = "switch";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !hiddenHomeSections.has(key);
    input.setAttribute("aria-label", "Показывать раздел «" + homeSectionTitle(el) + "» на главном экране");
    input.onchange = () => {
      if (input.checked) hiddenHomeSections.delete(key);
      else hiddenHomeSections.add(key);
      saveHomeSections();
      applyHomeSections();
    };
    const track = document.createElement("span");
    track.className = "track";
    label.append(input, track);
    row.append(text, label);
    box.appendChild(row);
  });
}

const THEMES = ["light", "dark", "gray", "custom"];
const CUSTOM_DEFAULTS = {
  bg: "#eef2ff", surface: "#ffffff", accent: "#4f46e5", text: "#1f2937",
  field: "#ffffff", line: "#d6dcee", muted: "#6c7380", btn: "#4f46e5",
  green: "#16a34a", red: "#dc2626"
};
const CUSTOM_FIELDS = {
  bg: "ct-bg", surface: "ct-surface", accent: "ct-accent", text: "ct-text",
  field: "ct-field", line: "ct-line", muted: "ct-muted", btn: "ct-btn",
  green: "ct-green", red: "ct-red"
};
const CUSTOM_ADVANCED = ["field", "line", "muted", "btn", "green", "red"];

function loadCustomTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem("customTheme") || "null");
    if (saved) {
      const merged = { ...CUSTOM_DEFAULTS, ...saved };
      if (Object.keys(CUSTOM_DEFAULTS).every(k => /^#[0-9a-f]{6}$/i.test(merged[k]))) return merged;
    }
  } catch (_) {}
  return { ...CUSTOM_DEFAULTS };
}

function loadCustomTouched() {
  try {
    const arr = JSON.parse(localStorage.getItem("customTouched") || "[]");
    return Array.isArray(arr) ? arr.filter(k => CUSTOM_ADVANCED.includes(k)) : [];
  } catch (_) { return []; }
}

let customTheme = loadCustomTheme();
let customTouched = new Set(loadCustomTouched());

function hexToRgb(hex) {
  let h = String(hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r, g, b) {
  const part = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + part(r) + part(g) + part(b);
}

function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t);
}

function isDarkHex(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) < 0.35;
}

function deriveCustom() {
  const dark = isDarkHex(customTheme.bg);
  return {
    field: dark ? mixHex(customTheme.surface, "#000000", 0.22) : customTheme.surface,
    line: mixHex(customTheme.bg, customTheme.text, dark ? 0.22 : 0.13),
    muted: mixHex(customTheme.text, customTheme.bg, dark ? 0.42 : 0.48),
    btn: customTheme.accent,
    green: dark ? "#4ade80" : "#16a34a",
    red: dark ? "#fb7185" : "#dc2626"
  };
}

function deriveUntouched() {
  const derived = deriveCustom();
  CUSTOM_ADVANCED.forEach(k => {
    if (!customTouched.has(k)) customTheme[k] = derived[k];
  });
}

deriveUntouched();

function saveCustomTheme() {
  localStorage.setItem("customTheme", JSON.stringify(customTheme));
  localStorage.setItem("customTouched", JSON.stringify([...customTouched]));
}

function updateCustomSwatch() {
  const sw = document.getElementById("custom-swatch");
  if (!sw) return;
  sw.style.setProperty("--s1", customTheme.bg);
  sw.style.setProperty("--s2", customTheme.accent);
  sw.style.setProperty("--s3", customTheme.surface);
}

function syncCustomInputs() {
  Object.entries(CUSTOM_FIELDS).forEach(([key, id]) => {
    const el = document.getElementById(id);
    if (el) el.value = customTheme[key];
    document.querySelectorAll('[data-hex="' + key + '"]').forEach(h => {
      h.textContent = String(customTheme[key] || "").toUpperCase();
    });
  });
}

function applyCustomTheme() {
  const { bg, surface, accent, text } = customTheme;
  const dark = isDarkHex(bg);
  const vars = {
    "--bg": bg,
    "--surface": surface,
    "--text": text,
    "--muted": customTheme.muted,
    "--line": customTheme.line,
    "--field": customTheme.field,
    "--chip": mixHex(bg, text, dark ? 0.13 : 0.08),
    "--soft": mixHex(surface, bg, dark ? 0.38 : 0.55),
    "--accent": accent,
    "--accent-soft": mixHex(surface, accent, dark ? 0.28 : 0.14),
    "--btn": customTheme.btn,
    "--brand": accent,
    "--brand-soft": mixHex(surface, accent, dark ? 0.28 : 0.14),
    "--brand-2": mixHex(accent, "#ffffff", dark ? 0.45 : 0.35),
    "--green": customTheme.green,
    "--red": customTheme.red,
    "--on-accent": isDarkHex(customTheme.btn) ? "#ffffff" : "#111827"
  };
  let style = document.getElementById("custom-theme-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "custom-theme-style";
    document.head.appendChild(style);
  }
  style.textContent = "body[data-theme=\"custom\"]{" +
    Object.entries(vars).map(([k, v]) => k + ":" + v).join(";") + "}";
  document.body.classList.toggle("custom-dark", dark);
  updateCustomSwatch();
}

function applyTheme(t) {
  if (!THEMES.includes(t)) t = "light";
  document.body.dataset.theme = t;
  localStorage.setItem("theme", t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (t === "custom") {
    applyCustomTheme();
    if (meta) meta.setAttribute("content", customTheme.bg);
    syncCustomInputs();
  } else {
    document.body.classList.remove("custom-dark");
    const colors = { dark: "#0f172a", gray: "#dfe3e8" };
    if (meta) meta.setAttribute("content", colors[t] || "#2563eb");
  }
  document.querySelectorAll("#theme-seg .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.themeVal === t));
  updateSettingsSummaries();
}

function openPalette() {
  applyTheme("custom");
  const ov = document.getElementById("palette-overlay");
  if (!ov) return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  applyCustomTheme();
  syncCustomInputs();
}

function closePalette() {
  const ov = document.getElementById("palette-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

function setCurrency(c) {
  currency = c;
  localStorage.setItem("currency", c);
  document.querySelectorAll("#currency-seg .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.cur === c));
  updateSettingsSummaries();
  if (currentUser) render();
}

let gender = localStorage.getItem("gender") || "";

function applyNameColor() {
  ["profile-name"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("name-male", gender === "male");
    el.classList.toggle("name-female", gender === "female");
  });
}

function setGender(g) {
  gender = g;
  localStorage.setItem("gender", g);
  document.querySelectorAll("#gender-seg .seg-btn").forEach(b => b.classList.toggle("sel", b.dataset.gender === g));
  applyNameColor();
  updateSettingsSummaries();
  if (!avatarId) renderAvatar();
}

function updateSettingsSummaries() {
  const themeEl = document.getElementById("set-theme-value");
  if (themeEl) {
    const t = document.querySelector("#theme-seg .seg-btn.sel");
    themeEl.textContent = t ? t.textContent.trim() : "";
  }
  const mainEl = document.getElementById("set-main-value");
  if (mainEl) {
    const g = document.querySelector("#gender-seg .seg-btn.sel");
    const parts = [];
    if (g) parts.push(g.textContent.trim());
    if (currency) parts.push(currency);
    mainEl.textContent = parts.join(" · ");
  }
}

/* Профиль: аватары (2 мужских, 2 женских) */
const AVATARS = [
  { id: "m1", gender: "male", label: "Мужской 1", c1: "#7dd3fc", c2: "#2563eb", skin: "#f3c7a0", hair: "#3b2a20", shirt: "#1e3a8a" },
  { id: "m2", gender: "male", label: "Мужской 2", c1: "#5eead4", c2: "#0f766e", skin: "#e7b48c", hair: "#1f2937", shirt: "#134e4a" },
  { id: "f1", gender: "female", label: "Женский 1", c1: "#f9a8d4", c2: "#db2777", skin: "#f6c9a8", hair: "#5b3a29", shirt: "#9d174d" },
  { id: "f2", gender: "female", label: "Женский 2", c1: "#c4b5fd", c2: "#6d28d9", skin: "#f8d3b5", hair: "#2f2235", shirt: "#4c1d95" }
];
let avatarId = "";
let chosenAvatar = "";
let avatarUid = 0;

function avatarStorageKey(uid) {
  return "avatar:" + uid;
}

function defaultAvatarId() {
  return gender === "female" ? "f1" : "m1";
}

function currentAvatarId() {
  return AVATARS.some(a => a.id === avatarId) ? avatarId : defaultAvatarId();
}

function avatarSvg(id, size) {
  const a = AVATARS.find(x => x.id === id) || AVATARS[0];
  const s = size || 52;
  const uid = "pa" + (++avatarUid);
  const backHair = {
    f1: '<path d="M24 43c-2 17 3 31 10 41h32c7-10 12-24 10-41 0-16-11-26-26-26S24 27 24 43z" fill="' + a.hair + '"/>',
    f2: '<path d="M27 45c0-16 10-26 23-26s23 10 23 26c0 8-2 14-5 19-1-8-1-13-2-17-4 3-10 5-16 5s-12-2-16-5c-1 4-1 9-2 17-3-5-5-11-5-19z" fill="' + a.hair + '"/><circle cx="50" cy="14" r="9" fill="' + a.hair + '"/>'
  }[a.id] || "";
  const frontHair = {
    m1: '<path d="M29.5 43c0-13.5 9-22.5 20.5-22.5S70.5 29.5 70.5 43c-2.5-5-6-7.5-9.5-8.5-3-.8-5.5 1-11 1s-8-1.8-11-1c-3.5 1-7 3.5-9.5 8.5z" fill="' + a.hair + '"/>',
    m2: '<path d="M30 42.5c.5-13 9-21.5 20-21.5s19.5 8.5 20 21.5c-2-4-4.5-6-7-6.5-3.5-.7-6.5.5-13 .5s-9.5-1.2-13-.5c-2.5.5-5 2.5-7 6.5z" fill="' + a.hair + '"/><path d="M32 44c0 4 .5 7 1.5 9 .8-3 .8-6 .5-9zM68 44c0 4-.5 7-1.5 9-.8-3-.8-6-.5-9z" fill="' + a.hair + '"/>',
    f1: '<path d="M29 43c1-13 9.5-22 21-22s20 9 21 22c-3-4.5-7-7-11-7.5-3-.4-5.5 1-10 1s-7-1.4-10-1c-4 .5-8 3-11 7.5z" fill="' + a.hair + '"/>',
    f2: '<path d="M29.5 43c.5-13 9-22 20.5-22s20 9 20.5 22c-2.5-5-6.5-7.5-11-8-3-.3-6 .5-9.5.5s-6.5-.8-9.5-.5c-4.5.5-8.5 3-11 8z" fill="' + a.hair + '"/>'
  }[a.id] || "";
  const extra = a.id === "m2"
    ? '<g fill="none" stroke="#1f2937" stroke-width="2" opacity=".9"><circle cx="43" cy="45.5" r="5.3"/><circle cx="57" cy="45.5" r="5.3"/><path d="M48.3 45.5h3.4"/></g>'
    : a.id === "f1"
      ? '<circle cx="36.5" cy="51" r="3.4" fill="#ef7d8a" opacity=".3"/><circle cx="63.5" cy="51" r="3.4" fill="#ef7d8a" opacity=".3"/>'
      : a.id === "f2"
        ? '<circle cx="30.5" cy="55" r="1.7" fill="#fbbf24"/><circle cx="69.5" cy="55" r="1.7" fill="#fbbf24"/>'
        : "";
  const stubble = a.id === "m2" ? '<path d="M35 50c1 8 6 13 15 13s14-5 15-13c-2 4-7 6-15 6s-13-2-15-6z" fill="' + a.hair + '" opacity=".18"/>' : "";
  return '<svg viewBox="0 0 100 100" width="' + s + '" height="' + s + '" fill="none" aria-hidden="true">' +
    '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a.c1 + '"/><stop offset="1" stop-color="' + a.c2 + '"/></linearGradient></defs>' +
    '<rect width="100" height="100" rx="50" fill="url(#' + uid + ')"/>' +
    '<circle cx="80" cy="16" r="30" fill="#fff" opacity=".12"/>' +
    backHair +
    '<path d="M14 100c0-17 15-28 36-28s36 11 36 28z" fill="' + a.shirt + '"/>' +
    '<path d="M43 59h14v13a7 7 0 0 1-14 0z" fill="' + a.skin + '"/>' +
    '<path d="M43 59h14v4c-2 2-5 3-7 3s-5-1-7-3z" fill="#000" opacity=".1"/>' +
    '<circle cx="30.5" cy="47" r="3.3" fill="' + a.skin + '"/><circle cx="69.5" cy="47" r="3.3" fill="' + a.skin + '"/>' +
    '<circle cx="50" cy="44" r="20" fill="' + a.skin + '"/>' +
    frontHair + stubble + extra +
    '<circle cx="43" cy="45.5" r="2" fill="#2a211d"/><circle cx="57" cy="45.5" r="2" fill="#2a211d"/>' +
    '<path d="M39.5 40.5c1.6-1.4 4.4-1.4 6 0M54.5 40.5c1.6-1.4 4.4-1.4 6 0" stroke="' + a.hair + '" stroke-width="1.7" stroke-linecap="round"/>' +
    '<path d="M44.5 52.5c1.8 1.7 3.7 2.5 5.5 2.5s3.7-.8 5.5-2.5" stroke="#b0563b" stroke-width="1.7" stroke-linecap="round"/>' +
    '</svg>';
}

function renderAvatar() {
  const el = document.getElementById("profile-avatar-img");
  if (el) el.innerHTML = avatarSvg(currentAvatarId(), 52);
}

function renderAvatarPicker() {
  const grid = document.getElementById("avatar-grid");
  if (!grid) return;
  grid.innerHTML = AVATARS.map(a => {
    const sel = a.id === chosenAvatar;
    return '<button class="avatar-opt' + (sel ? " sel" : "") + '" type="button" role="radio" aria-checked="' + sel + '" data-avatar="' + a.id + '" aria-label="' + a.label + '">' +
      '<span class="avatar-opt-img">' + avatarSvg(a.id, 64) + '</span>' +
      '<span class="avatar-opt-label">' + a.label + '</span>' +
      '</button>';
  }).join("");
  grid.querySelectorAll(".avatar-opt").forEach(btn => {
    btn.onclick = () => {
      chosenAvatar = btn.dataset.avatar;
      renderAvatarPicker();
    };
  });
}

function saveAvatar(id) {
  if (!AVATARS.some(a => a.id === id)) return;
  avatarId = id;
  if (currentUser) localStorage.setItem(avatarStorageKey(currentUser.uid), id);
  renderAvatar();
}

function syncAvatarFromProfile(user) {
  if (!user) return;
  const key = avatarStorageKey(user.uid);
  getDoc(doc(db, "profiles", user.uid)).then(snap => {
    if (!currentUser || currentUser.uid !== user.uid) return;
    const remote = snap.exists() ? snap.data().avatar : "";
    if (remote && AVATARS.some(a => a.id === remote)) {
      avatarId = remote;
      localStorage.setItem(key, remote);
      renderAvatar();
      return;
    }
    const local = localStorage.getItem(key);
    if (local && AVATARS.some(a => a.id === local)) {
      updateDoc(doc(db, "profiles", user.uid), { avatar: local }).catch(() => {});
    }
  }).catch(() => {});
}

function openProfileEdit() {
  const name = (currentUser && currentUser.displayName) || "";
  const input = document.getElementById("profile-name-input");
  if (input) input.value = name;
  chosenAvatar = currentAvatarId();
  renderAvatarPicker();
  document.getElementById("profile-edit-overlay").style.display = "flex";
}

function closeProfileEdit() {
  const ov = document.getElementById("profile-edit-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
}

/* Тайник — личная копилка пользователя, не входит в общий баланс */
let unsubStash = null, stashDocs = [], stashType = "income";

const getStashCol = () => collection(db, "users", currentUser.uid, "stash");

function openStash() {
  if (!currentUser) return;
  const ov = document.getElementById("stash-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  if (unsubStash) { unsubStash(); unsubStash = null; }
  unsubStash = onSnapshot(query(getStashCol(), orderBy("createdAt", "desc")), snap => {
    stashDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderStash();
  }, err => console.error("stash", err));
  renderStash();
}

function closeStash() {
  const ov = document.getElementById("stash-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  if (unsubStash) { unsubStash(); unsubStash = null; }
}

function renderStash() {
  const total = stashDocs.reduce((s, d) => s + (d.type === "income" ? Number(d.amount) || 0 : -(Number(d.amount) || 0)), 0);
  const totalEl = document.getElementById("stash-total");
  if (totalEl) totalEl.textContent = fmtCompact(total);
  const countEl = document.getElementById("stash-count");
  if (countEl) countEl.textContent = stashDocs.length ? stashDocs.length + " " + opWord(stashDocs.length) : "";

  const list = document.getElementById("stash-list");
  if (!list) return;
  list.innerHTML = stashDocs.length ? "" : "<div class='stash-empty'>Пока пусто. Добавьте первую операцию.</div>";
  stashDocs.forEach(d => {
    const row = document.createElement("div");
    row.className = "stash-op";
    const dt = new Date(d.createdAt || Date.now());
    const dateStr = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + ", " +
      dt.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    const income = d.type === "income";
    row.innerHTML = "<div class='stash-op-main'><div class='stash-op-cat'>" + esc(d.category || "Другое") + "</div>" +
      "<div class='stash-op-meta'>" + dateStr + (d.note ? " · " + esc(d.note) : "") + "</div></div>" +
      "<div class='stash-op-right'><span class='stash-op-val " + (income ? "inc" : "exp") + "'>" +
      (income ? "+" : "−") + fmt(Number(d.amount) || 0) + "</span>" +
      "<button class='cat-del stash-op-del' aria-label='Удалить'>" + svgIcon("trash-2", 14) + "</button></div>";
    row.querySelector(".stash-op-del").onclick = () => removeStashOp(d.id);
    list.appendChild(row);
  });

  const dl = document.getElementById("stash-cats");
  if (dl) {
    const cats = [...new Set(stashDocs.map(d => d.category).filter(Boolean))].slice(0, 30);
    dl.innerHTML = cats.map(c => "<option value=\"" + esc(c) + "\"></option>").join("");
  }
}

async function addStashOp() {
  if (!currentUser) return;
  const amount = parseFloat(document.getElementById("stash-amount").value);
  if (!amount || amount <= 0) return alert("Введите сумму");
  const category = document.getElementById("stash-category").value.trim().slice(0, 40) || "Другое";
  const note = document.getElementById("stash-note").value.trim().slice(0, 80);
  try {
    await addDoc(getStashCol(), { type: stashType, amount, category, note, createdAt: Date.now() });
    document.getElementById("stash-amount").value = "";
    document.getElementById("stash-category").value = "";
    document.getElementById("stash-note").value = "";
    document.getElementById("stash-amount").focus();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function removeStashOp(id) {
  if (!confirm("Удалить операцию из тайника?")) return;
  try { await deleteDoc(doc(getStashCol(), id)); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

document.getElementById("stash-btn").onclick = openStash;
document.getElementById("stash-close").onclick = closeStash;
document.getElementById("stash-overlay").onclick = (e) => {
  if (e.target.id === "stash-overlay") closeStash();
};
document.getElementById("stash-add").onclick = addStashOp;
["stash-amount", "stash-category", "stash-note"].forEach(id => {
  document.getElementById(id).addEventListener("keydown", e => {
    if (e.key === "Enter") addStashOp();
  });
});
document.querySelectorAll("#stash-type .seg-btn").forEach(btn => btn.onclick = () => {
  stashType = btn.dataset.stashType;
  document.querySelectorAll("#stash-type .seg-btn").forEach(b => b.classList.toggle("sel", b === btn));
});

/* Долги — кто кому должен */
function debtWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "долг";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "долга";
  return "долгов";
}

function renderDebts() {
  const active = debtDocs.filter(d => !d.paid);
  const closed = debtDocs.filter(d => d.paid);
  const lent = active.filter(d => d.type !== "borrowed").reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const borrowed = active.filter(d => d.type === "borrowed").reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const net = lent - borrowed;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText("debts-lent", fmtCompact(lent));
  setText("debts-borrowed", fmtCompact(borrowed));
  const netEl = document.getElementById("debts-net");
  if (netEl) {
    netEl.textContent = (net > 0 ? "+" : net < 0 ? "−" : "") + fmtCompact(Math.abs(net));
    netEl.className = net > 0 ? "inc" : net < 0 ? "exp" : "";
  }
  setText("debts-count", active.length ? active.length + " " + debtWord(active.length) : "");

  const stripSum = document.getElementById("debts-strip-sum");
  if (stripSum) {
    stripSum.textContent = active.length ? (net > 0 ? "+" : net < 0 ? "−" : "") + fmtCompact(Math.abs(net)) : "—";
    stripSum.className = "debt-strip-sum " + (net > 0 ? "inc" : net < 0 ? "exp" : "");
  }
  setText("debts-strip-sub", active.length ? active.length + " " + debtWord(active.length) : "Кто кому должен");

  const list = document.getElementById("debts-list");
  if (list) {
    list.innerHTML = active.length ? "" : "<div class='debts-empty'>Пока активных долгов нет.<br>Добавьте первый — и он появится здесь.</div>";
    active.forEach(d => list.appendChild(debtRow(d)));
  }

  const closedList = document.getElementById("debts-closed-list");
  const toggle = document.getElementById("debts-closed-toggle");
  if (closedList && toggle) {
    closedList.innerHTML = "";
    closedList.style.display = debtsShowClosed ? "flex" : "none";
    toggle.style.display = closed.length ? "flex" : "none";
    toggle.textContent = (debtsShowClosed ? "Скрыть закрытые" : "Показать закрытые") + " (" + closed.length + ")";
    if (debtsShowClosed) closed.forEach(d => closedList.appendChild(debtRow(d)));
  }
}

function debtRow(d) {
  const row = document.createElement("div");
  const borrowed = d.type === "borrowed";
  row.className = "debt-row" + (borrowed ? " borrowed" : "") + (d.paid ? " closed" : "");
  const person = d.person || "Без имени";
  const initials = person.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "?";
  const dt = new Date((d.paid ? d.paidAt : d.createdAt) || Date.now());
  const dateStr = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  const meta = dateStr + (d.note ? " · " + d.note : "") + (d.paid ? " · закрыт" : "");
  row.innerHTML = "<div class='debt-avatar'>" + esc(initials) + "</div>" +
    "<div class='debt-main'><div class='debt-person'>" + esc(person) + "</div>" +
    "<div class='debt-meta'>" + esc(meta) + "</div></div>" +
    "<div class='debt-side'><span class='debt-amount " + (borrowed ? "borrowed" : "lent") + "'>" +
    (borrowed ? "−" : "+") + fmt(Number(d.amount) || 0) + "</span>" +
    "<div class='debt-actions'>" +
    (d.paid ? "" : "<button class='debt-act paid' title='Погасить' aria-label='Погасить долг'>" + svgIcon("check", 15) + "</button>") +
    "<button class='debt-act' title='Удалить' aria-label='Удалить долг'>" + svgIcon("trash-2", 14) + "</button>" +
    "</div></div>";
  if (!d.paid) row.querySelector(".paid").onclick = () => markDebtPaid(d);
  row.querySelector(".debt-act:last-child").onclick = () => removeDebt(d);
  return row;
}

function openDebts() {
  if (!currentUser) return;
  const ov = document.getElementById("debts-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  renderDebts();
}

function closeDebts() {
  const ov = document.getElementById("debts-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

async function addDebt() {
  if (!currentUser) return;
  const person = document.getElementById("debt-person").value.trim().slice(0, 40);
  const amount = parseFloat(document.getElementById("debt-amount").value);
  const note = document.getElementById("debt-note").value.trim().slice(0, 80);
  if (!person) return alert("Введите имя человека");
  if (!amount || amount <= 0) return alert("Введите сумму");
  try {
    await addDoc(getDebtCol(), { type: debtType, person, amount, note, paid: false, paidAt: null, createdAt: Date.now() });
    document.getElementById("debt-person").value = "";
    document.getElementById("debt-amount").value = "";
    document.getElementById("debt-note").value = "";
    document.getElementById("debt-person").focus();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function markDebtPaid(d) {
  if (!confirm("Отметить долг как погашенный?")) return;
  try {
    await updateDoc(doc(getDebtCol(), d.id), { paid: true, paidAt: Date.now() });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function removeDebt(d) {
  if (!confirm("Удалить запись о долге?")) return;
  try {
    await deleteDoc(doc(getDebtCol(), d.id));
  } catch (e) { alert("Ошибка удаления: " + e.message); }
}

function subscribeDebts() {
  if (unsubDebts) { unsubDebts(); unsubDebts = null; }
  debtDocs = [];
  renderDebts();
  if (!currentUser) return;
  unsubDebts = onSnapshot(query(getDebtCol(), orderBy("createdAt", "desc")), snap => {
    debtDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderDebts();
  }, err => console.error("debts", err));
}

document.getElementById("open-debts").onclick = openDebts;
document.getElementById("debts-close").onclick = closeDebts;
document.getElementById("debts-overlay").onclick = (e) => {
  if (e.target.id === "debts-overlay") closeDebts();
};
document.getElementById("debt-add").onclick = addDebt;
const debtContactBtn = document.getElementById("debt-contact");
const contactsSupported = !!(navigator.contacts && navigator.contacts.select);
if (!contactsSupported) {
  debtContactBtn.classList.add("unsupported");
  debtContactBtn.title = "Выбор из телефонной книги доступен в Chrome на Android";
}
debtContactBtn.onclick = async () => {
  if (!contactsSupported) {
    alert("Выбор из телефонной книги доступен в Chrome на Android. Введите имя вручную.");
    return;
  }
  try {
    const contacts = await navigator.contacts.select(["name", "tel"], { multiple: false });
    if (!contacts || !contacts.length) return;
    const selected = contacts[0] || {};
    const name = (selected.name && selected.name[0]) || (selected.tel && selected.tel[0]) || "";
    if (!name) return;
    document.getElementById("debt-person").value = String(name).slice(0, 40);
    document.getElementById("debt-amount").focus();
  } catch (e) {
    if (e && (e.name === "InvalidStateError" || e.name === "AbortError")) return;
    if (e && e.name === "SecurityError") {
      alert("Браузер не разрешил доступ к телефонной книге. Введите имя вручную.");
      return;
    }
    console.error("contacts", e);
    alert("Не удалось открыть контакты. Введите имя вручную.");
  }
};
["debt-person", "debt-amount", "debt-note"].forEach(id => {
  document.getElementById(id).addEventListener("keydown", e => {
    if (e.key === "Enter") addDebt();
  });
});
document.querySelectorAll("#debt-type .seg-btn").forEach(btn => btn.onclick = () => {
  debtType = btn.dataset.debtType;
  document.querySelectorAll("#debt-type .seg-btn").forEach(b => b.classList.toggle("sel", b === btn));
});
document.getElementById("debts-closed-toggle").onclick = () => {
  debtsShowClosed = !debtsShowClosed;
  renderDebts();
};

// ===== Питомцы =====
const PET_AVATARS = ["🐶", "🐱", "🐰", "🐹", "🐦", "🐠", "🐢", "🦜", "🐴", "🦔", "🐍", "🦎"];
const PET_COLORS = ["#f59e0b", "#8b5cf6", "#ec4899", "#10b981", "#3b82f6", "#ef4444", "#14b8a6", "#f97316", "#6366f1", "#84cc16", "#06b6d4", "#d946ef"];

const getPetCol = () => collection(db, "users", currentUser.uid, "pets");
const getPetEventCol = () => collection(db, "users", currentUser.uid, "petEvents");
const getPetVisitCol = () => collection(db, "users", currentUser.uid, "petVisits");

let petDocs = [], petEventDocs = [], petVisitDocs = [], selectedPetId = null, editingPetId = null, petAdding = false;
let unsubPets = null, unsubPetEvents = null, unsubPetVisits = null;
let petDraft = { avatar: "🐶", color: "#f59e0b" };

function tintHex(hex, a) { const c = hexToRgb(hex); return `rgba(${c.r},${c.g},${c.b},${a})`; }
function petById(id) { return petDocs.find(p => p.id === id); }
function selectedPet() { return petById(selectedPetId); }
function dayCount(ts) { return Math.ceil(((Number(ts) || 0) - Date.now()) / 86400000); }
function daysWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "день"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "дня"; return "дней"; }
function monthWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "месяц"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "месяца"; return "месяцев"; }
function petWord(n) { const d = n % 10, h = n % 100; if (d === 1 && h !== 11) return "питомец"; if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "питомца"; return "питомцев"; }

function countdownText(ts) {
  const d = dayCount(ts);
  if (d < 0) return "просрочено на " + (-d) + " " + daysWord(-d);
  if (d === 0) return "сегодня";
  if (d < 30) return "осталось " + d + " " + daysWord(d);
  return "через " + Math.round(d / 30.44) + " " + monthWord(Math.round(d / 30.44));
}

function eventColor(ts) {
  const d = dayCount(ts);
  if (d < 0) return "#94a3b8";
  if (d <= 7) return "#ef4444";
  if (d <= 30) return "#f59e0b";
  if (d <= 90) return "#3b82f6";
  return "#10b981";
}

function dateInputToTs(val) {
  if (!val) return 0;
  const parts = val.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return 0;
  return new Date(parts[0], parts[1] - 1, parts[2]).getTime();
}

function renderPets() {
  renderPetSwitcher();
  renderPetCard();
  renderPetEvents();
  renderPetVisits();
  renderPetsStrip();
}

function renderPetsStrip() {
  const sub = document.getElementById("pets-strip-sub");
  if (!sub) return;
  if (!petDocs.length) { sub.textContent = "Паспорт и здоровье"; return; }
  const next = petEventDocs.filter(e => (Number(e.date) || 0) >= Date.now() - 86400000)
    .sort((a, b) => (Number(a.date) || 0) - (Number(b.date) || 0))[0];
  if (next) {
    const p = petById(next.petId);
    sub.textContent = (p ? p.avatar + " " : "") + esc(next.title) + " · " + countdownText(next.date);
  } else {
    sub.textContent = petDocs.length + " " + petWord(petDocs.length);
  }
}

function renderPetSwitcher() {
  const el = document.getElementById("pet-switcher");
  if (!el) return;
  if (!selectedPetId && petDocs.length) selectedPetId = petDocs[0].id;
  el.innerHTML = "";
  petDocs.forEach(p => {
    const b = document.createElement("button");
    b.className = "pet-avatar-btn" + (p.id === selectedPetId ? " sel" : "");
    b.style.background = tintHex(p.color || "#f59e0b", 0.16);
    b.style.setProperty("--pc", p.color || "#f59e0b");
    b.title = p.name || "";
    const s = document.createElement("span");
    s.className = "pet-avatar-emoji";
    s.textContent = p.avatar || "🐾";
    b.appendChild(s);
    b.onclick = () => { selectedPetId = p.id; renderPets(); };
    el.appendChild(b);
  });
  const add = document.createElement("button");
  add.className = "pet-avatar-btn add";
  add.title = "Добавить питомца";
  add.setAttribute("aria-label", "Добавить питомца");
  add.innerHTML = svgIcon("plus", 22);
  add.onclick = startAddPet;
  el.appendChild(add);
}

function renderPetCard() {
  const card = document.getElementById("pet-card");
  const form = document.getElementById("pet-form");
  const sections = document.getElementById("pet-sections");
  if (!card || !form || !sections) return;
  if (petAdding || editingPetId) {
    card.style.display = "none";
    sections.style.display = "none";
    form.style.display = "block";
    fillPetForm();
    return;
  }
  const p = selectedPet();
  form.style.display = "none";
  if (!p) {
    card.style.display = "none";
    sections.style.display = "none";
    return;
  }
  card.style.display = "block";
  sections.style.display = "block";
  card.innerHTML = "";
  const top = document.createElement("div");
  top.className = "pet-card-top";
  const av = document.createElement("span");
  av.className = "pet-bigavatar";
  av.style.background = tintHex(p.color || "#f59e0b", 0.18);
  av.textContent = p.avatar || "🐾";
  const name = document.createElement("div");
  name.className = "pet-card-name";
  const subM = [p.age, p.weight].filter(Boolean).join(" · ");
  name.innerHTML = "<div class='pet-name'>" + esc(p.name || "Без имени") + "</div>" +
    "<div class='pet-subname'>" + esc(subM || "—") + "</div>";
  const actions = document.createElement("div");
  actions.className = "pet-card-actions";
  const editBtn = document.createElement("button");
  editBtn.className = "pet-act";
  editBtn.title = "Изменить";
  editBtn.setAttribute("aria-label", "Изменить питомца");
  editBtn.innerHTML = svgIcon("pencil", 15);
  editBtn.onclick = () => startEditPet(p);
  const delBtn = document.createElement("button");
  delBtn.className = "pet-act";
  delBtn.title = "Удалить";
  delBtn.setAttribute("aria-label", "Удалить питомца");
  delBtn.innerHTML = svgIcon("trash-2", 15);
  delBtn.onclick = () => removePet(p);
  actions.append(editBtn, delBtn);
  top.append(av, name, actions);
  card.appendChild(top);
  const fields = document.createElement("div");
  fields.className = "pet-card-fields";
  [["Возраст", p.age], ["Вес", p.weight], ["Номер чипа", p.chip]].forEach(([lbl, val]) => {
    const f = document.createElement("div");
    f.className = "pet-field";
    f.innerHTML = "<span class='pet-field-label'>" + esc(lbl) + "</span>" +
      "<span class='pet-field-val'>" + esc(val || "—") + "</span>";
    fields.appendChild(f);
  });
  card.appendChild(fields);
}

function fillPetForm() {
  const grid = document.getElementById("pet-avatar-grid");
  if (grid) {
    grid.innerHTML = "";
    PET_AVATARS.forEach((a, i) => {
      const col = PET_COLORS[i % PET_COLORS.length];
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pet-avatar-opt" + (a === petDraft.avatar ? " sel" : "");
      b.style.setProperty("--pc", col);
      b.style.background = tintHex(col, 0.14);
      b.textContent = a;
      b.onclick = () => { petDraft.avatar = a; petDraft.color = col; fillPetForm(); };
      grid.appendChild(b);
    });
  }
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
  const editing = editingPetId ? petById(editingPetId) : null;
  set("pet-name", editing ? editing.name : "");
  set("pet-age", editing ? editing.age : "");
  set("pet-weight", editing ? editing.weight : "");
  set("pet-chip", editing ? editing.chip : "");
}

function startAddPet() {
  editingPetId = null;
  petAdding = true;
  petDraft = { avatar: "🐶", color: "#f59e0b" };
  renderPets();
  const el = document.getElementById("pet-name");
  if (el) el.focus();
}

function startEditPet(p) {
  editingPetId = p.id;
  petAdding = false;
  petDraft = { avatar: p.avatar || "🐶", color: p.color || "#f59e0b" };
  renderPets();
}

function cancelPetForm() {
  editingPetId = null;
  petAdding = false;
  renderPets();
}

async function savePet() {
  const name = document.getElementById("pet-name").value.trim().slice(0, 40);
  if (!name) return alert("Введите кличку питомца");
  const age = document.getElementById("pet-age").value.trim().slice(0, 30);
  const weight = document.getElementById("pet-weight").value.trim().slice(0, 30);
  const chip = document.getElementById("pet-chip").value.trim().slice(0, 30);
  const data = { name, avatar: petDraft.avatar, color: petDraft.color, age, weight, chip };
  try {
    if (editingPetId) await updateDoc(doc(getPetCol(), editingPetId), data);
    else await addDoc(getPetCol(), { ...data, createdAt: Date.now() });
    editingPetId = null;
    petAdding = false;
    renderPets();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function removePet(p) {
  if (!confirm("Удалить питомца «" + (p.name || "Без имени") + "» вместе с событиями и визитами?")) return;
  try {
    await deleteDoc(doc(getPetCol(), p.id));
    petEventDocs.filter(e => e.petId === p.id).forEach(e => deleteDoc(doc(getPetEventCol(), e.id)).catch(() => {}));
    petVisitDocs.filter(v => v.petId === p.id).forEach(v => deleteDoc(doc(getPetVisitCol(), v.id)).catch(() => {}));
    if (selectedPetId === p.id) selectedPetId = null;
    renderPets();
  } catch (e) { alert("Ошибка удаления: " + e.message); }
}

function renderPetEvents() {
  const el = document.getElementById("pet-events");
  if (!el) return;
  const p = selectedPet();
  el.innerHTML = "";
  if (!p) return;
  const events = petEventDocs.filter(e => e.petId === p.id).sort((a, b) => (Number(a.date) || 0) - (Number(b.date) || 0));
  if (!events.length) { el.innerHTML = "<div class='pets-empty'>Событий пока нет.<br>Добавьте обработку или прививку.</div>"; return; }
  events.forEach(e => {
    const row = document.createElement("div");
    row.className = "pets-event";
    row.style.setProperty("--c", eventColor(e.date));
    row.innerHTML = "<span class='pets-event-dot'></span>" +
      "<div class='pets-event-main'><div class='pets-event-title'>" + esc(e.title || "Событие") + "</div>" +
      "<div class='pets-event-count'>" + countdownText(e.date) + "</div></div>" +
      "<button class='del' title='Удалить' aria-label='Удалить событие'>" + svgIcon("trash-2", 14) + "</button>";
    row.querySelector(".del").onclick = () => removePetEvent(e);
    el.appendChild(row);
  });
}

function renderPetVisits() {
  const el = document.getElementById("pet-visits");
  if (!el) return;
  const p = selectedPet();
  el.innerHTML = "";
  if (!p) return;
  const visits = petVisitDocs.filter(v => v.petId === p.id).sort((a, b) => (Number(b.date) || 0) - (Number(a.date) || 0));
  if (!visits.length) { el.innerHTML = "<div class='pets-empty'>Визитов пока нет.<br>Сюда можно прикрепить фото и PDF результатов.</div>"; return; }
  visits.forEach(v => {
    const row = document.createElement("div");
    row.className = "pet-visit";
    const dt = new Date((Number(v.date) || 0));
    const dateStr = isNaN(dt.getTime()) ? "" : dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
    const head = document.createElement("div");
    head.className = "pet-visit-head";
    head.innerHTML = "<span class='pet-visit-date'>" + dateStr + "</span>" +
      "<button class='del' title='Удалить' aria-label='Удалить визит'>" + svgIcon("trash-2", 14) + "</button>";
    head.querySelector(".del").onclick = () => removePetVisit(v);
    row.appendChild(head);
    if (v.reason) {
      const r = document.createElement("div");
      r.className = "pet-visit-reason";
      r.textContent = v.reason;
      row.appendChild(r);
    }
    if (v.treatment) {
      const t = document.createElement("div");
      t.className = "pet-visit-treat";
      t.textContent = v.treatment;
      row.appendChild(t);
    }
    el.appendChild(row);
  });
}

function togglePetEventForm(show) {
  const formEl = document.getElementById("pet-event-form");
  const showBtn = document.getElementById("pet-event-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
}

function togglePetVisitForm(show) {
  const formEl = document.getElementById("pet-visit-form");
  const showBtn = document.getElementById("pet-visit-show");
  if (!formEl || !showBtn) return;
  formEl.style.display = show ? "block" : "none";
  showBtn.style.display = show ? "none" : "flex";
}

async function addPetEvent() {
  const p = selectedPet();
  if (!p) return alert("Сначала добавьте питомца");
  const title = document.getElementById("pet-event-title").value.trim().slice(0, 60);
  const date = dateInputToTs(document.getElementById("pet-event-date").value);
  if (!title) return alert("Введите название события");
  if (!date) return alert("Выберите дату");
  try {
    await addDoc(getPetEventCol(), { petId: p.id, title, date, createdAt: Date.now() });
    document.getElementById("pet-event-title").value = "";
    document.getElementById("pet-event-date").value = "";
    togglePetEventForm(false);
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function removePetEvent(e) {
  if (!confirm("Удалить событие «" + (e.title || "") + "»?")) return;
  try { await deleteDoc(doc(getPetEventCol(), e.id)); } catch (err) { alert("Ошибка: " + err.message); }
}

async function addPetVisit() {
  const p = selectedPet();
  if (!p) return alert("Сначала добавьте питомца");
  const date = dateInputToTs(document.getElementById("pet-visit-date").value);
  if (!date) return alert("Выберите дату визита");
  const reason = document.getElementById("pet-visit-reason").value.trim().slice(0, 120);
  const treatment = document.getElementById("pet-visit-treatment").value.trim().slice(0, 400);
  try {
    await addDoc(getPetVisitCol(), { petId: p.id, date, reason, treatment, createdAt: Date.now() });
    document.getElementById("pet-visit-date").value = "";
    document.getElementById("pet-visit-reason").value = "";
    document.getElementById("pet-visit-treatment").value = "";
    togglePetVisitForm(false);
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function removePetVisit(v) {
  if (!confirm("Удалить запись о визите?")) return;
  try { await deleteDoc(doc(getPetVisitCol(), v.id)); } catch (e) { alert("Ошибка: " + e.message); }
}

function openPets() {
  if (!currentUser) return;
  const ov = document.getElementById("pets-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  editingPetId = null;
  petAdding = false;
  togglePetEventForm(false);
  togglePetVisitForm(false);
  if (!selectedPetId && petDocs.length) selectedPetId = petDocs[0].id;
  renderPets();
  const sheet = ov.querySelector(".pets-sheet");
  if (sheet) sheet.scrollTop = 0;
}

function closePets() {
  const ov = document.getElementById("pets-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  editingPetId = null;
  petAdding = false;
}

function subscribePets() {
  if (unsubPets) { unsubPets(); unsubPets = null; }
  if (unsubPetEvents) { unsubPetEvents(); unsubPetEvents = null; }
  if (unsubPetVisits) { unsubPetVisits(); unsubPetVisits = null; }
  petDocs = []; petEventDocs = []; petVisitDocs = [];
  renderPets();
  if (!currentUser) return;
  unsubPets = onSnapshot(query(getPetCol(), orderBy("createdAt", "asc")), snap => {
    petDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (selectedPetId && !petById(selectedPetId)) selectedPetId = petDocs.length ? petDocs[0].id : null;
    renderPets();
  }, err => console.error("pets", err));
  unsubPetEvents = onSnapshot(query(getPetEventCol(), orderBy("date", "asc")), snap => {
    petEventDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPets();
  }, err => console.error("petEvents", err));
  unsubPetVisits = onSnapshot(query(getPetVisitCol(), orderBy("createdAt", "desc")), snap => {
    petVisitDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPets();
  }, err => console.error("petVisits", err));
}

document.getElementById("open-pets").onclick = openPets;
document.getElementById("pets-close").onclick = closePets;
document.getElementById("pets-overlay").onclick = (e) => {
  if (e.target.id === "pets-overlay") closePets();
};
document.getElementById("pet-save").onclick = savePet;
document.getElementById("pet-cancel").onclick = cancelPetForm;
document.getElementById("pet-name").addEventListener("keydown", e => { if (e.key === "Enter") savePet(); });
document.getElementById("pet-event-add").onclick = addPetEvent;
document.getElementById("pet-event-cancel").onclick = () => togglePetEventForm(false);
document.getElementById("pet-event-show").onclick = () => togglePetEventForm(true);
document.getElementById("pet-visit-add").onclick = addPetVisit;
document.getElementById("pet-visit-cancel").onclick = () => togglePetVisitForm(false);
document.getElementById("pet-visit-show").onclick = () => togglePetVisitForm(true);

/* ===== Цели ===== */
function goalWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "цель";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "цели";
  return "целей";
}

function goalPct(g) {
  const target = Number(g.target) || 0;
  const saved = Math.max(0, Number(g.saved) || 0);
  return target > 0 ? Math.min(100, Math.round(saved / target * 100)) : 0;
}

function renderGoalSpotlight() {
  const line = document.getElementById("goal-line");
  if (!line) return;
  const completed = goalDocs.filter(g => g.completed).sort((a, b) => (Number(b.completedAt) || 0) - (Number(a.completedAt) || 0))[0];
  const active = goalDocs.filter(g => !g.completed).sort((a, b) => goalPct(b) - goalPct(a))[0];
  const label = document.getElementById("goal-line-label");
  const name = document.getElementById("goal-line-name");
  const ico = document.getElementById("goal-line-ico");

  if (completed) {
    if (label) label.textContent = "Главная закрытая цель";
    if (name) name.textContent = completed.name || "Цель";
    if (ico) ico.innerHTML = svgIcon("check", 16);
    line.style.display = "flex";
  } else if (active) {
    if (label) label.textContent = "Цель в работе";
    if (name) name.textContent = (active.name || "Цель") + " · " + goalPct(active) + "%";
    if (ico) ico.innerHTML = svgIcon("target", 16);
    line.style.display = "flex";
  } else {
    line.style.display = "none";
  }
}

function renderGoals() {
  const active = goalDocs.filter(g => !g.completed);
  const closed = goalDocs.filter(g => g.completed);
  const totalSaved = active.reduce((s, g) => s + (Number(g.saved) || 0), 0);

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  const stripSub = document.getElementById("goals-strip-sub");
  if (stripSub) {
    if (!goalDocs.length) stripSub.textContent = "Цели и накопления";
    else if (active.length) {
      const top = active.slice().sort((a, b) => goalPct(b) - goalPct(a))[0];
      stripSub.textContent = active.length + " " + goalWord(active.length) + (top ? " · " + (top.name || "Цель") + " " + goalPct(top) + "%" : "");
    } else {
      stripSub.textContent = "Все цели выполнены 🎉";
    }
  }

  renderGoalSpotlight();

  const list = document.getElementById("goals-list");
  if (!list) return;
  setText("goals-saved", fmtShort(totalSaved));
  setText("goals-active", String(active.length));
  setText("goals-count", goalDocs.length ? goalDocs.length + " " + goalWord(goalDocs.length) : "");

  list.innerHTML = "";
  if (!goalDocs.length) {
    list.innerHTML = "<div class='goals-empty'>Целей пока нет.<br>Добавьте первую — например, «Подушка на 3 месяца».</div>";
  } else if (!active.length) {
    list.innerHTML = "<div class='goals-empty'>Активных целей нет.<br>Все цели выполнены — отличная работа!</div>";
  } else {
    active.forEach(g => list.appendChild(goalRow(g)));
  }

  const closedList = document.getElementById("goals-closed-list");
  const toggle = document.getElementById("goals-closed-toggle");
  if (closedList && toggle) {
    closedList.innerHTML = "";
    closedList.style.display = goalsShowClosed ? "flex" : "none";
    toggle.style.display = closed.length ? "flex" : "none";
    toggle.textContent = (goalsShowClosed ? "Скрыть выполненные" : "Показать выполненные") + " (" + closed.length + ")";
    if (goalsShowClosed) closed.forEach(g => closedList.appendChild(goalRow(g)));
  }
}

function goalRow(g) {
  const completed = !!g.completed;
  const target = Number(g.target) || 0;
  const saved = Math.max(0, Number(g.saved) || 0);
  const pct = goalPct(g);
  const row = document.createElement("div");
  row.className = "goal-row" + (completed ? " closed" : "");
  row.innerHTML = "<div class='goal-top'><div class='goal-name'>" + esc(g.name || "Цель") + "</div>" +
    "<span class='goal-pct'>" + (completed ? "✓ " : "") + pct + "%</span></div>" +
    "<div class='goal-bar'><div class='goal-bar-fill' style='--w:" + pct + "%'></div></div>" +
    "<div class='goal-meta'><span class='goal-saved'>" + (completed ? "выполнено · " : "накоплено ") + fmtShort(saved) + " из " + fmtShort(target) + "</span>" +
    "<span class='goal-actions'>" +
    (completed ? "" :
      "<button class='goal-act add' title='Пополнить' aria-label='Пополнить цель'>" + svgIcon("plus", 16) + "</button>" +
      "<button class='goal-act done' title='Отметить выполненной' aria-label='Отметить выполненной'>" + svgIcon("check", 16) + "</button>") +
    "<button class='goal-act' title='Удалить' aria-label='Удалить цель'>" + svgIcon("trash-2", 15) + "</button>" +
    "</span></div>";

  if (completed) {
    row.querySelector(".goal-act").onclick = () => removeGoal(g);
  } else {
    row.querySelector(".goal-act.add").onclick = () => toggleGoalTopup(g);
    row.querySelector(".goal-act.done").onclick = () => completeGoal(g);
    row.querySelector(".goal-act:last-child").onclick = () => removeGoal(g);
    if (goalTopupId === g.id) {
      const wrap = document.createElement("div");
      wrap.className = "goal-topup";
      const inp = document.createElement("input");
      inp.type = "number";
      inp.inputMode = "decimal";
      inp.step = "0.01";
      inp.placeholder = "Сумма пополнения";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "main-btn";
      btn.textContent = "Добавить";
      const apply = () => topUpGoal(g, inp.value);
      btn.onclick = apply;
      inp.addEventListener("keydown", e => { if (e.key === "Enter") apply(); });
      wrap.appendChild(inp);
      wrap.appendChild(btn);
      row.appendChild(wrap);
      setTimeout(() => inp.focus(), 0);
    }
  }
  return row;
}

function toggleGoalTopup(g) {
  goalTopupId = goalTopupId === g.id ? null : g.id;
  renderGoals();
}

async function topUpGoal(g, raw) {
  const amount = parseFloat(raw);
  if (!amount || amount <= 0) return alert("Введите сумму");
  try {
    await updateDoc(doc(getGoalCol(), g.id), { saved: (Number(g.saved) || 0) + amount });
    goalTopupId = null;
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function completeGoal(g) {
  if (!confirm("Отметить цель «" + (g.name || "") + "» выполненной?")) return;
  try {
    await updateDoc(doc(getGoalCol(), g.id), { completed: true, completedAt: Date.now() });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function removeGoal(g) {
  if (!confirm("Удалить цель «" + (g.name || "") + "»?")) return;
  try { await deleteDoc(doc(getGoalCol(), g.id)); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

async function addGoal() {
  if (!currentUser) return;
  const name = document.getElementById("goal-name").value.trim().slice(0, 60);
  const target = parseFloat(document.getElementById("goal-target").value);
  if (!name) return alert("Введите название цели");
  if (!target || target <= 0) return alert("Введите целевую сумму");
  try {
    await addDoc(getGoalCol(), { name, target, saved: 0, completed: false, completedAt: null, createdAt: Date.now() });
    document.getElementById("goal-name").value = "";
    document.getElementById("goal-target").value = "";
    document.getElementById("goal-name").focus();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

function openGoals() {
  if (!currentUser) return;
  const ov = document.getElementById("goals-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  goalTopupId = null;
  renderGoals();
  const sheet = ov.querySelector(".goals-sheet");
  if (sheet) sheet.scrollTop = 0;
}

function closeGoals() {
  const ov = document.getElementById("goals-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  goalTopupId = null;
}

function subscribeGoals() {
  if (unsubGoals) { unsubGoals(); unsubGoals = null; }
  goalDocs = [];
  renderGoals();
  if (!currentUser) return;
  unsubGoals = onSnapshot(query(getGoalCol(), orderBy("createdAt", "asc")), snap => {
    goalDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderGoals();
  }, err => console.error("goals", err));
}

document.getElementById("open-goals").onclick = openGoals;
document.getElementById("goal-line").onclick = openGoals;
document.getElementById("goals-close").onclick = closeGoals;
document.getElementById("goals-overlay").onclick = (e) => {
  if (e.target.id === "goals-overlay") closeGoals();
};
document.getElementById("goal-add").onclick = addGoal;
["goal-name", "goal-target"].forEach(id => {
  document.getElementById(id).addEventListener("keydown", e => {
    if (e.key === "Enter") addGoal();
  });
});
document.getElementById("goals-closed-toggle").onclick = () => {
  goalsShowClosed = !goalsShowClosed;
  renderGoals();
};

/* ===== Недвижимость ===== */
const PROPERTY_KINDS = {
  apartment: { label: "Квартира", icon: "house" },
  dacha: { label: "Дача", icon: "house" },
  rent: { label: "Съёмное жильё", icon: "key" },
  other: { label: "Другое", icon: "house" }
};
const PROPERTY_MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const PROPERTY_MONTHS_FULL = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const METER_CATS = [
  { id: "water", label: "Вода", icon: "droplet", unit: "м³", color: "#3b82f6" },
  { id: "electricity", label: "Электричество", icon: "zap", unit: "кВт·ч", color: "#f59e0b" },
  { id: "gas", label: "Газ", icon: "flame", unit: "м³", color: "#f97316" },
  { id: "heating", label: "Отопление", icon: "flame", unit: "Гкал", color: "#ef4444" }
];
const FIXED_CATS = [
  { id: "internet", label: "Интернет", icon: "wifi", unit: "", color: "#0ea5e9" },
  { id: "maintenance", label: "Квартплата", icon: "house", unit: "", color: "#8b5cf6" },
  { id: "capital", label: "Капремонт", icon: "wrench", unit: "", color: "#64748b" },
  { id: "garbage", label: "Вывоз мусора", icon: "trash-2", unit: "", color: "#16a34a" },
  { id: "domofon", label: "Домофон", icon: "key", unit: "", color: "#f59e0b" },
  { id: "other", label: "Другое", icon: "receipt", unit: "", color: "#64748b" }
];
const UTILITY_CATS = [...METER_CATS, ...FIXED_CATS];
const PROPERTY_ANOMALY_THRESHOLD = 0.18;

let propertyDocs = [], propertyBillDocs = [], propertyMeterDocs = [], propertyRequisiteDocs = [], selectedPropertyId = null;
let unsubProperties = null, unsubPropertyBills = null, unsubPropertyMeters = null, unsubPropertyRequisites = null;
let propertyMonth = propMonthKey(new Date());
let propertyAdding = false, editingPropertyId = null;
let propertyBillFormOpen = false, editingBillId = null;
let propertyRequisiteFormOpen = false, editingRequisiteId = null;
let meterConfigOpen = false, editingMeterId = null;
let meterFormOpen = false, meterFormMeterId = null, editingMeterBillId = null;
let meterStream = null, meterTorchOn = false, meterPhotoData = "";
let propertyBillFormScope = "fixed";
let propertyChartMeterId = null;

function propMonthKey(d) {
  const dt = d || new Date();
  return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
}

function propShiftMonth(key, delta) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  const d = new Date(parts[0], (parts[1] || 1) - 1 + delta, 1);
  return propMonthKey(d);
}

function propMonthLabel(key) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  return PROPERTY_MONTHS_FULL[(parts[1] || 1) - 1] + " " + parts[0];
}

function propMonthShort(key) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  return PROPERTY_MONTHS[(parts[1] || 1) - 1];
}

function propShortDate(ts) {
  if (!ts) return "";
  try { return new Date(ts).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }); } catch (e) { return ""; }
}

function propNum(n) {
  return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("ru-RU");
}

function propMoney(n) {
  if (amountsHidden) return HIDE_MASK;
  return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + " " + currency;
}

function propMeterName(meter) {
  const cat = propCategory(meter && meter.category);
  const custom = meter && String(meter.name || "").trim();
  return custom || cat.label;
}

function propMeterUnit(meter) {
  return (meter && meter.unit) || propCategory(meter && meter.category).unit || "ед.";
}

function propTariffText(meter) {
  const tariff = Number(meter && meter.tariff) || 0;
  const unit = propMeterUnit(meter);
  if (!(tariff > 0)) return "тариф не указан";
  return "тариф " + (amountsHidden ? HIDE_MASK : propNum(tariff) + " " + currency) + "/" + unit;
}

function propCategory(id) {
  return UTILITY_CATS.find(c => c.id === id) || UTILITY_CATS[UTILITY_CATS.length - 1];
}

function propProperty(id) {
  return propertyDocs.find(p => p.id === id);
}

function propBillKind(bill) {
  if (bill && (bill.kind === "meter" || bill.kind === "fixed")) return bill.kind;
  return bill && METER_CATS.some(c => c.id === bill.category) ? "meter" : "fixed";
}

function propMeters(propertyId) {
  return propertyMeterDocs.filter(m => m.propertyId === propertyId);
}

function propMeter(id) {
  return propertyMeterDocs.find(m => m.id === id);
}

function propRequisites(propertyId) {
  return propertyRequisiteDocs.filter(r => r.propertyId === propertyId);
}

function propRequisite(id) {
  return propertyRequisiteDocs.find(r => r.id === id);
}

function propMeterBill(meter, month) {
  if (!meter) return null;
  return propertyBillDocs.find(b => b.meterId === meter.id && b.month === month) || null;
}

function propMeterBaseline(meter, month, excludeBillId) {
  if (!meter) return { reading: 0, month: null, bill: null };
  const target = String(month);
  const exclude = excludeBillId || null;
  const owned = propertyBillDocs.filter(b =>
    b.meterId === meter.id && b.month < target && b.id !== exclude &&
    isFinite(Number(b.reading)) && Number(b.reading) >= 0
  );
  let list = owned;
  if (!list.length) {
    list = propertyBillDocs.filter(b =>
      !b.meterId && b.propertyId === meter.propertyId && b.category === meter.category &&
      b.month < target && b.id !== exclude &&
      isFinite(Number(b.reading)) && Number(b.reading) >= 0
    );
  }
  let best = null;
  list.forEach(b => {
    if (!best || b.month > best.month || (b.month === best.month && (Number(b.createdAt) || 0) > (Number(best.createdAt) || 0))) best = b;
  });
  if (best) return { reading: Number(best.reading) || 0, month: best.month, bill: best };
  return { reading: Number(meter.startReading) || 0, month: null, bill: null };
}

function propMonthShortYear(key) {
  const parts = String(key || propMonthKey(new Date())).split("-").map(Number);
  return PROPERTY_MONTHS[(parts[1] || 1) - 1] + " " + (parts[0] || "");
}

function propMeterMonthBill(meter, month) {
  if (!meter) return null;
  const own = propertyBillDocs.find(b => b.meterId === meter.id && b.month === month);
  if (own) return own;
  const siblings = propertyMeterDocs.filter(m => m.propertyId === meter.propertyId && m.category === meter.category);
  if (siblings.length > 1) {
    const withoutOwn = siblings.filter(m => !propertyBillDocs.some(b => b.meterId === m.id && b.month === month));
    if (withoutOwn.length !== 1 || withoutOwn[0].id !== meter.id) return null;
  }
  return propertyBillDocs.find(b =>
    !b.meterId && b.propertyId === meter.propertyId && b.category === meter.category && b.month === month
  ) || null;
}

function propMeterSeries(meter, endMonth, count) {
  const total = Math.max(2, Number(count) || 6);
  const out = [];
  for (let i = total - 1; i >= 0; i--) {
    const month = propShiftMonth(endMonth, -i);
    const bill = propMeterMonthBill(meter, month);
    let usage = null;
    if (bill && bill.usage != null && isFinite(Number(bill.usage))) usage = Number(bill.usage);
    const amount = bill ? (Number(bill.amount) || 0) : null;
    const tariff = bill && Number(bill.tariff) > 0 ? Number(bill.tariff) : (Number(meter.tariff) || 0);
    out.push({ month, bill, usage, amount, tariff });
  }
  return out;
}

function propEcoStatus(meter, month) {
  if (!meter || (meter.category !== "water" && meter.category !== "electricity")) return null;
  const months = [propShiftMonth(month, -2), propShiftMonth(month, -1), month];
  const series = months.map(m => {
    const bill = propMeterMonthBill(meter, m);
    if (!bill || bill.usage == null) return null;
    const usage = Number(bill.usage);
    if (!isFinite(usage)) return null;
    const tariff = Number(bill.tariff) > 0 ? Number(bill.tariff) : (Number(meter.tariff) || 0);
    return { month: m, bill, usage, tariff };
  });
  if (series.some(x => !x)) return null;
  const a = series[0], b = series[1], c = series[2];
  if (!(a.usage > 0 && b.usage < a.usage && c.usage < b.usage)) return null;
  const pct = Math.max(1, Math.round((1 - c.usage / a.usage) * 100));
  const known = b.tariff > 0 && c.tariff > 0;
  const saved = known ? (a.usage - b.usage) * b.tariff + (a.usage - c.usage) * c.tariff : 0;
  return {
    pct, saved, known, months,
    unit: propMeterUnit(meter),
    from: a.usage,
    to: c.usage
  };
}

function propPropertyWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "объект";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "объекта";
  return "объектов";
}

function propBillWord(n) {
  const d = n % 10, h = n % 100;
  return d === 1 && h !== 11 ? "счёта" : "счетов";
}

function propBills(propertyId, month) {
  return propertyBillDocs.filter(b => b.propertyId === propertyId && b.month === month);
}

function propBillAnomaly(bill) {
  const amount = Number(bill.amount) || 0;
  if (amount <= 0) return null;
  const cat = propCategory(bill.category);
  const prevKey = propShiftMonth(bill.month, -1);
  const yearKey = propShiftMonth(bill.month, -12);
  let best = null;
  propertyBillDocs.forEach(base => {
    if (base.id === bill.id || base.propertyId !== bill.propertyId || base.category !== bill.category) return;
    if (bill.meterId && base.meterId !== bill.meterId) return;
    if (base.month !== prevKey && base.month !== yearKey) return;
    const baseAmount = Number(base.amount) || 0;
    if (baseAmount <= 0) return;
    const growth = amount / baseAmount - 1;
    if (growth < PROPERTY_ANOMALY_THRESHOLD) return;
    if (best && growth <= best.growth) return;
    const curUse = Number(bill.usage) || 0;
    const baseUse = Number(base.usage) || 0;
    const unit = bill.unit || base.unit || cat.unit || "";
    let why;
    if (unit && curUse > 0 && baseUse > 0) {
      const usageGrowth = curUse / baseUse - 1;
      const usageText = propNum(baseUse) + " → " + propNum(curUse) + " " + unit;
      if (usageGrowth <= 0.03) {
        why = "расход не вырос (" + usageText + ") — вероятно, вырос тариф.";
      } else if (growth - usageGrowth >= 0.08) {
        why = "выросли и расход (" + usageText + "), и тариф.";
      } else {
        why = "вырос расход: " + usageText + ". Проверьте показания.";
      }
    } else {
      why = propBillKind(bill) === "meter"
        ? "проверьте тариф и показания счётчика."
        : "проверьте тариф или условия оплаты.";
    }
    best = {
      growth,
      pct: Math.round(growth * 100),
      baseLabel: base.month === prevKey ? "к прошлому месяцу" : "к тому же месяцу год назад",
      why
    };
  });
  return best;
}

function propMonthStats(propertyId, month) {
  const bills = propBills(propertyId, month);
  let total = 0, paidTotal = 0;
  let paidCount = 0;
  const anomalies = [];
  bills.forEach(b => {
    const amount = Number(b.amount) || 0;
    total += amount;
    if (b.paid) { paidCount++; paidTotal += amount; }
    const anomaly = propBillAnomaly(b);
    if (anomaly) anomalies.push({ bill: b, ...anomaly });
  });
  return {
    bills, total, paidTotal, paidCount, anomalies,
    count: bills.length,
    pct: bills.length ? Math.round(paidCount / bills.length * 100) : 0
  };
}

function renderPropertyStrip() {
  const sub = document.getElementById("property-strip-sub");
  const strip = document.getElementById("open-property");
  if (!sub || !strip) return;
  strip.classList.remove("warn");
  if (!propertyDocs.length) {
    sub.textContent = "Счётчики, тарифы и платежи";
    return;
  }
  const nowKey = propMonthKey(new Date());
  const withAnomalies = [];
  let paid = 0, count = 0;
  propertyDocs.forEach(p => {
    const stats = propMonthStats(p.id, nowKey);
    if (stats.anomalies.length) withAnomalies.push(p);
    paid += stats.paidCount;
    count += stats.count;
  });
  if (withAnomalies.length) {
    strip.classList.add("warn");
    sub.textContent = withAnomalies.length === 1
      ? (withAnomalies[0].name || "Объект") + " · есть отклонения в счетах"
      : withAnomalies.length + " " + propPropertyWord(withAnomalies.length) + " с отклонениями";
  } else if (count) {
    const p = propProperty(selectedPropertyId) || propertyDocs[0];
    sub.textContent = propertyDocs.length > 1
      ? "оплачено " + paid + " из " + count + " " + propBillWord(count)
      : (p.name || "Объект") + " · оплачено " + paid + " из " + count;
  } else {
    sub.textContent = propertyDocs.length + " " + propPropertyWord(propertyDocs.length);
  }
}

function renderPropertySwitcher() {
  const el = document.getElementById("property-switcher");
  if (!el) return;
  if (!propertyDocs.length) {
    el.innerHTML = "";
    el.style.display = "none";
    return;
  }
  el.style.display = "flex";
  const nowKey = propMonthKey(new Date());
  el.innerHTML = propertyDocs.map(p => {
    const stats = propMonthStats(p.id, nowKey);
    const dot = stats.anomalies.length ? " warn" : stats.count ? "" : " empty";
    const frac = stats.count ? '<span class="prop-chip-frac">' + stats.paidCount + "/" + stats.count + '</span>' : "";
    const title = (p.name || "Объект") + " · " + propMonthLabel(nowKey) + (stats.count ? ": оплачено " + stats.paidCount + " из " + stats.count : ": счетов нет");
    return '<button class="prop-chip' + (p.id === selectedPropertyId ? " sel" : "") + '" type="button" data-prop-id="' + p.id + '" title="' + esc(title) + '">' +
      svgIcon(PROPERTY_KINDS[p.kind] ? PROPERTY_KINDS[p.kind].icon : "house", 14) +
      '<span>' + esc(p.name || "Объект") + '</span>' + frac +
      '<i class="prop-chip-dot' + dot + '" aria-hidden="true"></i></button>';
  }).join("") +
    '<button class="prop-chip add" type="button" data-prop-add aria-label="Добавить объект">' + svgIcon("plus", 14) + '</button>';
  el.querySelectorAll("[data-prop-id]").forEach(btn => {
    btn.onclick = () => {
      selectedPropertyId = btn.dataset.propId;
      propertyAdding = false;
      editingPropertyId = null;
      propertyBillFormOpen = false;
      editingBillId = null;
      propertyRequisiteFormOpen = false;
      editingRequisiteId = null;
      propertyChartMeterId = null;
      renderProperties();
    };
  });
  const add = el.querySelector("[data-prop-add]");
  if (add) add.onclick = startAddProperty;
}

function renderProperties() {
  renderPropertyStrip();
  renderPropertySwitcher();
  const form = document.getElementById("property-form");
  if (form) form.style.display = (propertyAdding || editingPropertyId) ? "block" : "none";
  renderPropertyDashboard();
}

function propBillRow(bill, anomaly, opts) {
  const allowEdit = !opts || opts.allowEdit !== false;
  const cat = propCategory(bill.category);
  const unit = bill.unit || cat.unit || "";
  const status = bill.paid
    ? '<span class="prop-bill-status paid"><i></i>Оплачен' + (bill.paidAt ? " · " + propShortDate(bill.paidAt) : "") + '</span>'
    : '<span class="prop-bill-status due"><i></i>Не оплачен</span>';
  const reading = Number(bill.reading) > 0
    ? '<span>· показание ' + propNum(bill.reading) + (unit ? " " + esc(unit) : "") + '</span>'
    : "";
  const usage = Number(bill.usage) > 0
    ? '<span>· расход ' + propNum(bill.usage) + (unit ? " " + esc(unit) : "") + '</span>'
    : "";
  const photo = bill.photo
    ? '<button class="prop-act photo" type="button" data-bill-photo title="Фото счётчика" aria-label="Фото счётчика"><img src="' + esc(bill.photo) + '" alt=""></button>'
    : "";
  return '<div class="prop-bill' + (bill.paid ? " paid" : "") + (anomaly ? " warn" : "") + '" data-bill-id="' + bill.id + '">' +
    '<span class="prop-bill-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 15) + '</span>' +
    '<div class="prop-bill-main">' +
      '<div class="prop-bill-top"><span class="prop-bill-name">' + esc(cat.label) + '</span>' +
        '<span class="prop-bill-amount">' + propMoney(Number(bill.amount) || 0) + '</span></div>' +
      '<div class="prop-bill-meta">' + status + reading + usage + '</div>' +
      (anomaly
        ? '<div class="prop-bill-warn">' + svgIcon("zap", 12) + '<span>+' + anomaly.pct + '% ' + anomaly.baseLabel + ': ' + esc(anomaly.why) + '</span></div>'
        : "") +
    '</div>' +
    '<div class="prop-bill-actions">' +
      photo +
      '<button class="prop-act' + (bill.paid ? " paid" : " pay") + '" type="button" data-bill-paid title="' + (bill.paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '" aria-label="' + (bill.paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '">' + svgIcon("check", 14) + '</button>' +
      (allowEdit
        ? '<button class="prop-act" type="button" data-bill-edit title="Изменить" aria-label="Изменить">' + svgIcon("pencil", 13) + '</button>'
        : "") +
      '<button class="prop-act" type="button" data-bill-del title="Удалить" aria-label="Удалить">' + svgIcon("trash-2", 13) + '</button>' +
    '</div>' +
  '</div>';
}

function propRequisiteCard(req) {
  const cat = propCategory(req.category);
  const account = String(req.account || "").trim();
  const erip = String(req.erip || "").trim();
  const path = String(req.path || "").trim();
  const provider = String(req.provider || "").trim();
  const accountRow = account
    ? '<div class="req-line">' +
        '<div class="req-line-main"><span class="req-label">Лицевой счёт</span><span class="req-value">' + esc(account) + '</span></div>' +
        '<button class="req-copy" type="button" data-req-copy="account" data-req-id="' + req.id + '" title="Скопировать лицевой счёт" aria-label="Скопировать лицевой счёт">' +
          svgIcon("copy", 12) + '<span>Скопировать</span></button>' +
      '</div>'
    : "";
  const eripRow = erip
    ? '<div class="req-line">' +
        '<div class="req-line-main"><span class="req-label">Номер ЕРИП</span><span class="req-value">' + esc(erip) + '</span></div>' +
        '<button class="req-copy icon" type="button" data-req-copy="erip" data-req-id="' + req.id + '" title="Скопировать номер ЕРИП" aria-label="Скопировать номер ЕРИП">' +
          svgIcon("copy", 12) + '</button>' +
      '</div>'
    : "";
  const pathRow = path
    ? '<div class="req-path"><span class="req-path-ico">' + svgIcon("folder-tree", 12) + '</span><span><b>Путь в ЕРИП:</b> ' + esc(path) + '</span></div>'
    : "";
  return '<div class="req-card" data-req-id="' + req.id + '">' +
    '<div class="req-card-head">' +
      '<span class="req-card-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 15) + '</span>' +
      '<div class="req-card-info">' +
        '<div class="req-card-name">' + esc(cat.label) + '</div>' +
        (provider ? '<div class="req-card-provider">' + esc(provider) + '</div>' : "") +
      '</div>' +
      '<div class="req-card-actions">' +
        '<button class="prop-act" type="button" data-req-edit title="Изменить реквизиты" aria-label="Изменить реквизиты">' + svgIcon("pencil", 13) + '</button>' +
        '<button class="prop-act" type="button" data-req-del title="Удалить реквизиты" aria-label="Удалить реквизиты">' + svgIcon("trash-2", 13) + '</button>' +
      '</div>' +
    '</div>' +
    (accountRow || eripRow || pathRow ? '<div class="req-lines">' + accountRow + eripRow + pathRow + '</div>' : "") +
  '</div>';
}

function propMeterCard(meter, month, anomalyMap) {
  const cat = propCategory(meter.category);
  const unit = propMeterUnit(meter);
  const bill = propMeterBill(meter, month);
  const baseline = propMeterBaseline(meter, month, bill ? bill.id : null);
  const anomaly = bill ? anomalyMap.get(bill.id) : null;
  const paid = !!(bill && bill.paid);
  const estimated = !!(bill && bill.estimated);
  const cls = ["meter-card"];
  if (!bill) cls.push("empty");
  else if (paid) cls.push("paid");
  if (anomaly) cls.push("warn");

  const amountHtml = bill
    ? '<span class="meter-amount' + (estimated ? " est" : "") + '">' + propMoney(Number(bill.amount) || 0) + '</span>'
    : '<span class="meter-amount" style="color:var(--muted)">—</span>';

  const metaParts = [propTariffText(meter)];
  if (bill) metaParts.push(estimated ? "расчёт" : "из жировки");
  if (paid) metaParts.push("оплачен");

  const readingLabel = bill
    ? propNum(baseline.reading) + " → " + propNum(bill.reading)
    : "пред. " + propNum(baseline.reading);
  const usage = bill ? Math.max(0, Number(bill.usage) || 0) : null;
  const usagePill = bill
    ? '<span class="meter-usage-pill' + (estimated ? " est" : "") + (anomaly ? " warn" : "") + '">+' + propNum(usage) + " " + esc(unit) + '</span>'
    : "";
  const eco = propEcoStatus(meter, month);
  const ecoTip = eco
    ? "Расход снижается 3 месяца подряд: " + propNum(eco.from) + " → " + propNum(eco.to) + " " + eco.unit +
      (eco.known ? ". Экономия " + propMoney(eco.saved) + " по тарифам этих месяцев." : ".")
    : "";
  const ecoBadge = eco
    ? '<span class="meter-eco" title="' + esc(ecoTip) + '">' + svgIcon("leaf", 10) + "−" + eco.pct + "%" +
      (eco.known ? " · " + propMoney(eco.saved) : "") + '</span>'
    : "";
  const cta = '<span class="meter-cta">' + (bill ? "Изменить показание" : "Внести показания") + " " + svgIcon("chevron-right", 11) + "</span>";
  const warn = anomaly
    ? '<span class="prop-bill-warn">' + svgIcon("zap", 12) + '<span>+' + anomaly.pct + '% ' + anomaly.baseLabel + ": " + esc(anomaly.why) + '</span></span>'
    : "";
  const photo = bill && bill.photo
    ? '<button class="prop-act" type="button" data-meter-photo title="Фото счётчика" aria-label="Фото счётчика"><img class="meter-photo-mini" src="' + esc(bill.photo) + '" alt=""></button>'
    : "";
  const paidBtn = bill
    ? '<button class="prop-act' + (paid ? " paid" : " pay") + '" type="button" data-meter-paid title="' + (paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '" aria-label="' + (paid ? "Отметить неоплаченным" : "Отметить оплаченным") + '">' + svgIcon("check", 14) + '</button>'
    : "";
  const title = propMeterName(meter) + " · " + propMonthLabel(month);

  return '<div class="' + cls.join(" ") + '" data-meter-id="' + meter.id + '">' +
    '<button class="meter-main" type="button" data-meter-read aria-label="' + esc(title) + '">' +
      '<span class="meter-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 16) + '</span>' +
      '<span class="meter-info">' +
        '<span class="meter-top"><span class="meter-name">' + esc(propMeterName(meter)) + '</span>' + amountHtml + '</span>' +
        '<span class="meter-meta">' + esc(metaParts.join(" · ")) + '</span>' +
        '<span class="meter-reading-line"><span class="meter-reading">' + readingLabel + ' <small>' + esc(unit) + '</small></span>' + usagePill + ecoBadge + '</span>' +
        warn + cta +
      '</span>' +
    '</button>' +
    '<div class="meter-actions">' + photo + paidBtn +
      '<button class="prop-act" type="button" data-meter-edit title="Настроить счётчик" aria-label="Настроить счётчик">' + svgIcon("pencil", 13) + '</button>' +
    '</div>' +
  '</div>';
}

function propChartMeter(meters) {
  if (!meters.length) return null;
  const current = propertyChartMeterId ? meters.find(m => m.id === propertyChartMeterId) : null;
  return current ||
    meters.find(m => m.category === "water") ||
    meters.find(m => m.category === "electricity") ||
    meters[0];
}

function propChartInsight(series) {
  const withUsage = series.filter(s => s.usage != null && s.usage > 0);
  if (withUsage.length < 2) return "";
  const first = withUsage[0], last = withUsage[withUsage.length - 1];
  const du = last.usage / first.usage - 1;
  const parts = ["<b>Расход " + (du >= 0 ? "+" : "−") + Math.abs(Math.round(du * 100)) + "%</b>"];
  if (amountsHidden) {
    return parts.join("") + " за период." + (du < 0 ? " Хорошая динамика." : "");
  }
  const withAmount = series.filter(s => s.amount != null && s.amount > 0);
  if (withAmount.length < 2) return parts.join("") + " за период.";
  const firstA = withAmount[0], lastA = withAmount[withAmount.length - 1];
  const da = lastA.amount / firstA.amount - 1;
  parts.push("<b>сумма " + (da >= 0 ? "+" : "−") + Math.abs(Math.round(da * 100)) + "%</b>");
  let tail;
  if (da - du >= 0.05) tail = " за период — вероятно, тариф вырос.";
  else if (du - da >= 0.05) tail = " за период — вероятно, тариф снизился.";
  else tail = " за период — расход и сумма меняются синхронно.";
  return parts.join(" · ") + tail;
}

function propResourceChartHtml(meter, month, meters) {
  if (!meter) return "";
  const cat = propCategory(meter.category);
  const unit = propMeterUnit(meter);
  const series = propMeterSeries(meter, month, 6);
  const usagePoints = series.filter(s => s.usage != null);
  const amountPoints = series.filter(s => s.amount != null);
  const hasData = usagePoints.length > 0 || amountPoints.length > 0;
  const tabs = meters.length > 1
    ? '<div class="prop-chart-tabs">' + meters.map(m =>
        '<button class="prop-chart-tab' + (m.id === meter.id ? " sel" : "") + '" type="button" data-chart-meter="' + m.id + '">' + esc(propMeterName(m)) + '</button>'
      ).join("") + '</div>'
    : "";
  let body = "";
  if (!hasData) {
    body = '<div class="prop-yoy-empty">Пока нет данных для графика. Внесите показания за 2–3 месяца.</div>';
  } else {
    const W = 320, H = 152, padX = 10, topY = 18, baseY = 126;
    const xAt = i => padX + i * ((W - padX * 2) / Math.max(1, series.length - 1));
    const maxU = Math.max(1, ...usagePoints.map(s => s.usage));
    const maxA = Math.max(1, ...amountPoints.map(s => s.amount));
    const yU = v => baseY - (v / maxU) * (baseY - topY);
    const yA = v => baseY - (v / maxA) * (baseY - topY);
    const uPts = [];
    const aPts = [];
    series.forEach((s, i) => {
      if (s.usage != null) uPts.push({ x: xAt(i), y: yU(s.usage), s });
      if (!amountsHidden && s.amount != null) aPts.push({ x: xAt(i), y: yA(s.amount), s });
    });
    let lines = "";
    if (uPts.length > 1) lines += '<polyline class="chart-line-res" points="' + uPts.map(p => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ") + '" />';
    if (aPts.length > 1) lines += '<polyline class="chart-line-money" points="' + aPts.map(p => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ") + '" />';
    const dots = uPts.map(p => '<circle class="chart-dot-res" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.7"><title>' + esc(propMonthShortYear(p.s.month) + ": " + propNum(p.s.usage) + " " + unit) + '</title></circle>').join("") +
      aPts.map(p => '<circle class="chart-dot-money" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.7"><title>' + esc(propMonthShortYear(p.s.month) + ": " + propMoney(p.s.amount)) + '</title></circle>').join("");
    const labels = series.map((s, i) =>
      '<text x="' + xAt(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(propMonthShort(s.month)) + '</text>'
    ).join("");
    const maxLabels =
      '<text x="' + padX + '" y="11" style="fill:' + cat.color + '">' + esc(propNum(maxU) + " " + unit) + '</text>' +
      (amountsHidden ? "" : '<text x="' + (W - padX) + '" y="11" text-anchor="end" style="fill:#8b5cf6">' + esc(fmtShort(maxA)) + '</text>');
    body = '<svg class="prop-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" style="--chart-res:' + cat.color + '" role="img" aria-label="' + esc(propMeterName(meter) + ": расход и сумма за 6 месяцев") + '">' +
      '<line class="chart-base" x1="' + padX + '" y1="' + baseY + '" x2="' + (W - padX) + '" y2="' + baseY + '" />' +
      lines + dots + labels + maxLabels +
    '</svg>';
  }
  const legend = '<div class="prop-chart-legend">' +
    '<span style="color:' + cat.color + '"><i></i>Расход, ' + esc(unit) + '</span>' +
    (amountsHidden ? '<span>Суммы скрыты</span>' : '<span style="color:#8b5cf6"><i></i>Сумма, ' + esc(currency) + '</span>') +
  '</div>';
  const insight = hasData ? propChartInsight(series) : "";
  return '<div class="prop-chart">' +
    '<div class="prop-chart-head"><span class="prop-chart-title">Ресурсы и деньги</span><span class="prop-chart-sub">' + esc(propMeterName(meter)) + ' · 6 мес.</span></div>' +
    tabs + body + legend +
    (insight ? '<div class="prop-chart-note">' + insight + '</div>' : "") +
  '</div>';
}

function propYoyHtml(meters, month) {
  const prevMonth = propShiftMonth(month, -12);
  const rows = [];
  let totalNow = 0, totalPrev = 0, anyTotal = false;
  meters.forEach(meter => {
    const now = propMeterMonthBill(meter, month);
    const prev = propMeterMonthBill(meter, prevMonth);
    if (!now && !prev) return;
    const cat = propCategory(meter.category);
    const unit = propMeterUnit(meter);
    const nowUsage = now && now.usage != null && isFinite(Number(now.usage)) ? Number(now.usage) : null;
    const prevUsage = prev && prev.usage != null && isFinite(Number(prev.usage)) ? Number(prev.usage) : null;
    const nowAmount = now ? (Number(now.amount) || 0) : null;
    const prevAmount = prev ? (Number(prev.amount) || 0) : null;
    if (nowAmount != null) { totalNow += nowAmount; anyTotal = true; }
    if (prevAmount != null) { totalPrev += prevAmount; anyTotal = true; }
    let delta = "";
    if (nowUsage != null && prevUsage != null && prevUsage > 0) {
      const d = Math.round((nowUsage / prevUsage - 1) * 100);
      const cls = d < -1 ? "down" : d > 1 ? "up" : "flat";
      delta = '<span class="prop-yoy-delta ' + cls + '">' + (d > 0 ? "+" : d < 0 ? "−" : "") + Math.abs(d) + '%</span>';
    }
    const usageText = nowUsage == null && prevUsage == null
      ? "нет показаний"
      : "расход " + (nowUsage == null ? "—" : propNum(nowUsage)) + " vs " + (prevUsage == null ? "—" : propNum(prevUsage)) + " " + esc(unit);
    const moneyText = nowAmount == null && prevAmount == null
      ? ""
      : " · " + (nowAmount == null ? "—" : propMoney(nowAmount)) + " vs " + (prevAmount == null ? "—" : propMoney(prevAmount));
    rows.push('<div class="prop-yoy-row">' +
      '<span class="prop-yoy-ico" style="background:' + tintHex(cat.color, 0.15) + ';color:' + cat.color + '">' + svgIcon(cat.icon, 14) + '</span>' +
      '<div class="prop-yoy-main">' +
        '<div class="prop-yoy-top"><span class="prop-yoy-name">' + esc(propMeterName(meter)) + '</span>' + delta + '</div>' +
        '<div class="prop-yoy-sub">' + usageText + moneyText + '</div>' +
      '</div>' +
    '</div>');
  });
  let totalRow = "";
  if (anyTotal) {
    let deltaText = "";
    if (totalPrev > 0) {
      const d = Math.round((totalNow / totalPrev - 1) * 100);
      deltaText = " · " + (d > 0 ? "+" : d < 0 ? "−" : "") + Math.abs(d) + "%";
    }
    totalRow = '<div class="prop-yoy-total"><span>Итого по счётчикам</span><span>' + propMoney(totalNow) + " vs " + propMoney(totalPrev) + deltaText + '</span></div>';
  }
  return '<div class="prop-yoy">' +
    '<div class="prop-yoy-head"><span class="prop-yoy-title">Год к году</span><span class="prop-yoy-period">' + esc(propMonthShortYear(month) + " vs " + propMonthShortYear(prevMonth)) + '</span></div>' +
    (rows.length ? rows.join("") : '<div class="prop-yoy-empty">Нет данных за ' + esc(propMonthShortYear(month)) + " и " + esc(propMonthShortYear(prevMonth)) + '.</div>') +
    totalRow +
  '</div>';
}

function propAnalyticsHtml(meters, month) {
  if (!meters.length) return "";
  return '<div class="prop-analytics">' +
    propResourceChartHtml(propChartMeter(meters), month, meters) +
    propYoyHtml(meters, month) +
  '</div>';
}

function renderPropertyDashboard() {
  const dash = document.getElementById("property-dashboard");
  const empty = document.getElementById("property-empty");
  const addBtn = document.getElementById("property-add-btn");
  const billForm = document.getElementById("property-bill-form");
  const reqForm = document.getElementById("property-requisite-form");
  if (!dash || !empty || !addBtn || !billForm) return;

  if (propertyAdding || editingPropertyId) {
    dash.style.display = "none";
    dash.innerHTML = "";
    empty.style.display = "none";
    addBtn.style.display = "none";
    billForm.style.display = "none";
    if (reqForm) reqForm.style.display = "none";
    return;
  }

  const p = propProperty(selectedPropertyId);
  if (!p) {
    dash.style.display = "none";
    dash.innerHTML = "";
    empty.style.display = "block";
    addBtn.style.display = "block";
    billForm.style.display = "none";
    if (reqForm) reqForm.style.display = "none";
    return;
  }

  const stats = propMonthStats(p.id, propertyMonth);
  const anomalyMap = new Map(stats.anomalies.map(a => [a.bill.id, a]));
  const kind = PROPERTY_KINDS[p.kind] ? p.kind : "other";
  const anomalyCats = Array.from(new Set(stats.anomalies.map(a => propCategory(a.bill.category).label)));
  const currentMonth = propMonthKey(new Date());
  const canNext = propertyMonth < currentMonth;
  const traffic = stats.anomalies.length
    ? '<span class="prop-traffic warn"><i></i>Отклонения: ' + stats.anomalies.length + '</span>'
    : stats.count
      ? '<span class="prop-traffic"><i></i>В норме</span>'
      : '<span class="prop-traffic empty"><i></i>Нет платежей</span>';

  const mes = propMonthLabel(propertyMonth).toLowerCase();
  const meters = propMeters(p.id);
  const fixedBills = stats.bills.filter(b => propBillKind(b) === "fixed");
  const meterBills = stats.bills.filter(b => propBillKind(b) === "meter");
  const strayMeterBills = meterBills.filter(b => !propMeter(b.meterId));
  const meterTotal = meterBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const fixedTotal = fixedBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const meterCards = meters.map(m => propMeterCard(m, propertyMonth, anomalyMap)).join("");
  const strayHtml = strayMeterBills.length
    ? '<div class="stash-sec-head"><span>Показания без счётчика</span><span>' + strayMeterBills.length + '</span></div>' +
      '<div class="prop-bills">' + strayMeterBills.map(b => propBillRow(b, anomalyMap.get(b.id))).join("") + '</div>'
    : "";
  const fixedHtml = fixedBills.length
    ? fixedBills.map(b => propBillRow(b, anomalyMap.get(b.id))).join("")
    : '<div class="prop-bills-empty">Фиксированных платежей за ' + mes + ' пока нет. Добавьте интернет, домофон, капремонт…</div>';
  const requisites = propRequisites(p.id);
  const reqHtml = requisites.length
    ? requisites.map(propRequisiteCard).join("")
    : '<div class="prop-sec-empty">Пока нет реквизитов. Добавьте услугу — лицевой счёт, номер ЕРИП и путь в дереве будут под рукой.</div>';

  const histMonths = [];
  for (let i = 5; i >= 0; i--) histMonths.push(propShiftMonth(propertyMonth, -i));
  const histStats = histMonths.map(k => ({ key: k, ...propMonthStats(p.id, k) }));
  const histMax = Math.max(1, ...histStats.map(s => s.total));
  const histSum = histStats.reduce((sum, s) => sum + s.total, 0);
  const bars = histStats.map(s => {
    const height = s.total ? Math.max(5, Math.round(s.total / histMax * 100)) : 0;
    const paidPct = s.total ? Math.round(s.paidTotal / s.total * 100) : 0;
    return '<button class="prop-hist' + (s.key === propertyMonth ? " active" : "") + '" type="button" data-hist-month="' + s.key + '" title="' + propMonthLabel(s.key) + ' — ' + fmtShort(s.total) + '" aria-label="' + propMonthLabel(s.key) + ', оплачено ' + fmtShort(s.paidTotal) + ' из ' + fmtShort(s.total) + '">' +
      '<span class="prop-hist-track"><span class="prop-hist-total" style="height:' + height + '%"><span class="prop-hist-paid" style="height:' + paidPct + '%"></span></span></span>' +
      '<span class="prop-hist-label">' + propMonthShort(s.key) + '</span>' +
    '</button>';
  }).join("");

  dash.style.display = "block";
  empty.style.display = "none";
  addBtn.style.display = "block";
  billForm.style.display = propertyBillFormOpen ? "block" : "none";
  if (reqForm) reqForm.style.display = propertyRequisiteFormOpen ? "block" : "none";

  dash.innerHTML =
    '<div class="prop-hero prop-kind-' + kind + '">' +
      '<div class="prop-hero-top">' +
        '<span class="prop-hero-ico">' + svgIcon(PROPERTY_KINDS[kind].icon, 20) + '</span>' +
        '<div class="prop-hero-info">' +
          '<div class="prop-hero-name">' + esc(p.name || "Объект") + '</div>' +
          '<div class="prop-hero-addr">' + esc(p.address || "Адрес не указан") + '</div>' +
        '</div>' +
        '<div class="prop-hero-actions">' +
          '<button class="prop-hero-act" type="button" data-prop-edit title="Изменить объект" aria-label="Изменить объект">' + svgIcon("pencil", 14) + '</button>' +
          '<button class="prop-hero-act" type="button" data-prop-del title="Удалить объект" aria-label="Удалить объект">' + svgIcon("trash-2", 14) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="prop-hero-meta">' +
        '<span class="prop-pill">' + svgIcon(PROPERTY_KINDS[kind].icon, 12) + esc(PROPERTY_KINDS[kind].label) + '</span>' +
        (p.account ? '<span class="prop-pill">ЛС ' + esc(p.account) + '</span>' : "") +
        traffic +
      '</div>' +
    '</div>' +
    '<div class="prop-month">' +
      '<button class="prop-month-btn" type="button" data-month-prev aria-label="Предыдущий месяц">' + svgIcon("chevron-left", 16) + '</button>' +
      '<div><div class="prop-month-label">' + propMonthLabel(propertyMonth) + '</div><div class="prop-month-sub">' + (propertyMonth === currentMonth ? "текущий месяц" : "история платежей") + '</div></div>' +
      '<button class="prop-month-btn" type="button" data-month-next aria-label="Следующий месяц"' + (canNext ? "" : " disabled") + '>' + svgIcon("chevron-right", 16) + '</button>' +
    '</div>' +
    (stats.count
      ? '<div class="prop-progress">' +
          '<div class="prop-progress-head"><span>Оплачено ' + stats.paidCount + ' из ' + stats.count + ' ' + propBillWord(stats.count) + '</span><b>' + stats.pct + '%</b></div>' +
          '<div class="prop-progress-bar"><div class="prop-progress-fill" style="width:' + stats.pct + '%"></div></div>' +
          '<div class="prop-progress-sub"><span>на сумму <b>' + fmtShort(stats.paidTotal) + '</b></span><span>из ' + fmtShort(stats.total) + '</span></div>' +
        '</div>'
      : "") +
    (stats.anomalies.length
      ? '<div class="prop-alert"><span class="prop-alert-ico">' + svgIcon("zap", 16) + '</span><div><b>Светофор аномалий.</b> ' + esc(anomalyCats.map((name, i) => i ? name.toLowerCase() : name).join(", ")) + ' — рост на ' + Math.round(PROPERTY_ANOMALY_THRESHOLD * 100) + '% и больше к прошлому месяцу или к тому же месяцу год назад. Проверьте показания и тарифы.</div></div>'
      : "") +
    '<div class="prop-sec-head"><span class="prop-sec-title-wrap">' +
      '<span class="prop-sec-title">Счётчики</span>' +
      (meterTotal ? '<span class="prop-sec-sum">' + fmtShort(meterTotal) + '</span>' : "") +
      '</span>' +
      '<button class="prop-add-small" type="button" data-meter-add>' + svgIcon("plus", 13) + 'Счётчик</button></div>' +
    '<div class="meter-list">' + (meterCards || '<div class="prop-sec-empty">Пока нет счётчиков. Добавьте воду, свет или газ — расход и сумма посчитаются по тарифу.</div>') + '</div>' +
    strayHtml +
    '<div class="prop-sec-head"><span class="prop-sec-title-wrap">' +
      '<span class="prop-sec-title">Фиксированные платежи</span>' +
      (fixedTotal ? '<span class="prop-sec-sum">' + fmtShort(fixedTotal) + '</span>' : "") +
      '</span>' +
      '<button class="prop-add-small" type="button" data-bill-add>' + svgIcon("plus", 13) + 'Платёж</button></div>' +
    '<div class="prop-bills">' + fixedHtml + '</div>' +
    '<div class="prop-sec-head"><span class="prop-sec-title-wrap">' +
      '<span class="prop-sec-title">Реквизиты и ЕРИП</span>' +
      (requisites.length ? '<span class="prop-sec-sum">' + requisites.length + '</span>' : "") +
      '</span>' +
      '<button class="prop-add-small" type="button" data-req-add>' + svgIcon("plus", 13) + 'Услуга</button></div>' +
    '<div class="req-list">' + reqHtml + '</div>' +
    '<div class="prop-history">' +
      '<div class="prop-history-head"><span>История за 6 месяцев</span><span class="prop-history-sum">начислено ' + fmtShort(histSum) + '</span></div>' +
      '<div class="prop-history-bars">' + bars + '</div>' +
    '</div>' +
    (meters.length
      ? '<div class="prop-sec-head"><span class="prop-sec-title-wrap"><span class="prop-sec-title">Аналитика</span></span></div>' +
        propAnalyticsHtml(meters, propertyMonth)
      : "");

  const editBtn = dash.querySelector("[data-prop-edit]");
  if (editBtn) editBtn.onclick = () => startEditProperty(p);
  const delBtn = dash.querySelector("[data-prop-del]");
  if (delBtn) delBtn.onclick = () => removeProperty(p);
  const prev = dash.querySelector("[data-month-prev]");
  if (prev) prev.onclick = () => { propertyMonth = propShiftMonth(propertyMonth, -1); closePropertyBillForm(); renderProperties(); };
  const next = dash.querySelector("[data-month-next]");
  if (next) next.onclick = () => { propertyMonth = propShiftMonth(propertyMonth, 1); closePropertyBillForm(); renderProperties(); };
  dash.querySelectorAll("[data-hist-month]").forEach(btn => {
    btn.onclick = () => { propertyMonth = btn.dataset.histMonth; closePropertyBillForm(); renderProperties(); };
  });
  dash.querySelectorAll("[data-chart-meter]").forEach(btn => {
    btn.onclick = () => { propertyChartMeterId = btn.dataset.chartMeter; renderProperties(); };
  });
  const meterAdd = dash.querySelector("[data-meter-add]");
  if (meterAdd) meterAdd.onclick = startAddMeter;
  const billAdd = dash.querySelector("[data-bill-add]");
  if (billAdd) billAdd.onclick = () => openPropertyBillForm(null);
  const reqAdd = dash.querySelector("[data-req-add]");
  if (reqAdd) reqAdd.onclick = startAddRequisite;
  meters.forEach(meter => {
    const card = dash.querySelector('[data-meter-id="' + meter.id + '"]');
    if (!card) return;
    const bill = propMeterBill(meter, propertyMonth);
    const readBtn = card.querySelector("[data-meter-read]");
    const editMeterBtn = card.querySelector("[data-meter-edit]");
    const photoBtn = card.querySelector("[data-meter-photo]");
    const paidMeterBtn = card.querySelector("[data-meter-paid]");
    if (readBtn) readBtn.onclick = () => openMeterReading(meter.id);
    if (editMeterBtn) editMeterBtn.onclick = () => startEditMeter(meter);
    if (photoBtn) photoBtn.onclick = () => { if (bill && bill.photo) openPhoto(bill.photo); };
    if (paidMeterBtn && bill) paidMeterBtn.onclick = () => togglePropertyBillPaid(bill);
  });
  stats.bills.forEach(bill => {
    const row = dash.querySelector('[data-bill-id="' + bill.id + '"]');
    if (!row) return;
    const paidBtn = row.querySelector("[data-bill-paid]");
    const editBillBtn = row.querySelector("[data-bill-edit]");
    const delBillBtn = row.querySelector("[data-bill-del]");
    const photoBtn = row.querySelector("[data-bill-photo]");
    if (paidBtn) paidBtn.onclick = () => togglePropertyBillPaid(bill);
    if (editBillBtn) editBillBtn.onclick = () => openPropertyBillForm(bill);
    if (delBillBtn) delBillBtn.onclick = () => removePropertyBill(bill);
    if (photoBtn) photoBtn.onclick = () => { if (bill.photo) openPhoto(bill.photo); };
  });
  requisites.forEach(req => {
    const card = dash.querySelector('[data-req-id="' + req.id + '"]');
    if (!card) return;
    const editBtn = card.querySelector("[data-req-edit]");
    const delBtn = card.querySelector("[data-req-del]");
    if (editBtn) editBtn.onclick = () => startEditRequisite(req);
    if (delBtn) delBtn.onclick = () => removePropertyRequisite(req);
  });
  dash.querySelectorAll("[data-req-copy]").forEach(btn => {
    btn.onclick = async () => {
      const req = propRequisite(btn.dataset.reqId);
      if (!req) return;
      const value = btn.dataset.reqCopy === "account" ? req.account : req.erip;
      const text = String(value || "").trim();
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      if (!ok) {
        alert("Не удалось скопировать. Выделите номер вручную.");
        return;
      }
      const original = btn.innerHTML;
      btn.classList.add("copied");
      btn.innerHTML = svgIcon("check", 12) + (btn.dataset.reqCopy === "account" ? "<span>Скопировано</span>" : "");
      setTimeout(() => {
        btn.classList.remove("copied");
        btn.innerHTML = original;
      }, 1400);
    };
  });
}

async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }
}

function startAddProperty() {
  propertyAdding = true;
  editingPropertyId = null;
  propertyBillFormOpen = false;
  editingBillId = null;
  propertyRequisiteFormOpen = false;
  editingRequisiteId = null;
  document.getElementById("property-form-title").textContent = "Новый объект";
  document.getElementById("property-name").value = "";
  document.getElementById("property-address").value = "";
  document.getElementById("property-account").value = "";
  document.getElementById("property-kind").value = "apartment";
  renderProperties();
  document.getElementById("property-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-name").focus(), 50);
}

function startEditProperty(p) {
  propertyAdding = false;
  editingPropertyId = p.id;
  propertyBillFormOpen = false;
  editingBillId = null;
  propertyRequisiteFormOpen = false;
  editingRequisiteId = null;
  document.getElementById("property-form-title").textContent = "Изменить объект";
  document.getElementById("property-name").value = p.name || "";
  document.getElementById("property-address").value = p.address || "";
  document.getElementById("property-account").value = p.account || "";
  document.getElementById("property-kind").value = p.kind || "apartment";
  renderProperties();
  document.getElementById("property-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function cancelPropertyForm() {
  propertyAdding = false;
  editingPropertyId = null;
  renderProperties();
}

async function saveProperty() {
  if (!currentUser) return;
  const name = document.getElementById("property-name").value.trim().slice(0, 50);
  if (!name) return alert("Введите название объекта");
  const data = {
    name,
    address: document.getElementById("property-address").value.trim().slice(0, 120),
    account: document.getElementById("property-account").value.trim().slice(0, 40),
    kind: document.getElementById("property-kind").value
  };
  try {
    if (editingPropertyId) {
      await updateDoc(doc(getPropertyCol(), editingPropertyId), data);
    } else {
      const ref = await addDoc(getPropertyCol(), { ...data, createdAt: Date.now() });
      selectedPropertyId = ref.id;
    }
    propertyAdding = false;
    editingPropertyId = null;
    renderProperties();
  } catch (e) { alert("Ошибка сохранения объекта: " + e.message); }
}

async function removeProperty(p) {
  if (!confirm("Удалить объект «" + (p.name || "Объект") + "» вместе со всеми счетами, счётчиками и реквизитами?")) return;
  try {
    closeMeterReading();
    closeMeterConfig();
    await Promise.all(propertyBillDocs.filter(b => b.propertyId === p.id).map(b => deleteDoc(doc(getPropertyBillCol(), b.id))));
    await Promise.all(propertyMeterDocs.filter(m => m.propertyId === p.id).map(m => deleteDoc(doc(getPropertyMeterCol(), m.id))));
    await Promise.all(propertyRequisiteDocs.filter(r => r.propertyId === p.id).map(r => deleteDoc(doc(getPropertyRequisiteCol(), r.id))));
    await deleteDoc(doc(getPropertyCol(), p.id));
    if (selectedPropertyId === p.id) selectedPropertyId = null;
    propertyBillFormOpen = false;
    editingBillId = null;
    propertyRequisiteFormOpen = false;
    editingRequisiteId = null;
    renderProperties();
  } catch (e) { alert("Ошибка удаления объекта: " + e.message); }
}

function updatePropertyBillUnit() {
  const cat = propCategory(document.getElementById("property-bill-category").value);
  const usage = document.getElementById("property-bill-usage");
  const hint = document.getElementById("property-bill-unit");
  if (usage) {
    usage.disabled = !cat.unit;
    usage.value = cat.unit ? usage.value : "";
    usage.placeholder = cat.unit ? "Показание, " + cat.unit : "Не требуется";
  }
  if (hint) hint.textContent = cat.unit
    ? "Показание в " + cat.unit + " — поможет отличить рост расхода от повышения тарифа."
    : "Для этой категории показание не нужно.";
}

function openPropertyBillForm(bill) {
  const p = propProperty(selectedPropertyId);
  if (!p) return;
  closePropertyRequisiteForm();
  propertyBillFormOpen = true;
  editingBillId = bill ? bill.id : null;
  propertyBillFormScope = bill ? propBillKind(bill) : "fixed";
  if (bill && bill.month) propertyMonth = bill.month;
  const sel = document.getElementById("property-bill-category");
  const cats = propertyBillFormScope === "meter" ? METER_CATS : FIXED_CATS;
  sel.innerHTML = cats.map(c => '<option value="' + c.id + '">' + c.label + (c.unit ? " (" + c.unit + ")" : "") + '</option>').join("");
  renderProperties();
  document.getElementById("property-bill-form-title").textContent = bill
    ? (propertyBillFormScope === "meter" ? "Изменить показание" : "Изменить платёж")
    : "Новый платёж за " + propMonthLabel(propertyMonth).toLowerCase();
  sel.value = bill ? bill.category : "internet";
  if (!sel.value) sel.value = cats[0].id;
  document.getElementById("property-bill-amount").value = bill ? (Number(bill.amount) || "") : "";
  document.getElementById("property-bill-usage").value = bill && Number(bill.usage) > 0 ? bill.usage : "";
  document.getElementById("property-bill-paid").checked = !!(bill && bill.paid);
  updatePropertyBillUnit();
  document.getElementById("property-bill-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-bill-amount").focus(), 50);
}

function closePropertyBillForm() {
  propertyBillFormOpen = false;
  editingBillId = null;
  const form = document.getElementById("property-bill-form");
  if (form) form.style.display = "none";
}

async function savePropertyBill() {
  if (!currentUser) return;
  const p = propProperty(selectedPropertyId);
  if (!p) return alert("Сначала выберите объект");
  const catId = document.getElementById("property-bill-category").value;
  const cat = propCategory(catId);
  const amount = parseFloat(document.getElementById("property-bill-amount").value);
  if (!amount || amount <= 0) return alert("Введите сумму счёта");
  let usage = parseFloat(document.getElementById("property-bill-usage").value);
  if (!isFinite(usage) || usage < 0) usage = null;
  const paid = document.getElementById("property-bill-paid").checked;
  const editing = editingBillId ? propertyBillDocs.find(b => b.id === editingBillId) : null;
  const kind = editing ? propBillKind(editing) : propertyBillFormScope;
  const data = {
    propertyId: p.id,
    month: editing ? (editing.month || propertyMonth) : propertyMonth,
    kind,
    category: catId,
    name: cat.label,
    amount,
    usage: usage == null ? null : usage,
    unit: cat.unit || "",
    reading: kind === "meter" && editing ? (editing.reading || null) : null,
    meterId: kind === "meter" && editing ? (editing.meterId || null) : null,
    estimated: kind === "meter" && editing ? !!editing.estimated : false,
    photo: editing ? (editing.photo || null) : null,
    paid,
    paidAt: paid ? (editing && editing.paid ? (editing.paidAt || Date.now()) : Date.now()) : null
  };
  try {
    if (editing) await updateDoc(doc(getPropertyBillCol(), editing.id), data);
    else await addDoc(getPropertyBillCol(), { ...data, createdAt: Date.now() });
    closePropertyBillForm();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка сохранения счёта: " + e.message); }
}

async function togglePropertyBillPaid(bill) {
  try {
    await updateDoc(doc(getPropertyBillCol(), bill.id), {
      paid: !bill.paid,
      paidAt: bill.paid ? null : Date.now()
    });
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
}

async function removePropertyBill(bill) {
  if (!confirm("Удалить счёт «" + propCategory(bill.category).label + "» за " + propMonthLabel(bill.month).toLowerCase() + "?")) return;
  try { await deleteDoc(doc(getPropertyBillCol(), bill.id)); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

/* ===== Реквизиты и ЕРИП ===== */
function fillRequisiteCategoryOptions() {
  const sel = document.getElementById("property-requisite-category");
  if (!sel || sel.options.length) return;
  sel.innerHTML = UTILITY_CATS.map(c => '<option value="' + c.id + '">' + esc(c.label) + (c.unit ? " (" + esc(c.unit) + ")" : "") + '</option>').join("");
}

function startAddRequisite() {
  if (!propProperty(selectedPropertyId)) return;
  closePropertyBillForm();
  propertyRequisiteFormOpen = true;
  editingRequisiteId = null;
  fillRequisiteCategoryOptions();
  document.getElementById("property-requisite-form-title").textContent = "Новый реквизит";
  document.getElementById("property-requisite-category").value = "water";
  document.getElementById("property-requisite-provider").value = "";
  document.getElementById("property-requisite-account").value = "";
  document.getElementById("property-requisite-erip").value = "";
  document.getElementById("property-requisite-path").value = "";
  renderProperties();
  document.getElementById("property-requisite-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-requisite-account").focus(), 50);
}

function startEditRequisite(req) {
  if (!req) return;
  closePropertyBillForm();
  propertyRequisiteFormOpen = true;
  editingRequisiteId = req.id;
  fillRequisiteCategoryOptions();
  document.getElementById("property-requisite-form-title").textContent = "Изменить реквизиты";
  document.getElementById("property-requisite-category").value = req.category || "water";
  document.getElementById("property-requisite-provider").value = req.provider || "";
  document.getElementById("property-requisite-account").value = req.account || "";
  document.getElementById("property-requisite-erip").value = req.erip || "";
  document.getElementById("property-requisite-path").value = req.path || "";
  renderProperties();
  document.getElementById("property-requisite-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
  setTimeout(() => document.getElementById("property-requisite-account").focus(), 50);
}

function closePropertyRequisiteForm() {
  propertyRequisiteFormOpen = false;
  editingRequisiteId = null;
  const form = document.getElementById("property-requisite-form");
  if (form) form.style.display = "none";
}

async function savePropertyRequisite() {
  if (!currentUser) return;
  const p = propProperty(selectedPropertyId);
  if (!p) return alert("Сначала выберите объект");
  const category = document.getElementById("property-requisite-category").value;
  const provider = document.getElementById("property-requisite-provider").value.trim().slice(0, 60);
  const account = document.getElementById("property-requisite-account").value.trim().slice(0, 40);
  const erip = document.getElementById("property-requisite-erip").value.trim().slice(0, 40);
  const path = document.getElementById("property-requisite-path").value.trim().slice(0, 200);
  if (!account && !erip && !path) {
    return alert("Заполните лицевой счёт или номер ЕРИП");
  }
  const data = { propertyId: p.id, category, provider, account, erip, path, updatedAt: Date.now() };
  try {
    if (editingRequisiteId) {
      await updateDoc(doc(getPropertyRequisiteCol(), editingRequisiteId), data);
    } else {
      await addDoc(getPropertyRequisiteCol(), { ...data, createdAt: Date.now() });
    }
    closePropertyRequisiteForm();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка сохранения реквизитов: " + e.message); }
}

async function removePropertyRequisite(req) {
  if (!req) return;
  const label = propCategory(req.category).label;
  if (!confirm("Удалить реквизиты услуги «" + label + "»?")) return;
  try {
    await deleteDoc(doc(getPropertyRequisiteCol(), req.id));
    if (editingRequisiteId === req.id) closePropertyRequisiteForm();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка удаления реквизитов: " + e.message); }
}

/* ===== Счётчики и показания ===== */
function updateMeterUnitHint() {
  const sel = document.getElementById("meter-category");
  if (!sel) return;
  const cat = propCategory(sel.value);
  const unit = cat.unit || "ед.";
  document.getElementById("meter-tariff").placeholder = "Тариф, " + currency + "/" + unit;
  document.getElementById("meter-start").placeholder = "Начальное показание, " + unit;
  document.getElementById("meter-unit-hint").textContent =
    "Тариф " + (amountsHidden ? HIDE_MASK : currency) + "/" + unit + " нужен для автоматического расчёта суммы по показаниям. Показание можно оставить нулевым — тогда первым будет текущее.";
}

function openMeterConfigShell() {
  const ov = document.getElementById("meter-overlay");
  if (!ov) return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
}

function startAddMeter() {
  if (!propProperty(selectedPropertyId)) return;
  meterConfigOpen = true;
  editingMeterId = null;
  const sel = document.getElementById("meter-category");
  const cats = METER_CATS.slice();
  sel.innerHTML = cats.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join("");
  sel.value = "water";
  document.getElementById("meter-title").innerHTML = '<span class="ico-wrap">' + svgIcon("gauge", 18) + '</span>Новый счётчик';
  document.getElementById("meter-name").value = "";
  document.getElementById("meter-tariff").value = "";
  document.getElementById("meter-start").value = "";
  document.getElementById("meter-delete").style.display = "none";
  updateMeterUnitHint();
  openMeterConfigShell();
  setTimeout(() => document.getElementById("meter-tariff").focus(), 60);
}

function startEditMeter(meter) {
  if (!meter) return;
  meterConfigOpen = true;
  editingMeterId = meter.id;
  const sel = document.getElementById("meter-category");
  sel.innerHTML = METER_CATS.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join("");
  sel.value = METER_CATS.some(c => c.id === meter.category) ? meter.category : "water";
  document.getElementById("meter-title").innerHTML = '<span class="ico-wrap">' + svgIcon(propCategory(meter.category).icon, 18) + '</span>Настройка счётчика';
  document.getElementById("meter-name").value = meter.name || "";
  document.getElementById("meter-tariff").value = Number(meter.tariff) > 0 ? meter.tariff : "";
  document.getElementById("meter-start").value = meter.startReading != null ? meter.startReading : "";
  document.getElementById("meter-delete").style.display = "block";
  updateMeterUnitHint();
  openMeterConfigShell();
}

function propOverlayOpen() {
  const ov = document.getElementById("property-overlay");
  return !!(ov && ov.style.display === "flex");
}

function closeMeterConfig() {
  const ov = document.getElementById("meter-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  if (!meterFormOpen && !propOverlayOpen()) document.body.classList.remove("sheet-open");
  meterConfigOpen = false;
  editingMeterId = null;
}

async function saveMeter() {
  if (!currentUser) return;
  const p = propProperty(selectedPropertyId);
  if (!p) return alert("Сначала выберите объект");
  const catId = document.getElementById("meter-category").value;
  const cat = propCategory(catId);
  if (!METER_CATS.some(c => c.id === catId)) return alert("Выберите тип счётчика");
  const name = document.getElementById("meter-name").value.trim().slice(0, 40) || cat.label;
  const tariffRaw = parseFloat(document.getElementById("meter-tariff").value);
  const tariff = isFinite(tariffRaw) && tariffRaw > 0 ? tariffRaw : 0;
  const startRaw = parseFloat(document.getElementById("meter-start").value);
  const startReading = isFinite(startRaw) && startRaw >= 0 ? startRaw : 0;
  const data = {
    propertyId: p.id,
    category: catId,
    name,
    unit: cat.unit || "",
    tariff,
    startReading,
    updatedAt: Date.now()
  };
  try {
    let newMeterId = null;
    if (editingMeterId) {
      await updateDoc(doc(getPropertyMeterCol(), editingMeterId), data);
    } else {
      const payload = { ...data, createdAt: Date.now() };
      const ref = await addDoc(getPropertyMeterCol(), payload);
      newMeterId = ref.id;
      propertyMeterDocs.push({ id: ref.id, ...payload });
    }
    closeMeterConfig();
    renderPropertyDashboard();
    if (newMeterId) {
      propertyMonth = propMonthKey(new Date());
      openMeterReading(newMeterId);
    }
  } catch (e) { alert("Ошибка сохранения счётчика: " + e.message); }
}

async function removeMeter(meter) {
  if (!meter) return;
  const bills = propertyBillDocs.filter(b => b.meterId === meter.id).length;
  const note = bills
    ? " Показания останутся в истории как «Показания без счётчика»."
    : "";
  if (!confirm("Удалить счётчик «" + propMeterName(meter) + "»?" + note)) return;
  try {
    await deleteDoc(doc(getPropertyMeterCol(), meter.id));
    closeMeterConfig();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка удаления счётчика: " + e.message); }
}

function setTorchButton(on) {
  const btn = document.getElementById("read-torch");
  if (!btn) return;
  btn.classList.toggle("active", !!on);
  btn.innerHTML = svgIcon("flashlight", 16) + (on ? "Выключить" : "Фонарик");
}

function stopMeterTorch() {
  if (meterStream) {
    meterStream.getTracks().forEach(track => { try { track.stop(); } catch (e) {} });
    meterStream = null;
  }
  meterTorchOn = false;
  const video = document.getElementById("read-video");
  if (video) {
    if (video.srcObject) video.srcObject = null;
    video.classList.remove("on");
  }
  setTorchButton(false);
}

async function toggleMeterTorch() {
  if (meterTorchOn) { stopMeterTorch(); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert("Камера с фонариком недоступна в этом браузере. Включите фонарик телефона вручную.");
    return;
  }
  try {
    meterStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false
    });
    const track = meterStream.getVideoTracks()[0];
    const caps = track && track.getCapabilities ? track.getCapabilities() : {};
    if (!track || !caps.torch) {
      stopMeterTorch();
      alert("На этом устройстве фонарик не управляется из приложения. Включите фонарик или вспышку камеры вручную.");
      return;
    }
    await track.applyConstraints({ advanced: [{ torch: true }] });
    meterTorchOn = true;
    const video = document.getElementById("read-video");
    if (video) {
      video.srcObject = meterStream;
      video.classList.add("on");
      const play = video.play();
      if (play && play.catch) play.catch(() => {});
    }
    setTorchButton(true);
  } catch (e) {
    stopMeterTorch();
    alert("Не удалось включить фонарик: " + (e && e.message ? e.message : "нет доступа к камере"));
  }
}

function compressMeterPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("Файл не выбран"));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Не удалось открыть изображение"));
      img.onload = () => {
        const maxSide = 1000;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderMeterPhotoPreview() {
  const box = document.getElementById("read-photo-prev");
  const img = document.getElementById("read-photo-img");
  if (!box || !img) return;
  if (meterPhotoData) {
    img.src = meterPhotoData;
    box.classList.add("on");
  } else {
    img.removeAttribute("src");
    box.classList.remove("on");
  }
}

async function onMeterPhotoSelected() {
  const input = document.getElementById("read-photo-input");
  const file = input && input.files ? input.files[0] : null;
  if (!file) return;
  stopMeterTorch();
  try {
    meterPhotoData = await compressMeterPhoto(file);
    renderMeterPhotoPreview();
  } catch (e) {
    alert("Не удалось прикрепить фото: " + (e && e.message ? e.message : "ошибка"));
  }
  if (input) input.value = "";
}

function updateMeterReadingCalc() {
  const meter = propMeter(meterFormMeterId);
  const calc = document.getElementById("read-calc");
  const err = document.getElementById("read-error");
  if (!meter || !calc) return;
  const unit = propMeterUnit(meter);
  const baseline = propMeterBaseline(meter, propertyMonth, editingMeterBillId);
  const readingRaw = parseFloat(document.getElementById("read-value").value);
  const tariffRaw = parseFloat(document.getElementById("read-tariff").value);
  const officialRaw = parseFloat(document.getElementById("read-official").value);
  const tariff = isFinite(tariffRaw) && tariffRaw > 0 ? tariffRaw : 0;
  const official = isFinite(officialRaw) && officialRaw > 0 ? officialRaw : 0;
  const hasReading = isFinite(readingRaw);
  const usage = hasReading ? readingRaw - baseline.reading : null;
  const usageValid = usage != null && usage >= 0 && isFinite(usage);
  const computed = usageValid && tariff > 0 ? usage * tariff : 0;
  const amount = official > 0 ? official : computed;
  const totalKnown = official > 0 || (usageValid && tariff > 0);
  if (err) {
    if (usage != null && usage < 0) {
      err.textContent = "Новое показание меньше предыдущего (" + propNum(baseline.reading) + " " + unit + "). Проверьте цифры.";
      err.classList.add("on");
    } else {
      err.classList.remove("on");
    }
  }
  const prevText = propNum(baseline.reading) + " " + esc(unit);
  const usageText = usageValid ? propNum(usage) + " " + esc(unit) : "—";
  const tariffText = tariff > 0 ? (amountsHidden ? HIDE_MASK : propNum(tariff) + " " + currency + "/" + esc(unit)) : "не указан";
  const tagClass = official > 0 ? " official" : "";
  const tagText = official > 0 ? "из жировки" : "расчёт по тарифу";
  calc.innerHTML =
    '<div class="read-calc-row"><span>Предыдущее</span><b>' + prevText + '</b></div>' +
    '<div class="read-calc-row"><span>Расход за месяц</span><b>' + usageText + '</b></div>' +
    '<div class="read-calc-row"><span>Тариф</span><b>' + tariffText + '</b></div>' +
    '<div class="read-calc-total"><span>К оплате <span class="read-calc-tag' + tagClass + '">' + tagText + '</span></span>' +
      '<span>' + (totalKnown ? propMoney(amount) : "—") + '</span></div>';
}

function openMeterReading(meterId) {
  const meter = propMeter(meterId);
  if (!meter) return;
  stopMeterTorch();
  const cat = propCategory(meter.category);
  const unit = propMeterUnit(meter);
  const existing = propMeterBill(meter, propertyMonth) ||
    propertyBillDocs.find(b =>
      !b.meterId && b.propertyId === meter.propertyId && b.category === meter.category && b.month === propertyMonth
    ) || null;
  const baseline = propMeterBaseline(meter, propertyMonth, existing ? existing.id : null);
  meterFormOpen = true;
  meterFormMeterId = meter.id;
  editingMeterBillId = existing ? existing.id : null;
  meterPhotoData = existing && existing.photo ? existing.photo : "";

  document.getElementById("reading-title").innerHTML =
    '<span class="ico-wrap">' + svgIcon(cat.icon, 18) + '</span>' + esc(propMeterName(meter) + " · " + propMonthLabel(propertyMonth));
  const prevIco = document.getElementById("read-prev-ico");
  prevIco.innerHTML = svgIcon(cat.icon, 17);
  prevIco.style.background = tintHex(cat.color, 0.15);
  prevIco.style.color = cat.color;
  document.getElementById("read-prev-val").textContent = propNum(baseline.reading) + " " + unit;
  document.getElementById("read-prev-meta").textContent = baseline.month
    ? "за " + propMonthLabel(baseline.month).toLowerCase() + " · " + propTariffText(meter)
    : "начальное показание · " + propTariffText(meter);
  document.getElementById("read-unit").textContent = unit;
  document.getElementById("read-value").value = existing && existing.reading != null ? existing.reading : "";
  document.getElementById("read-tariff").value = existing && Number(existing.tariff) > 0
    ? existing.tariff
    : (Number(meter.tariff) > 0 ? meter.tariff : "");
  document.getElementById("read-official").value = existing && !existing.estimated && Number(existing.amount) > 0
    ? existing.amount
    : "";
  document.getElementById("read-paid").checked = !!(existing && existing.paid);
  document.getElementById("read-error").classList.remove("on");
  document.getElementById("reading-delete").style.display = existing ? "block" : "none";
  renderMeterPhotoPreview();
  const ov = document.getElementById("reading-overlay");
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  updateMeterReadingCalc();
  setTimeout(() => document.getElementById("read-value").focus(), 70);
}

function closeMeterReading() {
  stopMeterTorch();
  const ov = document.getElementById("reading-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  if (!meterConfigOpen && !propOverlayOpen()) document.body.classList.remove("sheet-open");
  meterFormOpen = false;
  meterFormMeterId = null;
  editingMeterBillId = null;
  meterPhotoData = "";
}

async function saveMeterReading() {
  if (!currentUser) return;
  const p = propProperty(selectedPropertyId);
  const meter = propMeter(meterFormMeterId);
  if (!p || !meter) return alert("Счётчик не найден");
  const unit = propMeterUnit(meter);
  const reading = parseFloat(document.getElementById("read-value").value);
  if (!isFinite(reading) || reading < 0) return alert("Введите показание счётчика");
  const baseline = propMeterBaseline(meter, propertyMonth, editingMeterBillId);
  const usage = reading - baseline.reading;
  if (usage < 0) return alert("Новое показание не может быть меньше предыдущего (" + propNum(baseline.reading) + " " + unit + ").");
  const tariffRaw = parseFloat(document.getElementById("read-tariff").value);
  const tariff = isFinite(tariffRaw) && tariffRaw > 0 ? tariffRaw : 0;
  const officialRaw = parseFloat(document.getElementById("read-official").value);
  const official = isFinite(officialRaw) && officialRaw > 0 ? officialRaw : 0;
  const computed = usage * tariff;
  const amount = official > 0 ? official : computed;
  if (!(amount > 0) && !(usage === 0 && tariff > 0)) {
    return alert("Укажите тариф или сумму из жировки, чтобы посчитать платёж.");
  }
  const estimated = !(official > 0);
  const paid = document.getElementById("read-paid").checked;
  const editing = editingMeterBillId ? propertyBillDocs.find(b => b.id === editingMeterBillId) : null;
  const data = {
    propertyId: p.id,
    month: editing ? (editing.month || propertyMonth) : propertyMonth,
    kind: "meter",
    category: meter.category,
    name: propMeterName(meter),
    meterId: meter.id,
    reading,
    usage: Math.max(0, Math.round(usage * 1000) / 1000),
    amount: Math.round(amount * 100) / 100,
    unit,
    tariff,
    estimated,
    photo: meterPhotoData || null,
    paid,
    paidAt: paid ? (editing && editing.paid ? (editing.paidAt || Date.now()) : Date.now()) : null,
    createdAt: editing && editing.createdAt ? editing.createdAt : Date.now()
  };
  try {
    const tasks = [];
    if (editing) tasks.push(updateDoc(doc(getPropertyBillCol(), editing.id), data));
    else tasks.push(addDoc(getPropertyBillCol(), data));
    if (tariff > 0 && tariff !== Number(meter.tariff)) {
      tasks.push(updateDoc(doc(getPropertyMeterCol(), meter.id), { tariff, updatedAt: Date.now() }));
    }
    await Promise.all(tasks);
    closeMeterReading();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка сохранения показания: " + e.message); }
}

async function removeMeterReading() {
  if (!editingMeterBillId) return;
  const bill = propertyBillDocs.find(b => b.id === editingMeterBillId);
  const meter = propMeter(meterFormMeterId);
  if (!bill) return;
  if (!confirm("Удалить показание «" + (meter ? propMeterName(meter) : propCategory(bill.category).label) + "» за " + propMonthLabel(bill.month).toLowerCase() + "?")) return;
  try {
    await deleteDoc(doc(getPropertyBillCol(), bill.id));
    closeMeterReading();
    renderPropertyDashboard();
  } catch (e) { alert("Ошибка удаления показания: " + e.message); }
}

function openPhoto(src) {
  if (!src) return;
  const ov = document.getElementById("photo-overlay");
  const img = document.getElementById("photo-view");
  if (!ov || !img) return;
  img.src = src;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
}

function closePhoto() {
  const ov = document.getElementById("photo-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.getElementById("photo-view").removeAttribute("src");
  if (!meterConfigOpen && !meterFormOpen && !propOverlayOpen()) document.body.classList.remove("sheet-open");
}

function openProperty() {
  if (!currentUser) return;
  const ov = document.getElementById("property-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  propertyMonth = propMonthKey(new Date());
  propertyAdding = false;
  editingPropertyId = null;
  propertyBillFormOpen = false;
  editingBillId = null;
  propertyRequisiteFormOpen = false;
  editingRequisiteId = null;
  if (!selectedPropertyId && propertyDocs.length) selectedPropertyId = propertyDocs[0].id;
  renderProperties();
  const sheet = ov.querySelector(".property-sheet");
  if (sheet) sheet.scrollTop = 0;
}

function closeProperty() {
  const ov = document.getElementById("property-overlay");
  if (!ov || ov.style.display !== "flex") return;
  closeMeterReading();
  closeMeterConfig();
  closePhoto();
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  propertyAdding = false;
  editingPropertyId = null;
  propertyBillFormOpen = false;
  editingBillId = null;
  propertyRequisiteFormOpen = false;
  editingRequisiteId = null;
}

function subscribeProperties() {
  if (unsubProperties) { unsubProperties(); unsubProperties = null; }
  if (unsubPropertyBills) { unsubPropertyBills(); unsubPropertyBills = null; }
  if (unsubPropertyMeters) { unsubPropertyMeters(); unsubPropertyMeters = null; }
  if (unsubPropertyRequisites) { unsubPropertyRequisites(); unsubPropertyRequisites = null; }
  propertyDocs = [];
  propertyBillDocs = [];
  propertyMeterDocs = [];
  propertyRequisiteDocs = [];
  selectedPropertyId = null;
  propertyChartMeterId = null;
  propertyRequisiteFormOpen = false;
  editingRequisiteId = null;
  renderProperties();
  if (!currentUser) return;
  unsubProperties = onSnapshot(query(getPropertyCol(), orderBy("createdAt", "asc")), snap => {
    propertyDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!selectedPropertyId || !propProperty(selectedPropertyId)) {
      selectedPropertyId = propertyDocs.length ? propertyDocs[0].id : null;
      propertyBillFormOpen = false;
      editingBillId = null;
      propertyRequisiteFormOpen = false;
      editingRequisiteId = null;
    }
    renderProperties();
  }, err => console.error("properties", err));
  unsubPropertyBills = onSnapshot(query(getPropertyBillCol(), orderBy("createdAt", "desc")), snap => {
    propertyBillDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderProperties();
  }, err => console.error("propertyBills", err));
  unsubPropertyMeters = onSnapshot(query(getPropertyMeterCol(), orderBy("createdAt", "asc")), snap => {
    propertyMeterDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderProperties();
  }, err => console.error("propertyMeters", err));
  unsubPropertyRequisites = onSnapshot(query(getPropertyRequisiteCol(), orderBy("createdAt", "asc")), snap => {
    propertyRequisiteDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderProperties();
  }, err => console.error("propertyRequisites", err));
}

document.getElementById("open-property").onclick = openProperty;
document.getElementById("property-close").onclick = closeProperty;
document.getElementById("property-overlay").onclick = (e) => {
  if (e.target.id === "property-overlay") closeProperty();
};
document.getElementById("property-add-btn").onclick = startAddProperty;
document.getElementById("property-save").onclick = saveProperty;
document.getElementById("property-cancel").onclick = cancelPropertyForm;
document.getElementById("property-bill-save").onclick = savePropertyBill;
document.getElementById("property-bill-cancel").onclick = closePropertyBillForm;
document.getElementById("property-requisite-save").onclick = savePropertyRequisite;
document.getElementById("property-requisite-cancel").onclick = closePropertyRequisiteForm;
document.getElementById("property-name").addEventListener("keydown", e => { if (e.key === "Enter") saveProperty(); });
document.getElementById("property-bill-amount").addEventListener("keydown", e => { if (e.key === "Enter") savePropertyBill(); });
document.getElementById("property-bill-usage").addEventListener("keydown", e => { if (e.key === "Enter") savePropertyBill(); });
document.getElementById("property-bill-category").onchange = updatePropertyBillUnit;

document.getElementById("meter-close").onclick = closeMeterConfig;
document.getElementById("meter-cancel").onclick = closeMeterConfig;
document.getElementById("meter-save").onclick = saveMeter;
document.getElementById("meter-delete").onclick = () => {
  const meter = propMeter(editingMeterId);
  if (meter) removeMeter(meter);
};
document.getElementById("meter-category").onchange = updateMeterUnitHint;
document.getElementById("meter-overlay").onclick = (e) => {
  if (e.target.id === "meter-overlay") closeMeterConfig();
};
document.getElementById("meter-name").addEventListener("keydown", e => { if (e.key === "Enter") saveMeter(); });

document.getElementById("reading-close").onclick = closeMeterReading;
document.getElementById("reading-cancel").onclick = closeMeterReading;
document.getElementById("reading-save").onclick = saveMeterReading;
document.getElementById("reading-delete").onclick = removeMeterReading;
document.getElementById("reading-overlay").onclick = (e) => {
  if (e.target.id === "reading-overlay") closeMeterReading();
};
["read-value", "read-tariff", "read-official"].forEach(id => {
  document.getElementById(id).addEventListener("input", updateMeterReadingCalc);
});
document.getElementById("read-value").addEventListener("keydown", e => { if (e.key === "Enter") saveMeterReading(); });
document.getElementById("read-tariff").addEventListener("keydown", e => { if (e.key === "Enter") saveMeterReading(); });
document.getElementById("read-official").addEventListener("keydown", e => { if (e.key === "Enter") saveMeterReading(); });
document.getElementById("read-torch").onclick = toggleMeterTorch;
document.getElementById("read-photo").onclick = () => {
  stopMeterTorch();
  const input = document.getElementById("read-photo-input");
  if (input) input.click();
};
document.getElementById("read-photo-input").addEventListener("change", onMeterPhotoSelected);
document.getElementById("read-photo-del").onclick = () => {
  meterPhotoData = "";
  renderMeterPhotoPreview();
};

document.getElementById("photo-close").onclick = closePhoto;
document.getElementById("photo-overlay").onclick = (e) => {
  if (e.target.id === "photo-overlay") closePhoto();
};

(function initPropertyBillCategories() {
  const sel = document.getElementById("property-bill-category");
  if (!sel) return;
  sel.innerHTML = FIXED_CATS.map(c => '<option value="' + c.id + '">' + c.label + (c.unit ? " (" + c.unit + ")" : "") + '</option>').join("");
  updatePropertyBillUnit();
})();

const WHATS_NEW_VERSION = APP_VERSION;

function openWhatsNew() {
  const ov = document.getElementById("whats-new-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.classList.remove("closing");
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  setTimeout(() => document.getElementById("whats-new-ok").focus(), 120);
}

function closeWhatsNew() {
  const ov = document.getElementById("whats-new-overlay");
  if (!ov || ov.style.display !== "flex") return;
  localStorage.setItem("whatsNewSeen", WHATS_NEW_VERSION);
  updateBellBadge();
  ov.classList.add("closing");
  setTimeout(() => {
    ov.style.display = "none";
    ov.classList.remove("closing");
    document.body.classList.remove("sheet-open");
  }, 210);
}

function maybeShowWhatsNew() {
  if (!currentUser) return;
  if (localStorage.getItem("whatsNewSeen") === WHATS_NEW_VERSION) return;
  openWhatsNew();
}

function renderWhatsNew() {
  const list = document.getElementById("whats-new-list");
  if (!list) return;
  const latest = UPDATES[0];
  const sub = document.querySelector(".whats-new-sheet .wn-sub");
  if (sub) sub.textContent = latest.name ? latest.name + " — коротко о главном." : "Коротко о главном в этом обновлении.";
  list.innerHTML = "";
  latest.items.forEach(it => {
    const row = document.createElement("div");
    row.className = "wn-item";
    row.innerHTML = "<span class='wn-ico'>" + svgIcon(it.icon, 20) + "</span>" +
      "<div><div class='wn-item-title'>" + esc(it.title) + "</div>" +
      "<div class='wn-item-text'>" + esc(it.text) + "</div></div>";
    list.appendChild(row);
  });
}

document.getElementById("whats-new-ok").onclick = closeWhatsNew;
document.getElementById("whats-new-overlay").onclick = (e) => {
  if (e.target.id === "whats-new-overlay") closeWhatsNew();
};
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  const suggestionsOv = document.getElementById("suggestions-overlay");
  if (suggestionsOv && suggestionsOv.style.display === "flex") { closeSuggestions(); return; }
  const ov = document.getElementById("whats-new-overlay");
  if (ov && ov.style.display === "flex") closeWhatsNew();
  const stashOv = document.getElementById("stash-overlay");
  if (stashOv && stashOv.style.display === "flex") closeStash();
  const debtsOv = document.getElementById("debts-overlay");
  if (debtsOv && debtsOv.style.display === "flex") closeDebts();
  const goalsOv = document.getElementById("goals-overlay");
  if (goalsOv && goalsOv.style.display === "flex") closeGoals();
  const photoOv = document.getElementById("photo-overlay");
  if (photoOv && photoOv.style.display === "flex") { closePhoto(); return; }
  const readingOv = document.getElementById("reading-overlay");
  if (readingOv && readingOv.style.display === "flex") { closeMeterReading(); return; }
  const meterOv = document.getElementById("meter-overlay");
  if (meterOv && meterOv.style.display === "flex") { closeMeterConfig(); return; }
  const propertyOv = document.getElementById("property-overlay");
  if (propertyOv && propertyOv.style.display === "flex") closeProperty();
  const petsOv = document.getElementById("pets-overlay");
  if (petsOv && petsOv.style.display === "flex") closePets();
  const paletteOv = document.getElementById("palette-overlay");
  if (paletteOv && paletteOv.style.display === "flex") closePalette();
  const faqOv = document.getElementById("faq-overlay");
  if (faqOv && faqOv.style.display === "flex") closeFaq();
  const adminOv = document.getElementById("admin-overlay");
  if (adminOv && adminOv.style.display === "flex") closeAdmin();
});

/* ===== Пуш-уведомления (ежедневное напоминание) ===== */
// Вставь сюда публичный VAPID-ключ:
// Firebase Console → проект moneytrack-001 → Настройки → Cloud Messaging → Web Push certificates → Generate key pair.
const VAPID_KEY = "BCTt_M_O_iCsz3-Ta5lwveSCOowbgkXB_KfRMSAH58KwdcPEQrC4WoXhXschYNtWaVCd3vkaRMP8R3qmcjJFXvs";

let messaging = null, msgGetToken = null, msgDeleteToken = null, messagingSupported = false, fcmReg = null;
const NOTIF_DEFAULTS = () => ({
  enabled: false, daily: false, time: "20:00",
  meterEnabled: false, meterDay: 20, meterTime: "10:00",
  paymentEnabled: false, paymentDay: 25, paymentTime: "10:00"
});
let notifPrefs = NOTIF_DEFAULTS();

const getNotifRef = () => currentUser ? doc(db, "notificationSubscriptions", currentUser.uid) : null;

async function initMessaging() {
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
  try {
    const mod = await import(sdkPath + "/firebase-messaging.js");
    if (!(mod.isSupported && await mod.isSupported())) return;
    messagingSupported = true;
    messaging = mod.getMessaging(app);
    msgGetToken = mod.getToken;
    msgDeleteToken = mod.deleteToken;
    mod.onMessage(messaging, payload => {
      const n = payload.notification || {};
      if (!n.title && !n.body) return;
      if (Notification.permission !== "granted") return;
      navigator.serviceWorker.getRegistration("firebase-messaging-sw.js")
        .then(reg => {
          if (reg) reg.showNotification(n.title || "MyCash", { body: n.body || "", icon: "icon-192.png", badge: "icon-192.png" });
          else new Notification(n.title || "MyCash", { body: n.body || "", icon: "icon-192.png" });
        })
        .catch(() => {});
    });
  } catch (e) {
    console.error("messaging init", e);
  }
}

async function ensureToken() {
  if (!messagingSupported || !msgGetToken || !VAPID_KEY) return null;
  try {
    if (!fcmReg) fcmReg = await navigator.serviceWorker.register("firebase-messaging-sw.js");
    return await msgGetToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: fcmReg });
  } catch (e) {
    console.error("getToken", e);
    return null;
  }
}

async function requestNotificationPermission() {
  if (!("Notification" in window)) return "denied";
  let perm = Notification.permission;
  if (perm === "default") {
    try { perm = await Notification.requestPermission(); } catch (_) { perm = "denied"; }
  }
  return perm;
}

function anyUtilityReminderOn() {
  return !!(notifPrefs.meterEnabled || notifPrefs.paymentEnabled);
}

async function saveNotifPatch(patch, opts) {
  if (!currentUser) return false;
  try {
    await setDoc(getNotifRef(), { ...patch, updatedAt: Date.now() }, { merge: true });
    return true;
  } catch (e) {
    if (!opts || !opts.silent) alert("Ошибка сохранения: " + e.message);
    return false;
  }
}

async function enableNotifications() {
  if (!currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") {
    renderNotificationUI(perm);
    return false;
  }
  const token = await ensureToken();
  if (!token) {
    renderNotificationUI(perm);
    return false;
  }
  const time = document.getElementById("remind-time").value || "20:00";
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const ok = await saveNotifPatch({ token, enabled: true, daily: true, time, tz });
  if (!ok) {
    renderNotificationUI(perm);
    return false;
  }
  notifPrefs.enabled = true;
  notifPrefs.daily = true;
  notifPrefs.time = time;
  renderNotificationUI(perm);
  return true;
}

async function disableNotifications() {
  if (!currentUser) return;
  notifPrefs.daily = false;
  const patch = { daily: false };
  if (!anyUtilityReminderOn()) {
    patch.enabled = false;
    notifPrefs.enabled = false;
  }
  await saveNotifPatch(patch, { silent: true });
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
}

async function saveRemindTime() {
  const time = document.getElementById("remind-time").value || "20:00";
  notifPrefs.time = time;
  if (notifPrefs.daily && currentUser) await saveNotifPatch({ time }, { silent: true });
}

function renderNotificationUI(perm) {
  const toggle = document.getElementById("remind-toggle");
  const timeRow = document.getElementById("remind-time-row");
  const timeInput = document.getElementById("remind-time");
  const status = document.getElementById("notif-status");
  if (!toggle) return;

  const p = perm || (("Notification" in window) ? Notification.permission : "denied");
  const unsupported = !("serviceWorker" in navigator) || !("Notification" in window);

  if (timeInput && !timeInput.value) timeInput.value = notifPrefs.time || "20:00";

  let msg = "";
  if (unsupported) {
    msg = "В этом браузере push-уведомления недоступны.";
  } else if (p === "denied") {
    msg = "Уведомления заблокированы. Разрешите их в настройках браузера для этого сайта.";
  } else if (!VAPID_KEY) {
    msg = "Push не настроен: добавьте VAPID-ключ в app.js (см. комментарий к VAPID_KEY).";
  } else if (notifPrefs.daily) {
    msg = "Включено — напомним каждый день в " + (notifPrefs.time || "20:00") + ".";
  } else {
    msg = "Включите, чтобы получать ежедневное напоминание о записи расходов.";
  }

  toggle.checked = !!notifPrefs.daily && p === "granted" && !!VAPID_KEY;
  if (timeRow) timeRow.style.display = toggle.checked ? "flex" : "none";
  if (status) status.textContent = msg;
  renderUtilityNotifUI(p);
}

function notifDay(value, fallback, min, max) {
  const n = Math.round(Number(value));
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function fillUtilityDayOptions(el, min, max) {
  if (!el || el.options.length) return;
  let html = "";
  for (let day = min; day <= max; day++) html += '<option value="' + day + '">' + day + ' число</option>';
  el.innerHTML = html;
}

function utilityNotifTime(value) {
  return /^\d{2}:\d{2}$/.test(String(value || "")) ? String(value) : "10:00";
}

function renderUtilityNotifUI(perm) {
  const meterToggle = document.getElementById("utility-meter-toggle");
  const paymentToggle = document.getElementById("utility-payment-toggle");
  const meterRow = document.getElementById("utility-meter-settings");
  const paymentRow = document.getElementById("utility-payment-settings");
  const status = document.getElementById("utility-notif-status");
  if (!meterToggle || !paymentToggle) return;

  const p = perm || (("Notification" in window) ? Notification.permission : "denied");
  const unsupported = !("serviceWorker" in navigator) || !("Notification" in window);
  const meterOn = !!notifPrefs.meterEnabled && p === "granted";
  const paymentOn = !!notifPrefs.paymentEnabled && p === "granted";

  const meterDay = document.getElementById("utility-meter-day");
  const meterTime = document.getElementById("utility-meter-time");
  const paymentDay = document.getElementById("utility-payment-day");
  const paymentTime = document.getElementById("utility-payment-time");
  fillUtilityDayOptions(meterDay, 15, 20);
  fillUtilityDayOptions(paymentDay, 20, 25);

  notifPrefs.meterDay = notifDay(notifPrefs.meterDay, 20, 15, 20);
  notifPrefs.paymentDay = notifDay(notifPrefs.paymentDay, 25, 20, 25);
  notifPrefs.meterTime = utilityNotifTime(notifPrefs.meterTime);
  notifPrefs.paymentTime = utilityNotifTime(notifPrefs.paymentTime);

  if (meterDay) meterDay.value = String(notifPrefs.meterDay);
  if (meterTime) meterTime.value = notifPrefs.meterTime;
  if (paymentDay) paymentDay.value = String(notifPrefs.paymentDay);
  if (paymentTime) paymentTime.value = notifPrefs.paymentTime;

  meterToggle.checked = meterOn;
  paymentToggle.checked = paymentOn;
  if (meterRow) meterRow.style.display = meterOn ? "flex" : "none";
  if (paymentRow) paymentRow.style.display = paymentOn ? "flex" : "none";

  let msg = "";
  if (unsupported) {
    msg = "В этом браузере уведомления недоступны.";
  } else if (p === "denied") {
    msg = "Уведомления заблокированы. Разрешите их в настройках браузера.";
  } else if (!meterOn && !paymentOn) {
    msg = "Включите напоминания — сообщим, когда пора подать показания и оплатить счета.";
  } else {
    const parts = [];
    if (meterOn) parts.push("показания — " + notifPrefs.meterDay + "-го в " + notifPrefs.meterTime);
    if (paymentOn) parts.push("оплата — " + notifPrefs.paymentDay + "-го в " + notifPrefs.paymentTime);
    msg = "Включено: " + parts.join("; ") + ".";
    if (!VAPID_KEY) msg += " Пока приложение открыто; для push добавьте VAPID-ключ.";
  }
  if (status) status.textContent = msg;
}

async function loadNotificationSettings() {
  notifPrefs = NOTIF_DEFAULTS();
  if (!currentUser) { renderNotificationUI(("Notification" in window) ? Notification.permission : "denied"); return; }
  try {
    const snap = await getDoc(getNotifRef());
    if (snap.exists()) {
      const d = snap.data() || {};
      notifPrefs = {
        enabled: !!d.enabled,
        daily: d.daily !== undefined ? !!d.daily : !!d.enabled,
        time: d.time || "20:00",
        meterEnabled: !!d.meterEnabled,
        meterDay: notifDay(d.meterDay, 20, 15, 20),
        meterTime: utilityNotifTime(d.meterTime),
        paymentEnabled: !!d.paymentEnabled,
        paymentDay: notifDay(d.paymentDay, 25, 20, 25),
        paymentTime: utilityNotifTime(d.paymentTime)
      };
    }
  } catch (e) { console.error("load notif", e); }
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
  checkUtilityReminders();
}

async function enableUtilityReminder(kind) {
  if (!currentUser) return false;
  const perm = await requestNotificationPermission();
  if (perm !== "granted") {
    renderNotificationUI(perm);
    return false;
  }
  const token = await ensureToken();
  const dayEl = document.getElementById("utility-" + kind + "-day");
  const timeEl = document.getElementById("utility-" + kind + "-time");
  const fallbackDay = kind === "meter" ? 20 : 25;
  const minDay = kind === "meter" ? 15 : 20;
  const maxDay = kind === "meter" ? 20 : 25;
  const day = notifDay(dayEl && dayEl.value, fallbackDay, minDay, maxDay);
  const time = utilityNotifTime(timeEl && timeEl.value);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const patch = { enabled: true, tz };
  patch[kind + "Enabled"] = true;
  patch[kind + "Day"] = day;
  patch[kind + "Time"] = time;
  if (token) patch.token = token;
  const ok = await saveNotifPatch(patch);
  if (!ok) {
    renderNotificationUI(perm);
    return false;
  }
  notifPrefs.enabled = true;
  notifPrefs[kind + "Enabled"] = true;
  notifPrefs[kind + "Day"] = day;
  notifPrefs[kind + "Time"] = time;
  renderNotificationUI(perm);
  return true;
}

async function disableUtilityReminder(kind) {
  notifPrefs[kind + "Enabled"] = false;
  const patch = {};
  patch[kind + "Enabled"] = false;
  if (!notifPrefs.daily && !anyUtilityReminderOn()) {
    patch.enabled = false;
    notifPrefs.enabled = false;
  }
  await saveNotifPatch(patch, { silent: true });
  renderNotificationUI(("Notification" in window) ? Notification.permission : "denied");
}

async function saveUtilitySetting(kind) {
  const dayEl = document.getElementById("utility-" + kind + "-day");
  const timeEl = document.getElementById("utility-" + kind + "-time");
  const fallbackDay = kind === "meter" ? 20 : 25;
  const minDay = kind === "meter" ? 15 : 20;
  const maxDay = kind === "meter" ? 20 : 25;
  const day = notifDay(dayEl && dayEl.value, fallbackDay, minDay, maxDay);
  const time = utilityNotifTime(timeEl && timeEl.value);
  notifPrefs[kind + "Day"] = day;
  notifPrefs[kind + "Time"] = time;
  if (currentUser && notifPrefs[kind + "Enabled"]) {
    const patch = {};
    patch[kind + "Day"] = day;
    patch[kind + "Time"] = time;
    await saveNotifPatch(patch, { silent: true });
  }
  renderUtilityNotifUI(("Notification" in window) ? Notification.permission : "denied");
}

function utilityReminderStillUseful(kind) {
  if (!propertyDocs.length) return false;
  const month = propMonthKey(new Date());
  if (kind === "meter") {
    if (!propertyMeterDocs.length) return false;
    return propertyMeterDocs.some(m => !propMeterBill(m, month));
  }
  const bills = [];
  propertyDocs.forEach(p => bills.push(...propBills(p.id, month)));
  if (!bills.length) return true;
  return bills.some(b => !b.paid);
}

async function showLocalNotification(title, body, tag) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
  const options = {
    body,
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: tag || "mycash-reminder",
    renotify: true,
    data: { url: "/" }
  };
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.showNotification(title, options);
      return true;
    }
  } catch (_) {}
  try { new Notification(title, options); return true; } catch (_) { return false; }
}

async function checkUtilityReminders() {
  if (!currentUser || !("Notification" in window) || Notification.permission !== "granted") return;
  if (VAPID_KEY) return;
  const now = new Date();
  const monthKey = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  const reminders = [
    { kind: "meter", lastDay: 20, title: "Пора подать показания счётчиков", body: "Внесите показания в приложение, чтобы их учли в квитанции." },
    { kind: "payment", lastDay: 25, title: "Оплатить коммуналку без пени", body: "Проверьте неоплаченные счета за этот месяц — так не будет пени." }
  ];
  for (const reminder of reminders) {
    if (!notifPrefs[reminder.kind + "Enabled"]) continue;
    const day = Number(notifPrefs[reminder.kind + "Day"]);
    if (now.getDate() < day || now.getDate() > reminder.lastDay) continue;
    if (now.getDate() === day) {
      const [hours, minutes] = utilityNotifTime(notifPrefs[reminder.kind + "Time"]).split(":").map(Number);
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
      if (now < target) continue;
    }
    if (!utilityReminderStillUseful(reminder.kind)) continue;
    const seenKey = "utilityReminder:" + currentUser.uid + ":" + reminder.kind + ":" + monthKey;
    if (localStorage.getItem(seenKey) === "1") continue;
    const shown = await showLocalNotification(reminder.title, reminder.body, "mycash-" + reminder.kind);
    if (shown) localStorage.setItem(seenKey, "1");
  }
}

function startUtilityReminderTimer() {
  checkUtilityReminders();
  setInterval(checkUtilityReminders, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkUtilityReminders();
  });
}

document.getElementById("remind-toggle").onchange = async () => {
  const toggle = document.getElementById("remind-toggle");
  if (toggle.checked) {
    const ok = await enableNotifications();
    if (!ok) toggle.checked = false;
  } else {
    await disableNotifications();
  }
};
document.getElementById("remind-time").onchange = saveRemindTime;

["meter", "payment"].forEach(kind => {
  const toggle = document.getElementById("utility-" + kind + "-toggle");
  const day = document.getElementById("utility-" + kind + "-day");
  const time = document.getElementById("utility-" + kind + "-time");
  if (toggle) {
    toggle.onchange = async () => {
      if (toggle.checked) {
        const ok = await enableUtilityReminder(kind);
        if (!ok) toggle.checked = false;
      } else {
        await disableUtilityReminder(kind);
      }
    };
  }
  if (day) day.onchange = () => saveUtilitySetting(kind);
  if (time) time.onchange = () => saveUtilitySetting(kind);
});

/* ===== Предложения пользователей и ответы администрации ===== */
const SUGGESTION_MAX = 1200;
const SUGGESTION_ADMIN_NAME = "Администратор MyCash";

function sgSeenKey(kind) {
  return "mycashSuggestionSeen:" + kind + ":" + (currentUser ? currentUser.uid : "anon");
}

function sgSeenAt(kind) {
  const value = Number(localStorage.getItem(sgSeenKey(kind)));
  return Number.isFinite(value) ? value : 0;
}

function sgMarkSeen() {
  if (!currentUser) return;
  const now = String(Date.now());
  localStorage.setItem(sgSeenKey("answer"), now);
  if (isAdminUser()) localStorage.setItem(sgSeenKey("admin"), now);
}

function sgIsOpen() {
  const ov = document.getElementById("suggestions-overlay");
  return !!ov && ov.style.display === "flex";
}

function sgPending() {
  return suggestionDocs.filter(s => s.status !== "answered");
}

function sgUnreadAnswers() {
  if (!currentUser) return 0;
  const seen = sgSeenAt("answer");
  return suggestionDocs.filter(s =>
    s.authorUid === currentUser.uid &&
    s.status === "answered" &&
    Number(s.answeredAt) > seen
  ).length;
}

function sgInitials(name) {
  return String(name || "").trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "?";
}

function sgTruncate(value, max) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

function sgSuggestionWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "предложение";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "предложения";
  return "предложений";
}

function sgDate(ts) {
  const value = Number(ts);
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const time = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === now.toDateString()) return "сегодня, " + time;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "вчера, " + time;
  const opts = { day: "numeric", month: "short" };
  if (d.getFullYear() !== now.getFullYear()) opts.year = "numeric";
  return d.toLocaleDateString("ru-RU", opts) + ", " + time;
}

async function sgUserName() {
  let name = String(currentUser && currentUser.displayName || "").trim();
  if (!name && currentUser) {
    try {
      const snap = await getDoc(doc(db, "profiles", currentUser.uid));
      if (snap.exists()) name = String(snap.data().name || "").trim();
    } catch (_) {}
  }
  return (name || "Пользователь").slice(0, 60);
}

function renderAdminSuggestionCard() {
  const card = document.getElementById("admin-sug-card");
  if (!card) return;
  if (!isAdminUser()) {
    card.style.display = "none";
    return;
  }
  const pending = sgPending();
  card.style.display = "flex";
  const ico = document.getElementById("admin-sug-ico");
  if (ico && !ico.innerHTML) ico.innerHTML = svgIcon("sparkles", 18);
  const count = document.getElementById("admin-sug-count");
  if (count) {
    count.textContent = String(pending.length);
    count.style.display = pending.length ? "inline-flex" : "none";
  }
  const sub = document.getElementById("admin-sug-sub");
  if (sub) {
    sub.textContent = pending.length
      ? "Без ответа: " + pending.length + " · последнее: " + (pending[0].authorName || "Пользователь")
      : "Все предложения и ответы администрации";
  }
}

function updateSuggestionBadges() {
  const admin = isAdminUser();
  const pending = admin ? sgPending().length : 0;
  const unread = sgUnreadAnswers();
  const count = admin ? pending : unread;

  const menuBadge = document.getElementById("menu-suggestions-badge");
  if (menuBadge) {
    menuBadge.textContent = count > 99 ? "99+" : String(count);
    menuBadge.style.display = count ? "inline-flex" : "none";
  }

  const shield = document.getElementById("admin-shield-btn");
  if (shield) {
    const show = admin && pending > 0;
    shield.classList.toggle("has-count", show);
    if (show) {
      shield.dataset.count = pending > 9 ? "9+" : String(pending);
      shield.title = "Админ-панель · " + pending + " предложений ждут ответа";
      shield.setAttribute("aria-label", shield.title);
    } else {
      delete shield.dataset.count;
      shield.title = "Админ-панель";
      shield.setAttribute("aria-label", "Админ-панель");
    }
  }

  renderAdminSuggestionCard();
}

function hideSuggestionToast() {
  const toast = document.getElementById("sg-toast");
  if (toast) toast.classList.remove("visible");
}

function showSuggestionToast(opts, delay) {
  const toast = document.getElementById("sg-toast");
  if (!toast) return;
  clearTimeout(sgToastTimer);
  clearTimeout(sgToastHideTimer);
  const paint = () => {
    const icon = document.getElementById("sg-toast-ico");
    const title = document.getElementById("sg-toast-title");
    const text = document.getElementById("sg-toast-text");
    if (icon) {
      const name = opts.kind === "admin" ? "megaphone" : opts.kind === "answer" ? "message-square" : "check";
      icon.innerHTML = svgIcon(name, 18);
    }
    if (title) title.textContent = opts.title || "MyCash";
    if (text) text.textContent = opts.text || "";
    toast.className = "sg-toast " + (opts.kind || "info") + " visible";
    sgToastHideTimer = setTimeout(hideSuggestionToast, opts.hold || 7500);
    if (opts.native) {
      showLocalNotification(opts.title || "MyCash", opts.text || "", "mycash-suggestion-" + (opts.kind || "info")).catch(() => {});
    }
  };
  if (delay) sgToastTimer = setTimeout(paint, delay);
  else paint();
}

function notifySuggestionChanges(prevMap, firstLoad) {
  if (!currentUser || sgIsOpen()) return;

  if (isAdminUser()) {
    const seen = sgSeenAt("admin");
    const fresh = (firstLoad
      ? sgPending().filter(s => Number(s.createdAt) > seen)
      : sgPending().filter(s => !prevMap.has(s.id))
    ).sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    if (!fresh.length) return;
    const latest = fresh[0];
    showSuggestionToast({
      kind: "admin",
      title: fresh.length === 1 ? "Новое предложение" : "Новые предложения: " + fresh.length,
      text: (latest.authorName || "Пользователь") + ": " + sgTruncate(latest.text, 110),
      native: !firstLoad
    }, firstLoad ? 5000 : 300);
    return;
  }

  const seen = sgSeenAt("answer");
  const fresh = suggestionDocs.filter(s => {
    if (s.authorUid !== currentUser.uid || s.status !== "answered") return false;
    const answeredAt = Number(s.answeredAt || 0);
    if (answeredAt <= seen) return false;
    const prev = prevMap.get(s.id);
    return !prev || Number(prev.answeredAt || 0) < answeredAt;
  }).sort((a, b) => Number(b.answeredAt || 0) - Number(a.answeredAt || 0));
  if (!fresh.length) return;

  const latest = fresh[0];
  showSuggestionToast({
    kind: "answer",
    title: "Вам ответили на предложение",
    text: SUGGESTION_ADMIN_NAME + ": " + sgTruncate(latest.answer, 120),
    native: !firstLoad
  }, firstLoad ? 5000 : 300);
}

function subscribeSuggestions() {
  if (!currentUser) return;
  if (unsubSuggestions) { unsubSuggestions(); unsubSuggestions = null; }
  suggestionsError = "";
  suggestionsLive = false;
  unsubSuggestions = onSnapshot(query(collection(db, "suggestions"), orderBy("createdAt", "desc")), snap => {
    const prevMap = new Map(suggestionDocs.map(s => [s.id, s]));
    const firstLoad = !suggestionsLive && !snap.metadata.fromCache;
    suggestionDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!snap.metadata.fromCache) suggestionsLive = true;
    suggestionsError = "";
    notifySuggestionChanges(prevMap, firstLoad);
    renderSuggestions();
    updateSuggestionBadges();
  }, err => {
    console.error("suggestions", err);
    suggestionsLive = true;
    suggestionsError = err && err.message ? err.message : "Не удалось загрузить предложения.";
    renderSuggestions();
    updateSuggestionBadges();
  });
}

function suggestionCardHtml(s) {
  const name = s.authorName || "Пользователь";
  const answered = s.status === "answered" && !!s.answer;
  const status = answered
    ? "<span class='sg-status answered'>Отвечено</span>"
    : "<span class='sg-status pending'>Ждёт ответа</span>";

  const reply = answered
    ? "<div class='sg-reply'>" +
        "<div class='sg-reply-head'>" +
          "<span class='sg-reply-ava'>A</span>" +
          "<div class='sg-reply-meta'>" +
            "<span class='sg-reply-name'>" + esc(SUGGESTION_ADMIN_NAME) + "</span>" +
            "<span class='sg-reply-date'>" + esc(sgDate(s.answeredAt)) + "</span>" +
          "</div>" +
          "<span class='sg-reply-check'>" + svgIcon("check", 15) + "</span>" +
        "</div>" +
        "<div class='sg-reply-text'>" + esc(s.answer) + "</div>" +
        "<div class='sg-signature'>С уважением,<br><b>Администрация MyCash</b></div>" +
      "</div>"
    : "";

  let adminForm = "";
  if (isAdminUser()) {
    if (!answered || sgEditingId === s.id) {
      const draft = sgDrafts[s.id] != null ? sgDrafts[s.id] : (answered ? s.answer : "");
      adminForm = "<div class='sg-admin'>" +
        "<textarea data-sg-draft='" + esc(s.id) + "' maxlength='" + SUGGESTION_MAX + "' rows='2' placeholder='Напишите ответ пользователю…'>" + esc(draft) + "</textarea>" +
        "<div class='sg-admin-actions'>" +
          "<button class='sg-answer-btn' type='button' data-sg-answer='" + esc(s.id) + "'>" + (answered ? "Обновить ответ" : "Ответить") + "</button>" +
          (answered ? "<button class='sg-cancel-btn' type='button' data-sg-cancel='" + esc(s.id) + "'>Отмена</button>" : "") +
        "</div>" +
      "</div>";
    } else {
      adminForm = "<button class='sg-edit-btn' type='button' data-sg-edit='" + esc(s.id) + "'>Изменить ответ</button>";
    }
  }

  return "<article class='sg-card' data-sg-id='" + esc(s.id) + "'>" +
    "<div class='sg-card-head'>" +
      "<span class='sg-avatar'>" + esc(sgInitials(name)) + "</span>" +
      "<div class='sg-author'>" +
        "<span class='sg-author-name'>" + esc(name) + "</span>" +
        "<span class='sg-author-date'>" + esc(sgDate(s.createdAt)) + "</span>" +
      "</div>" +
      status +
    "</div>" +
    "<div class='sg-text'>" + esc(s.text) + "</div>" +
    reply + adminForm +
  "</article>";
}

function renderSuggestions() {
  const feed = document.getElementById("suggestions-feed");
  if (!feed) return;
  const total = suggestionDocs.length;
  const answered = suggestionDocs.filter(s => s.status === "answered").length;
  const pending = total - answered;
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set("sg-total", String(total));
  set("sg-answered", String(answered));
  set("sg-pending", String(pending));
  set("sg-feed-count", total ? total + " " + sgSuggestionWord(total) : "");

  if (!total) {
    feed.innerHTML = suggestionsError
      ? "<div class='sg-empty'><span class='sg-empty-ico'>" + svgIcon("message-square", 22) + "</span><b>Не удалось загрузить ленту</b><span>Проверьте правила Firestore для коллекции suggestions и обновите страницу.</span></div>"
      : "<div class='sg-empty'><span class='sg-empty-ico'>" + svgIcon("sparkles", 22) + "</span><b>Пока нет предложений</b><span>Станьте первым — расскажите, что улучшить в MyCash.</span></div>";
    return;
  }
  feed.innerHTML = suggestionDocs.map(suggestionCardHtml).join("");
}

function updateSuggestionCounter() {
  const input = document.getElementById("suggestion-text");
  const counter = document.getElementById("suggestion-counter");
  if (!input || !counter) return;
  const length = input.value.length;
  counter.textContent = length + " / " + SUGGESTION_MAX;
  counter.classList.toggle("near", length > SUGGESTION_MAX - 120);
}

function openSuggestions() {
  if (!currentUser) return;
  const ov = document.getElementById("suggestions-overlay");
  if (!ov) return;
  sgEditingId = null;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  sgMarkSeen();
  renderSuggestions();
  updateSuggestionBadges();
}

function closeSuggestions() {
  const ov = document.getElementById("suggestions-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  sgEditingId = null;
  sgDrafts = {};
  const adminOv = document.getElementById("admin-overlay");
  if (!adminOv || adminOv.style.display !== "flex") document.body.classList.remove("sheet-open");
}

async function submitSuggestion(event) {
  event.preventDefault();
  if (!currentUser) return;
  const input = document.getElementById("suggestion-text");
  const button = document.getElementById("suggestion-send");
  if (!input) return;
  const text = input.value.trim();
  if (text.length < 3) {
    input.focus();
    showSuggestionToast({ kind: "info", title: "Слишком коротко", text: "Напишите хотя бы несколько слов — так мы лучше поймём идею." });
    return;
  }
  if (button) button.disabled = true;
  try {
    const authorName = await sgUserName();
    await addDoc(collection(db, "suggestions"), {
      authorUid: currentUser.uid,
      authorName,
      text: text.slice(0, SUGGESTION_MAX),
      createdAt: Date.now(),
      status: "pending",
      answer: "",
      answerAuthor: "",
      answeredAt: 0
    });
    input.value = "";
    updateSuggestionCounter();
    showSuggestionToast({
      kind: "sent",
      title: "Предложение отправлено",
      text: "Спасибо! Администрация MyCash скоро ответит."
    });
  } catch (e) {
    alert("Не удалось отправить предложение: " + e.message);
  } finally {
    if (button) button.disabled = false;
  }
}

async function submitSuggestionAnswer(id, button) {
  if (!isAdminUser()) return;
  const input = document.querySelector("[data-sg-draft='" + id + "']");
  const answer = input ? input.value.trim() : "";
  if (answer.length < 2) {
    if (input) input.focus();
    return;
  }
  if (button) button.disabled = true;
  try {
    await updateDoc(doc(db, "suggestions", id), {
      answer: answer.slice(0, SUGGESTION_MAX),
      answerAuthor: SUGGESTION_ADMIN_NAME,
      answeredAt: Date.now(),
      status: "answered"
    });
    sgDrafts[id] = "";
    sgEditingId = null;
    showSuggestionToast({
      kind: "sent",
      title: "Ответ опубликован",
      text: "Пользователь получит уведомление с вашим ответом."
    });
  } catch (e) {
    alert("Не удалось отправить ответ: " + e.message);
  } finally {
    if (button) button.disabled = false;
  }
}

document.getElementById("menu-suggestions").onclick = openSuggestions;
document.getElementById("suggestions-close").onclick = closeSuggestions;
document.getElementById("suggestions-overlay").onclick = (e) => {
  if (e.target.id === "suggestions-overlay") closeSuggestions();
};
document.getElementById("suggestion-form").addEventListener("submit", submitSuggestion);
document.getElementById("suggestion-text").addEventListener("input", updateSuggestionCounter);

const suggestionsFeed = document.getElementById("suggestions-feed");
suggestionsFeed.addEventListener("input", (e) => {
  const input = e.target.closest("[data-sg-draft]");
  if (input) sgDrafts[input.dataset.sgDraft] = input.value;
});
suggestionsFeed.addEventListener("click", (e) => {
  const answerBtn = e.target.closest("[data-sg-answer]");
  if (answerBtn) {
    submitSuggestionAnswer(answerBtn.dataset.sgAnswer, answerBtn);
    return;
  }
  const editBtn = e.target.closest("[data-sg-edit]");
  if (editBtn) {
    sgEditingId = editBtn.dataset.sgEdit;
    renderSuggestions();
    setTimeout(() => {
      const input = document.querySelector("[data-sg-draft='" + sgEditingId + "']");
      if (input) input.focus();
    }, 40);
    return;
  }
  const cancelBtn = e.target.closest("[data-sg-cancel]");
  if (cancelBtn) {
    sgEditingId = null;
    sgDrafts[cancelBtn.dataset.sgCancel] = "";
    renderSuggestions();
  }
});

document.getElementById("admin-sug-open").onclick = openSuggestions;
document.getElementById("sg-toast").onclick = () => {
  hideSuggestionToast();
  openSuggestions();
};
document.getElementById("sg-toast-close").onclick = (e) => {
  e.stopPropagation();
  hideSuggestionToast();
};
updateSuggestionCounter();

applyTheme(localStorage.getItem("theme") || "light");
applyHomeSections();
renderHomeSectionsSettings();
updateCustomSwatch();
syncCustomInputs();
setCurrency(currency);
setGender(gender);
document.getElementById("whats-new-ver").textContent = "Beta " + APP_VERSION;
document.getElementById("profile-version").textContent = (UPDATES[0].name ? UPDATES[0].name + " · " : "") + "Версия " + APP_VERSION;
renderWhatsNew();
subscribeUsersCount();
initMessaging();
startUtilityReminderTimer();

document.getElementById("login-btn").onclick = async () => {
  try {
    await signInWithEmailAndPassword(auth, document.getElementById("email").value.trim(), document.getElementById("password").value);
  } catch (e) { alert("Ошибка входа: " + e.message); }
};

document.getElementById("reg-btn").onclick = async () => {
  try {
    await createUserWithEmailAndPassword(auth, document.getElementById("email").value.trim(), document.getElementById("password").value);
  } catch (e) { alert("Ошибка регистрации: " + e.message); }
};

document.getElementById("menu-logout").onclick = () => signOut(auth);

function quickTopUp(acc) {
  document.getElementById("account").value = acc;
  document.getElementById("type").value = "income";
  fillCategorySelect();
  const inp = document.getElementById("amount");
  inp.focus();
  inp.scrollIntoView({ behavior: "smooth", block: "center" });
}

document.getElementById("plus-card").onclick = () => quickTopUp("card");
document.getElementById("plus-cash").onclick = () => quickTopUp("cash");
document.getElementById("plus-savings").onclick = () => quickTopUp("savings");
const balTrack = document.getElementById("bal-track");
const balDots = document.getElementById("bal-dots");

function balStep() {
  const card = balTrack.querySelector(".bal-card");
  if (!card) return balTrack.clientWidth;
  const gap = parseFloat(getComputedStyle(balTrack).columnGap) || 0;
  return card.offsetWidth + gap;
}

function updateBalNav() {
  const max = balTrack.scrollWidth - balTrack.clientWidth - 1;
  document.getElementById("bal-prev").disabled = balTrack.scrollLeft <= 0;
  document.getElementById("bal-next").disabled = balTrack.scrollLeft >= max;
  const idx = Math.round(balTrack.scrollLeft / balStep());
  balDots.querySelectorAll(".dot").forEach((d, i) => d.classList.toggle("active", i === idx));
}

Array.from(balTrack.children).forEach((card, i) => {
  const dot = document.createElement("span");
  dot.className = "dot" + (i === 0 ? " active" : "");
  dot.onclick = () => balTrack.scrollTo({ left: i * balStep(), behavior: "smooth" });
  balDots.appendChild(dot);
});

document.getElementById("bal-prev").onclick = () => balTrack.scrollBy({ left: -balStep(), behavior: "smooth" });
document.getElementById("bal-next").onclick = () => balTrack.scrollBy({ left: balStep(), behavior: "smooth" });
balTrack.addEventListener("scroll", updateBalNav);
window.addEventListener("resize", updateBalNav);
updateBalNav();

document.querySelectorAll("#app-view .tabs .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    currentTab = tab.dataset.tab;
    if (currentTab !== "all") document.getElementById("account").value = currentTab;
    render();
  };
});

document.getElementById("type").onchange = fillCategorySelect;

document.getElementById("add-btn").onclick = async () => {
  if (!currentUser) return;
  const account = document.getElementById("account").value;
  const type = document.getElementById("type").value;
  const amount = parseFloat(document.getElementById("amount").value);
  const note = document.getElementById("note").value;
  const cat = categories.find(c => c.id === document.getElementById("category").value);
  if (!amount || amount <= 0) return alert("Введите сумму");
  if (!cat) return alert("Сначала добавьте категорию в разделе «Категории»");
  try {
    await addDoc(getCol(), {
      account, type, amount, note, createdAt: Date.now(),
      category: cat ? cat.name : "Другое",
      categoryId: cat ? cat.id : null,
      categoryIcon: cat ? cat.icon : "package",
      categoryColor: cat ? cat.color : "#64748b"
    });
    document.getElementById("amount").value = "";
    document.getElementById("note").value = "";
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
};

function fillCategorySelect() {
  const type = document.getElementById("type").value;
  const sel = document.getElementById("category");
  const prev = sel.value;
  sel.innerHTML = "";
  const roots = categories.filter(c => c.type === type && !c.parentId);
  roots.forEach(r => {
    const kids = categories.filter(c => c.parentId === r.id);
    sel.appendChild(makeCatOption(r));
    if (!kids.length) return;
    const og = document.createElement("optgroup");
    og.label = "▾ " + r.name;
    kids.forEach(k => {
      const o = makeCatOption(k);
      o.textContent = "↳ " + k.name;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
  if (!roots.length) {
    const o = document.createElement("option");
    o.value = "";
    o.textContent = "Нет категорий — добавьте в «Категории»";
    o.disabled = true;
    sel.appendChild(o);
  }
  if (categories.some(c => c.id === prev)) sel.value = prev;
}

function makeCatOption(c) {
  const o = document.createElement("option");
  o.value = c.id;
  o.textContent = c.name;
  return o;
}

function render() {
  const totals = { card: { inc: 0, exp: 0 }, cash: { inc: 0, exp: 0 }, savings: { inc: 0, exp: 0 } };
  allDocs.forEach(d => {
    const acc = totals[d.account] ? d.account : "card";
    if (d.type === "income") totals[acc].inc += d.amount; else totals[acc].exp += d.amount;
  });
  const balanceOf = a => totals[a].inc - totals[a].exp;
  const cBal = balanceOf("card"), mBal = balanceOf("cash"), sBal = balanceOf("savings");
  document.getElementById("card-bal").textContent = fmtCompact(cBal);
  document.getElementById("cash-bal").textContent = fmtCompact(mBal);
  document.getElementById("savings-bal").textContent = fmtCompact(sBal);
  ["card", "cash", "savings"].forEach(acc => {
    document.getElementById(acc + "-inc").textContent = (totals[acc].inc > 0 ? "+" : "") + fmtCompact(totals[acc].inc);
    document.getElementById(acc + "-exp").textContent = (totals[acc].exp > 0 ? "−" : "") + fmtCompact(totals[acc].exp);
  });

  const setUI = (title, bal, inc, exp) => {
    const balIcon = { all: "landmark", card: "credit-card", cash: "banknote", savings: "piggy-bank" }[currentTab] || "landmark";
    document.getElementById("bal-icon").innerHTML = svgIcon(balIcon, 15);
    document.getElementById("bal-title-text").textContent = title;
    document.getElementById("main-balance").textContent = fmtCompact(bal);
    document.getElementById("total-inc").textContent = fmtCompact(inc);
    document.getElementById("total-exp").textContent = fmtCompact(exp);
    const bc = document.getElementById("balance-card");
    if (bc) {
      if (currentTab === "all") bc.removeAttribute("data-acc");
      else bc.setAttribute("data-acc", currentTab);
    }
  };

  if (currentTab === "all") setUI("Общий баланс", cBal + mBal + sBal, totals.card.inc + totals.cash.inc + totals.savings.inc, totals.card.exp + totals.cash.exp + totals.savings.exp);
  else if (currentTab === "card") setUI("Баланс карты", cBal, totals.card.inc, totals.card.exp);
  else if (currentTab === "cash") setUI("Баланс наличных", mBal, totals.cash.inc, totals.cash.exp);
  else setUI("Баланс копилки", sBal, totals.savings.inc, totals.savings.exp);

  renderRecent();
  renderList();
  renderProfileStats();
  if (document.getElementById("analytics-view").style.display !== "none") renderAnalytics();
  if (document.getElementById("calendar-view").style.display !== "none") renderHeatmap();
  publishBalance();
}

function renderHeatmap() {
  const grid = document.getElementById("heatmap");
  const monthsEl = document.getElementById("cal-months");
  if (!grid || !monthsEl) return;
  const DAY = 86400000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow = (today.getDay() + 6) % 7;
  const start = new Date(today.getTime() - (dow + 52 * 7) * DAY);
  const totalDays = Math.round((today - start) / DAY) + 1;

  const sums = {};
  allDocs.forEach(d => {
    if (d.type !== "expense") return;
    const dt = new Date(d.createdAt);
    const key = dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate();
    sums[key] = (sums[key] || 0) + d.amount;
  });

  let total = 0, noSpend = 0, max = 0;
  const cells = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(start.getTime() + i * DAY);
    const key = dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate();
    const val = sums[key] || 0;
    total += val;
    if (!val) noSpend++;
    if (val > max) max = val;
    cells.push([dt, val]);
  }

  grid.innerHTML = "";
  const frag = document.createDocumentFragment();
  cells.forEach(([dt, val]) => {
    const cell = document.createElement("i");
    const lvl = val > 0 ? Math.max(1, Math.min(4, Math.ceil((val / (max || 1)) * 4))) : 0;
    cell.className = "heatmap-cell lvl" + lvl;
    cell.title = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) +
      " — " + (val > 0 ? fmt(val) : "нет трат");
    frag.appendChild(cell);
  });
  grid.appendChild(frag);

  monthsEl.innerHTML = "";
  const monthNames = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  let cur = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cur <= today) {
    const week = Math.max(0, Math.floor(Math.round((cur - start) / DAY) / 7));
    const label = document.createElement("span");
    label.textContent = monthNames[cur.getMonth()];
    label.style.left = (week * 15) + "px";
    monthsEl.appendChild(label);
    cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
  }

  document.getElementById("cal-total").textContent = fmtCompact(total);
  document.getElementById("cal-avg").textContent = fmtCompact(total / totalDays);
  document.getElementById("cal-nospend").textContent = noSpend;

  requestAnimationFrame(() => {
    const sc = document.getElementById("heatmap-scroll");
    sc.scrollLeft = sc.scrollWidth;
  });
}

const ANA_PERIODS = {
  week: { days: 7, label: "7 дней" },
  month: { days: 30, label: "30 дней" },
  year: { days: 365, label: "12 месяцев" },
  all: { days: 0, label: "всё время" }
};

function opWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "операция";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "операции";
  return "операций";
}

let anaAnimToken = 0;

function animateAnaTotal(target) {
  const el = document.getElementById("ana-total");
  if (!el) return;
  const token = ++anaAnimToken;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = fmtShort(target);
    return;
  }
  const start = performance.now(), dur = 750;
  const step = now => {
    if (token !== anaAnimToken) return;
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmtShort(target * eased);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderAnalytics() {
  const donut = document.getElementById("ana-donut");
  if (!donut) return;

  const cfg = ANA_PERIODS[anaPeriod] || ANA_PERIODS.month;
  const DAY = 86400000;
  const now = Date.now();
  const start = cfg.days ? now - cfg.days * DAY : 0;
  const docs = allDocs.filter(d =>
    d.type === "expense" &&
    (anaAccount === "all" || (d.account || "card") === anaAccount) &&
    (!start || (d.createdAt || 0) >= start)
  );

  const groups = {};
  let total = 0, biggest = 0, earliest = now;
  docs.forEach(d => {
    const amount = Number(d.amount) || 0;
    total += amount;
    if (amount > biggest) biggest = amount;
    if (d.createdAt && d.createdAt < earliest) earliest = d.createdAt;
    const key = d.categoryId || d.category || "other";
    if (!groups[key]) groups[key] = {
      name: d.category || "Другое",
      amount: 0,
      color: d.categoryColor || "#64748b",
      icon: resolveIconName(d.categoryIcon)
    };
    groups[key].amount += amount;
  });

  let rows = Object.values(groups).sort((a, b) => b.amount - a.amount);
  if (rows.length > 8) {
    const rest = rows.slice(7);
    rows = rows.slice(0, 7);
    rows.push({
      name: "Остальные",
      amount: rest.reduce((s, r) => s + r.amount, 0),
      color: "#94a3b8",
      icon: "package"
    });
  }

  document.getElementById("ana-count").textContent = docs.length + " " + opWord(docs.length);
  donut.parentElement.classList.toggle("is-empty", !docs.length);
  animateAnaTotal(total);

  const C = 2 * Math.PI * 80;
  let posFrac = 0;
  let segs = '<circle class="ana-ring-bg" cx="100" cy="100" r="80"></circle>';
  rows.forEach((r, i) => {
    const share = total ? r.amount / total : 0;
    const rawLen = share * C;
    const gap = rows.length > 1 ? Math.min(2.5, rawLen * 0.3) : 0;
    const draw = Math.max(0.5, rawLen - gap);
    const angle = posFrac * 360;
    posFrac += share;
    segs += '<circle class="ana-seg" cx="100" cy="100" r="80" stroke="' + esc(r.color) +
      '" stroke-dasharray="' + draw + " " + (C - draw) + '" transform="rotate(' + angle + ' 100 100)"' +
      ' style="--len:' + draw + ';--delay:' + (i * 0.08) + 's"></circle>';
  });
  donut.innerHTML = segs;

  const bars = document.getElementById("ana-bars");
  const empty = document.getElementById("ana-empty");
  bars.innerHTML = "";
  bars.style.display = docs.length ? "flex" : "none";
  empty.style.display = docs.length ? "none" : "block";
  rows.forEach((r, i) => {
    const pct = total ? Math.round((r.amount / total) * 100) : 0;
    const row = document.createElement("div");
    row.className = "ana-bar-row";
    row.innerHTML = "<div class='ana-bar-top'><div class='ana-bar-name'>" +
      "<span class='cat-ico sm' style='background:" + esc(r.color) + "22;color:" + esc(r.color) + "'>" + svgIcon(r.icon, 15) + "</span>" +
      "<span class='ana-bar-label'>" + esc(r.name) + "</span></div>" +
      "<span class='ana-bar-val'>" + fmtShort(r.amount) + "<b>" + pct + "%</b></span></div>" +
      "<div class='ana-bar-track'><div class='ana-bar-fill' style='--c:" + esc(r.color) + ";--w:" + pct + "%;--delay:" + (i * 0.07) + "s'></div></div>";
    bars.appendChild(row);
  });

  const days = cfg.days || Math.max(1, Math.ceil((now - earliest) / DAY) + 1);
  const topEl = document.getElementById("ana-top");
  topEl.textContent = rows.length ? rows[0].name : "—";
  topEl.title = rows.length ? rows[0].name : "";
  document.getElementById("ana-avg").textContent = docs.length ? fmtShort(total / days) : "—";
  document.getElementById("ana-big").textContent = docs.length ? fmtShort(biggest) : "—";
  const catCount = Object.keys(groups).length;
  document.getElementById("ana-hint").textContent =
    (catCount ? catCount + " кат." : "нет трат") + " · " + cfg.label;
}

function renderList() {
  const filtered = allDocs.filter(d => (opsFilter === "all" || (d.account || "card") === opsFilter) && (opsType === "all" || d.type === opsType));
  let inc = 0, exp = 0;
  filtered.forEach(d => { if (d.type === "income") inc += d.amount; else exp += d.amount; });
  document.getElementById("ops-inc").textContent = fmt(inc);
  document.getElementById("ops-exp").textContent = fmt(exp);

  const listEl = document.getElementById("list");
  listEl.innerHTML = filtered.length ? "" : "<div style='color:#9ca3af;text-align:center;'>Операций пока нет</div>";
  filtered.forEach(d => listEl.appendChild(opRow(d, true)));
}

function renderRecent() {
  const el = document.getElementById("recent-list");
  if (!el) return;
  const latest = allDocs.slice(0, 5);
  el.innerHTML = latest.length ? "" : "<div class='recent-empty'>Операций пока нет</div>";
  latest.forEach(d => el.appendChild(opRow(d, false)));
}

function renderUpdates() {
  const list = document.getElementById("updates-list");
  if (!list) return;
  list.innerHTML = "";
  UPDATES.forEach((u, idx) => {
    const card = document.createElement("article");
    card.className = "update-card" + (idx === 0 ? " latest" : "");
    const head = document.createElement("div");
    head.className = "update-head";
    head.innerHTML = "<span class='update-badge'>" + esc(u.version) + "</span><span class='update-date'>" + esc(u.date) + "</span>";
    card.appendChild(head);
    if (u.name) {
      const nameEl = document.createElement("div");
      nameEl.className = "update-name";
      nameEl.textContent = u.name;
      card.appendChild(nameEl);
    }
    const items = document.createElement("div");
    items.className = "update-items";
    u.items.forEach(it => {
      const row = document.createElement("div");
      row.className = "update-item";
      row.innerHTML = "<span class='update-ico'>" + svgIcon(it.icon, 18) + "</span>" +
        "<div><div class='update-title'>" + esc(it.title) + "</div><div class='update-text'>" + esc(it.text) + "</div></div>";
      items.appendChild(row);
    });
    card.appendChild(items);
    card.appendChild(ratingRow(u.version));
    list.appendChild(card);
  });
  renderUpdateRatings();
}

/* FAQ: короткие карточки, которые раскрываются в текстовые статьи */
function renderFaq() {
  const list = document.getElementById("faq-list");
  if (!list) return;
  list.innerHTML = "";
  FAQ.forEach(group => {
    const sec = document.createElement("section");
    sec.className = "faq-group";
    const head = document.createElement("div");
    head.className = "faq-group-title";
    head.innerHTML = "<span class='faq-group-ico'>" + svgIcon(group.icon, 14) + "</span><span>" + esc(group.title) + "</span>";
    sec.appendChild(head);

    group.items.forEach(item => {
      const card = document.createElement("article");
      card.className = "faq-card";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "faq-q";
      btn.setAttribute("aria-expanded", "false");
      btn.innerHTML = "<span class='faq-qtext'>" +
        "<span class='faq-title'>" + esc(item.q) + "</span>" +
        "<span class='faq-short'>" + esc(item.short) + "</span>" +
        "</span><span class='faq-chev'>" + svgIcon("chevron-right", 16) + "</span>";

      const body = document.createElement("div");
      body.className = "faq-body";
      const article = document.createElement("div");
      article.className = "faq-article";
      (item.text || []).forEach(p => {
        const el = document.createElement("p");
        el.textContent = p;
        article.appendChild(el);
      });
      if (item.steps && item.steps.length) {
        const ol = document.createElement("ol");
        item.steps.forEach(s => {
          const li = document.createElement("li");
          li.textContent = s;
          ol.appendChild(li);
        });
        article.appendChild(ol);
      }
      body.appendChild(article);

      btn.onclick = () => {
        const willOpen = !card.classList.contains("open");
        list.querySelectorAll(".faq-card.open").forEach(other => {
          other.classList.remove("open");
          const otherBtn = other.querySelector(".faq-q");
          if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
        });
        card.classList.toggle("open", willOpen);
        btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      };

      card.append(btn, body);
      sec.appendChild(card);
    });
    list.appendChild(sec);
  });
}

function openFaq() {
  const ov = document.getElementById("faq-overlay");
  if (!ov) return;
  renderFaq();
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  const sheet = ov.querySelector(".faq-sheet");
  if (sheet) sheet.scrollTop = 0;
  setTimeout(() => document.getElementById("faq-close").focus(), 80);
}

function closeFaq() {
  const ov = document.getElementById("faq-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}

/* Оценки обновлений: лайк/дизлайк. Голоса хранятся в updateVotes/{версия}/votes/{uid} */
let voteStats = {}, myVotes = {}, voteUnsubs = {};

const ratingKey = version => String(version).replace(/\./g, "-");

function ratingValue(version) {
  const val = myVotes[ratingKey(version)];
  return val === 1 || val === -1 ? val : 0;
}

function subscribeUpdateVotes(version) {
  if (!currentUser) return;
  const key = ratingKey(version);
  if (voteUnsubs[key]) return;
  voteUnsubs[key] = onSnapshot(collection(db, "updateVotes", key, "votes"), snap => {
    let likes = 0, dislikes = 0, mine = 0;
    snap.forEach(d => {
      const val = d.data() ? d.data().value : 0;
      if (val === 1) likes++;
      else if (val === -1) dislikes++;
      if (currentUser && d.id === currentUser.uid && (val === 1 || val === -1)) mine = val;
    });
    voteStats[key] = { likes, dislikes };
    myVotes[key] = mine;
    renderUpdateRatings();
  }, err => console.error("update votes", err));
}

function unsubscribeUpdateVotes() {
  Object.keys(voteUnsubs).forEach(key => {
    try { voteUnsubs[key](); } catch (_) {}
  });
  voteUnsubs = {};
  voteStats = {};
  myVotes = {};
  renderUpdateRatings();
}

function setUpdateRating(version, value) {
  if (!currentUser || (value !== 1 && value !== -1)) return;
  const key = ratingKey(version);
  const mine = ratingValue(version);
  const next = mine === value ? 0 : value;
  const stats = voteStats[key] || { likes: 0, dislikes: 0 };
  const likes = stats.likes - (mine === 1 ? 1 : 0) + (next === 1 ? 1 : 0);
  const dislikes = stats.dislikes - (mine === -1 ? 1 : 0) + (next === -1 ? 1 : 0);
  voteStats[key] = { likes: Math.max(0, likes), dislikes: Math.max(0, dislikes) };
  myVotes[key] = next;
  renderUpdateRatings();
  const ref = doc(db, "updateVotes", key, "votes", currentUser.uid);
  const op = next ? setDoc(ref, { value: next, updatedAt: Date.now() }, { merge: true }) : deleteDoc(ref);
  op.catch(e => {
    console.error("save rating", e);
    if (myVotes[key] === next) {
      myVotes[key] = mine;
      voteStats[key] = stats;
      renderUpdateRatings();
    }
  });
}

function ratingRow(version) {
  const row = document.createElement("div");
  row.className = "rate-row";
  row.dataset.rateVersion = version;
  row.innerHTML = "<div class='rate-actions'>" +
    "<button type='button' class='rate-btn like' data-rate='1' aria-label='Нравится'>" + svgIcon("thumbs-up", 18) + "</button>" +
    "<span class='rate-count' aria-live='polite'>0</span>" +
    "<button type='button' class='rate-btn dislike' data-rate='-1' aria-label='Не нравится'>" + svgIcon("thumbs-down", 18) + "</button>" +
    "</div>";
  return row;
}

function renderUpdateRatings() {
  document.querySelectorAll(".rate-row[data-rate-version]").forEach(row => {
    const key = ratingKey(row.dataset.rateVersion);
    const val = ratingValue(row.dataset.rateVersion);
    const stats = voteStats[key] || { likes: 0, dislikes: 0 };
    row.querySelectorAll(".rate-btn").forEach(btn => {
      const on = Number(btn.dataset.rate) === val;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const count = row.querySelector(".rate-count");
    if (count) {
      const total = stats.likes + stats.dislikes;
      count.textContent = total.toLocaleString("ru-RU");
      count.classList.toggle("pos", stats.likes > stats.dislikes);
      count.classList.toggle("neg", stats.dislikes > stats.likes);
      count.title = stats.likes + " нравится · " + stats.dislikes + " не нравится";
    }
  });
}

document.addEventListener("click", e => {
  const btn = e.target.closest(".rate-btn[data-rate]");
  if (!btn) return;
  const row = btn.closest(".rate-row[data-rate-version]");
  if (!row) return;
  setUpdateRating(row.dataset.rateVersion, Number(btn.dataset.rate));
});

(function initWhatsNewRating() {
  const box = document.getElementById("whats-new-rate");
  if (!box) return;
  box.appendChild(ratingRow(APP_VERSION));
  renderUpdateRatings();
})();

function opRow(d, withDelete) {
  const dt = new Date(d.createdAt);
  const dateStr = dt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + ", " +
    dt.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  const accMeta = { card: ["credit-card", "Карта"], cash: ["banknote", "Наличка"], savings: ["piggy-bank", "Копилка"] }[d.account || "card"] || ["credit-card", "Карта"];
  const badge = "<span class='badge'>" + svgIcon(accMeta[0], 12) + accMeta[1] + "</span>";
  const color = d.categoryColor || "#64748b";
  const iconName = resolveIconName(d.categoryIcon);
  const del = withDelete ? "<button class='del' aria-label='Удалить'>" + svgIcon("trash-2", 14) + "</button>" : "";
  const row = document.createElement("div");
  row.className = "item" + (withDelete ? "" : " item-click");
  row.innerHTML = "<div class='item-main'><div class='item-left'><span class='cat-ico sm' style='background:" + color + "22;color:" + color + "'>" + svgIcon(iconName, 16) + "</span>" +
    "<div><div class='cat'>" + esc(d.category) + badge + "</div><div class='date'>" + dateStr + "</div></div></div>" +
    "<div style='display:flex;align-items:center;'><span class='" + (d.type === "income" ? "inc" : "exp") + "'>" +
    (d.type === "income" ? "+" : "-") + fmt(d.amount) + "</span>" + del + "</div></div>" +
    (d.note ? "<div class='item-note'>" + esc(d.note) + "</div>" : "");
  if (withDelete) {
    row.querySelector(".del").onclick = (e) => {
      e.stopPropagation();
      deleteDoc(doc(getCol(), d.id));
    };
  } else {
    row.onclick = openOps;
  }
  return row;
}

async function seedCategories() {
  if (localStorage.getItem("catsSeeded:" + currentUser.uid)) return;
  const batch = writeBatch(db);
  const base = Date.now();
  DEFAULT_CATS.forEach((c, i) => {
    const ref = doc(getCatCol());
    batch.set(ref, { ...c, parentId: null, createdAt: base + i });
  });
  try {
    await batch.commit();
    localStorage.setItem("catsSeeded:" + currentUser.uid, "1");
  } catch (e) { console.error("seed categories", e); }
}

function sortedCats(list) {
  return list.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

function renderCatList() {
  const listEl = document.getElementById("cat-list");
  listEl.innerHTML = "";
  const items = categories.filter(c => c.type === catType);
  const roots = sortedCats(items.filter(c => !c.parentId));
  if (!roots.length) listEl.innerHTML = "<div class='empty'>Категорий пока нет</div>";
  roots.forEach(r => {
    listEl.appendChild(catRow(r, false));
    sortedCats(items.filter(c => c.parentId === r.id)).forEach(k => listEl.appendChild(catRow(k, true)));
  });
}

function catRow(c, isSub) {
  const row = document.createElement("div");
  row.className = "cat-row" + (isSub ? " cat-sub" : "");
  const ico = document.createElement("span");
  ico.className = "cat-ico";
  ico.style.background = (c.color || "#64748b") + "22";
  ico.style.color = c.color || "#64748b";
  ico.innerHTML = svgIcon(resolveIconName(c.icon), 18);
  const name = document.createElement("span");
  name.className = "cat-name";
  name.textContent = (isSub ? "↳ " : "") + c.name;
  const del = document.createElement("button");
  del.className = "cat-del";
  del.innerHTML = svgIcon("trash-2", 15);
  del.onclick = (e) => { e.stopPropagation(); removeCategory(c); };
  row.appendChild(ico);
  row.appendChild(name);
  row.appendChild(del);
  row.onclick = () => openCatForm(c);
  return row;
}

async function removeCategory(c) {
  const kids = categories.filter(x => x.parentId === c.id);
  const msg = "Удалить категорию «" + c.name + "»" + (kids.length ? " вместе с подкатегориями (" + kids.length + ")" : "") + "?";
  if (!confirm(msg)) return;
  const batch = writeBatch(db);
  kids.forEach(k => batch.delete(doc(getCatCol(), k.id)));
  batch.delete(doc(getCatCol(), c.id));
  try { await batch.commit(); } catch (e) { alert("Ошибка удаления: " + e.message); }
}

function openCatForm(c) {
  const editing = !!c;
  document.getElementById("cat-edit-id").value = editing ? c.id : "";
  document.getElementById("cat-name").value = editing ? c.name : "";
  document.getElementById("cat-form").style.display = "block";
  selectedIcon = editing ? resolveIconName(c.icon) : (catType === "income" ? "wallet" : "shopping-cart");
  selectedColor = editing ? (c.color || "#22c55e") : "#22c55e";
  if (selectedIcon === AGE18_ICON) selectedColor = AGE18_COLOR;
  const parentSel = document.getElementById("cat-parent");
  parentSel.innerHTML = "";
  const none = document.createElement("option");
  none.value = "";
  none.textContent = "Без родителя (основная категория)";
  parentSel.appendChild(none);
  const hasKids = editing && categories.some(x => x.parentId === c.id);
  sortedCats(categories.filter(x => x.type === catType && !x.parentId && (!editing || x.id !== c.id))).forEach(r => {
    const o = document.createElement("option");
    o.value = r.id;
    o.textContent = "↳ " + r.icon + " " + r.name;
    parentSel.appendChild(o);
  });
  parentSel.value = editing && c.parentId ? c.parentId : "";
  parentSel.disabled = hasKids;
  buildIconPicker();
  buildColorPicker();
  document.getElementById("cat-name").focus();
  document.getElementById("cat-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function buildIconPicker() {
  const grid = document.getElementById("cat-icons");
  grid.innerHTML = "";
  const names = [AGE18_ICON, ...ICONS.filter(name => name !== AGE18_ICON)];
  names.forEach(name => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon-btn" + (name === selectedIcon ? " sel" : "");
    b.title = name === AGE18_ICON ? "18+" : name;
    b.innerHTML = svgIcon(name, 20);
    b.onclick = () => {
      const prevIcon = selectedIcon;
      selectedIcon = name;
      if (name === AGE18_ICON) selectedColor = AGE18_COLOR;
      else if (prevIcon === AGE18_ICON && selectedColor === AGE18_COLOR) selectedColor = "#22c55e";
      buildIconPicker();
      buildColorPicker();
    };
    grid.appendChild(b);
  });
}

function buildColorPicker() {
  const row = document.getElementById("cat-colors");
  const lockNote = document.getElementById("cat-color-lock");
  row.innerHTML = "";
  row.classList.toggle("locked", selectedIcon === AGE18_ICON);
  if (lockNote) lockNote.style.display = selectedIcon === AGE18_ICON ? "block" : "none";

  if (selectedIcon === AGE18_ICON) {
    selectedColor = AGE18_COLOR;
    const b = document.createElement("span");
    b.className = "color-btn sel";
    b.style.background = AGE18_COLOR;
    b.title = "Красный — фиксированный цвет";
    row.appendChild(b);
    return;
  }

  COLORS.forEach(col => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "color-btn" + (col === selectedColor ? " sel" : "");
    b.dataset.color = col;
    b.style.background = col;
    b.onclick = () => { selectedColor = col; buildColorPicker(); };
    row.appendChild(b);
  });

  const isCustom = !COLORS.includes(selectedColor);
  const custom = document.createElement("label");
  custom.className = "color-btn custom" + (isCustom ? " sel" : "");
  custom.title = "Свой цвет";
  custom.setAttribute("aria-label", "Свой цвет");
  if (isCustom) custom.style.background = selectedColor;

  const input = document.createElement("input");
  input.type = "color";
  input.value = selectedColor;
  input.setAttribute("aria-label", "Выбрать свой цвет");
  input.addEventListener("input", () => {
    selectedColor = input.value;
    custom.style.background = selectedColor;
    row.querySelectorAll(".color-btn[data-color]").forEach(b => {
      b.classList.toggle("sel", b.dataset.color === selectedColor);
    });
    custom.classList.toggle("sel", !COLORS.includes(selectedColor));
  });
  custom.appendChild(input);
  row.appendChild(custom);
}

function hideCatForm() {
  document.getElementById("cat-form").style.display = "none";
  document.getElementById("cat-edit-id").value = "";
  document.getElementById("cat-name").value = "";
}

document.getElementById("cat-save").onclick = async () => {
  if (!currentUser) return;
  const name = document.getElementById("cat-name").value.trim();
  if (!name) return alert("Введите название категории");
  const parentId = document.getElementById("cat-parent").value || null;
  const editId = document.getElementById("cat-edit-id").value;
  const color = selectedIcon === AGE18_ICON ? AGE18_COLOR : selectedColor;
  const data = { name, type: catType, icon: selectedIcon, color, parentId };
  try {
    if (editId) await updateDoc(doc(getCatCol(), editId), data);
    else await addDoc(getCatCol(), { ...data, createdAt: Date.now() });
    hideCatForm();
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
};

document.getElementById("cat-cancel").onclick = hideCatForm;
document.getElementById("cat-add-toggle").onclick = () => {
  if (document.getElementById("cat-form").style.display === "block") hideCatForm();
  else openCatForm(null);
};

document.getElementById("menu-cats").onclick = () => {
  document.getElementById("cat-overlay").style.display = "flex";
  renderCatList();
  hideCatForm();
};
document.getElementById("cat-close").onclick = () => { document.getElementById("cat-overlay").style.display = "none"; };
document.getElementById("cat-overlay").onclick = (e) => {
  if (e.target.id === "cat-overlay") document.getElementById("cat-overlay").style.display = "none";
};

document.querySelectorAll("#cat-type-tabs .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll("#cat-type-tabs .tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    catType = tab.dataset.catType;
    renderCatList();
    hideCatForm();
  };
});

document.getElementById("menu-settings").onclick = () => {
  updateSyncUI();
  updateAdminUI();
  renderHomeSectionsSettings();
  applyHomeSections();
  loadNotificationSettings();
  updateSettingsSummaries();
  document.getElementById("settings-overlay").style.display = "flex";
};

let updatesReturn = "profile";

function openUpdates(returnTo) {
  updatesReturn = returnTo || "profile";
  ["app-view", "profile-view", "ops-view", "calendar-view"].forEach(id => {
    document.getElementById(id).style.display = "none";
  });
  document.getElementById("settings-overlay").style.display = "none";
  document.getElementById("updates-view").style.display = "block";
  renderUpdates();
  window.scrollTo(0, 0);
}

function closeUpdates() {
  document.getElementById("updates-view").style.display = "none";
  if (updatesReturn === "app") {
    document.getElementById("app-view").style.display = "block";
  } else {
    document.getElementById("profile-view").style.display = "block";
  }
  window.scrollTo(0, 0);
}

document.getElementById("menu-updates").onclick = () => openUpdates("profile");
document.getElementById("updates-back").onclick = closeUpdates;
document.getElementById("settings-close").onclick = () => {
  document.getElementById("settings-overlay").style.display = "none";
};
document.getElementById("settings-overlay").onclick = (e) => {
  if (e.target.id === "settings-overlay") document.getElementById("settings-overlay").style.display = "none";
};
document.querySelectorAll("#settings-overlay .set-group").forEach(group => {
  group.addEventListener("toggle", () => {
    if (!group.open) return;
    document.querySelectorAll("#settings-overlay .set-group").forEach(other => {
      if (other !== group) other.open = false;
    });
  });
});
document.getElementById("menu-faq").onclick = openFaq;
document.getElementById("faq-close").onclick = closeFaq;
document.getElementById("faq-overlay").onclick = (e) => {
  if (e.target.id === "faq-overlay") closeFaq();
};
document.getElementById("admin-close").onclick = closeAdmin;
document.getElementById("admin-overlay").onclick = (e) => {
  if (e.target.id === "admin-overlay") closeAdmin();
};
document.querySelectorAll("#theme-seg .seg-btn").forEach(b => b.onclick = () => {
  applyTheme(b.dataset.themeVal);
  if (b.dataset.themeVal === "custom") openPalette();
});
document.querySelectorAll("#palette-overlay input[type=color]").forEach(inp => {
  inp.addEventListener("input", () => {
    const key = inp.dataset.key;
    if (!key || !(key in CUSTOM_DEFAULTS) || !/^#[0-9a-f]{6}$/i.test(inp.value)) return;
    customTheme[key] = inp.value;
    if (CUSTOM_ADVANCED.includes(key)) customTouched.add(key);
    else deriveUntouched();
    saveCustomTheme();
    applyTheme("custom");
  });
});
document.getElementById("palette-reset").onclick = () => {
  customTheme = { ...CUSTOM_DEFAULTS };
  customTouched.clear();
  deriveUntouched();
  saveCustomTheme();
  applyTheme("custom");
};
document.getElementById("palette-close").onclick = closePalette;
document.getElementById("palette-done").onclick = closePalette;
document.getElementById("palette-overlay").onclick = (e) => {
  if (e.target.id === "palette-overlay") closePalette();
};
document.querySelectorAll("#gender-seg .seg-btn").forEach(b => b.onclick = () => setGender(b.dataset.gender));
document.querySelectorAll("#currency-seg .seg-btn").forEach(b => b.onclick = () => setCurrency(b.dataset.cur));
document.getElementById("export-btn").onclick = exportCsv;

function updateSyncUI() {
  const active = !!syncCode;
  document.getElementById("sync-private").style.display = active ? "none" : "block";
  document.getElementById("sync-active").style.display = active ? "block" : "none";
  if (active) document.getElementById("sync-code-label").textContent = syncCode;
}

function makeSyncCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

async function uniqueSyncCode() {
  for (let i = 0; i < 6; i++) {
    const code = makeSyncCode();
    const snap = await getDoc(doc(db, "spaces", code));
    if (!snap.exists()) return code;
  }
  throw new Error("Не удалось создать код, попробуйте ещё раз");
}

async function commitWrites(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach(op => batch.set(op.ref, op.data));
    await batch.commit();
  }
}

async function copyToSpace(code, srcCats, srcDocs, merge) {
  const catCol = collection(db, "spaces", code, "categories");
  const txCol = collection(db, "spaces", code, "transactions");
  let existing = [];
  if (merge) {
    const snap = await getDocs(catCol);
    existing = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }

  const idMap = {};
  const catOps = [];
  const addOrMatch = (c, parentId) => {
    let match = existing.find(e => e.type === c.type && e.name === c.name && (e.parentId || null) === parentId);
    if (!match) {
      const ref = doc(catCol);
      const data = {
        name: c.name, type: c.type, icon: c.icon, color: c.color,
        parentId, createdAt: c.createdAt || Date.now()
      };
      catOps.push({ ref, data });
      match = { id: ref.id, ...data };
      existing.push(match);
    }
    idMap[c.id] = match.id;
  };
  srcCats.filter(c => !c.parentId).forEach(c => addOrMatch(c, null));
  srcCats.filter(c => c.parentId).forEach(c => addOrMatch(c, idMap[c.parentId] || null));
  await commitWrites(catOps);

  const txOps = srcDocs.map(t => {
    const { id, ...data } = t;
    data.categoryId = (data.categoryId && idMap[data.categoryId]) || null;
    return { ref: doc(txCol), data };
  });
  await commitWrites(txOps);
}

function persistSyncCode(code) {
  if (!currentUser) return;
  updateDoc(doc(db, "profiles", currentUser.uid), { syncCode: code || "" }).catch(err => {
    console.error("sync profile code", err);
  });
}

function activateSyncSpace(code) {
  syncCode = code;
  if (currentUser) localStorage.setItem(syncStorageKey(currentUser.uid), code);
  persistSyncCode(code);
  subscribeData();
  updateSyncUI();
}

function deactivateSyncSpace() {
  const code = syncCode;
  syncCode = "";
  if (currentUser) {
    localStorage.removeItem(syncStorageKey(currentUser.uid));
    persistSyncCode("");
    if (code) {
      updateDoc(doc(db, "spaces", code), { members: arrayRemove(currentUser.uid) }).catch(err => {
        console.error("sync leave", err);
      });
    }
  }
  subscribeData();
  updateSyncUI();
}

async function createSyncSpace() {
  const uid = currentUser.uid;
  let cats = categories.slice();
  const docs = allDocs.slice();
  if (!cats.length) {
    cats = DEFAULT_CATS.map((c, i) => ({ ...c, id: "default-" + i, parentId: null, createdAt: Date.now() + i }));
  }
  const code = await uniqueSyncCode();
  const ref = doc(db, "spaces", code);
  await setDoc(ref, {
    code,
    ownerUid: uid,
    createdAt: Date.now(),
    members: [uid],
    imported: { [uid]: true }
  });
  try {
    await copyToSpace(code, cats, docs, false);
  } catch (e) {
    try { await deleteDoc(ref); } catch (_) {}
    throw e;
  }
  activateSyncSpace(code);
}

async function joinSyncSpace(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error("Код должен состоять из 6 символов");
  const uid = currentUser.uid;
  const ref = doc(db, "spaces", code);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Код не найден");
  const space = snap.data() || {};
  const imported = !!(space.imported && space.imported[uid]);

  if (!imported) {
    await updateDoc(ref, { members: arrayUnion(uid), ["imported." + uid]: true });
    try {
      await copyToSpace(code, categories.slice(), allDocs.slice(), true);
    } catch (e) {
      await updateDoc(ref, { members: arrayRemove(uid), ["imported." + uid]: false }).catch(() => {});
      throw e;
    }
  } else if (!(space.members || []).includes(uid)) {
    await updateDoc(ref, { members: arrayUnion(uid) });
  }
  activateSyncSpace(code);
}

async function withSyncBusy(btn, busyText, fn) {
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = busyText;
  try {
    await fn();
  } catch (e) {
    alert("Синхронизация: " + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

document.getElementById("sync-create").onclick = () => {
  if (!currentUser) return;
  withSyncBusy(document.getElementById("sync-create"), "Создаём код…", createSyncSpace);
};

document.getElementById("sync-join-btn").onclick = () => {
  if (!currentUser) return;
  withSyncBusy(document.getElementById("sync-join-btn"), "Подключаемся…", async () => {
    await joinSyncSpace(document.getElementById("sync-code-input").value);
    document.getElementById("sync-code-input").value = "";
  });
};

document.getElementById("sync-code-input").addEventListener("input", e => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
});

document.getElementById("sync-code-input").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("sync-join-btn").click();
});

document.getElementById("sync-copy").onclick = async () => {
  if (!syncCode) return;
  try {
    await navigator.clipboard.writeText(syncCode);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = syncCode;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  const btn = document.getElementById("sync-copy");
  const label = btn.textContent;
  btn.textContent = "Скопировано";
  setTimeout(() => { btn.textContent = label; }, 1500);
};

document.getElementById("sync-leave").onclick = () => {
  if (!syncCode || !currentUser) return;
  if (!confirm("Отключиться от синхронизации? Общие данные останутся у остальных участников.")) return;
  deactivateSyncSpace();
};

function subscribeData() {
  if (unsub) { unsub(); unsub = null; }
  if (unsubCats) { unsubCats(); unsubCats = null; }
  if (unsubDebts) { unsubDebts(); unsubDebts = null; }
  if (unsubProperties) { unsubProperties(); unsubProperties = null; }
  if (unsubPropertyBills) { unsubPropertyBills(); unsubPropertyBills = null; }
  if (unsubPropertyMeters) { unsubPropertyMeters(); unsubPropertyMeters = null; }
  if (unsubPropertyRequisites) { unsubPropertyRequisites(); unsubPropertyRequisites = null; }
  if (!currentUser) {
    debtDocs = [];
    propertyDocs = [];
    propertyBillDocs = [];
    propertyMeterDocs = [];
    propertyRequisiteDocs = [];
    selectedPropertyId = null;
    propertyChartMeterId = null;
    propertyRequisiteFormOpen = false;
    editingRequisiteId = null;
    closeMeterReading();
    closeMeterConfig();
    closePhoto();
    renderDebts();
    renderProperties();
    return;
  }
  allDocs = [];
  categories = [];
  fillCategorySelect();
  renderCatList();
  render();
  subscribeDebts();
  subscribePets();
  subscribeGoals();
  subscribeProperties();

  unsubCats = onSnapshot(query(getCatCol(), orderBy("createdAt", "asc")), snap => {
    categories = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (snap.empty && !syncCode) seedCategories();
    fillCategorySelect();
    renderCatList();
  }, err => console.error("categories", err));

  unsub = onSnapshot(query(getCol(), orderBy("createdAt", "desc")), snap => {
    allDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  }, err => { document.getElementById("list").innerHTML = "<div style='color:#dc2626;'>Ошибка: " + err.message + "</div>"; });
}

function makeUserId(uid) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261 >>> 0;
  for (let i = 0; i < uid.length; i++) {
    h ^= uid.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let out = "";
  for (let i = 0; i < 8; i++) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    out += chars[h % chars.length];
  }
  return "MC-" + out;
}

function fillProfileFields() {
  const name = (currentUser && currentUser.displayName) || "";
  document.getElementById("profile-name").textContent = name || "Без имени";
  document.getElementById("profile-email").textContent = currentUser ? currentUser.email : "";
  document.getElementById("profile-name-input").value = name;
  renderAvatar();
  const idEl = document.getElementById("profile-id");
  if (idEl) idEl.textContent = currentUser ? makeUserId(currentUser.uid) : "—";
}

/* Компактные карточки в профиле: «Финансовый пульс» и «В цифрах» */
const PULSE_LEVELS = [
  { min: 0, name: "Разгон" },
  { min: 3, name: "В ритме" },
  { min: 7, name: "Дисциплина" },
  { min: 14, name: "Система" },
  { min: 30, name: "Автопилот" }
];

function renderProfileStats() {
  const DAY = 86400000;
  const daySet = new Set();
  const monthSet = new Set();
  let totalInc = 0, totalExp = 0, earliest = null, biggest = 0;
  allDocs.forEach(d => {
    const amt = Number(d.amount) || 0;
    if (d.type === "income") totalInc += amt; else totalExp += amt;
    if (amt > biggest) biggest = amt;
    const ts = d.createdAt ? new Date(d.createdAt).getTime() : null;
    if (ts) {
      const dt = new Date(ts);
      daySet.add(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
      monthSet.add(dt.getFullYear() + "-" + (dt.getMonth() + 1));
      if (!earliest || ts < earliest) earliest = ts;
    }
  });

  const total = totalInc - totalExp;
  const months = monthSet.size;
  const ops = allDocs.length;

  // Серия «дней без пропусков»
  const hasDay = ts => {
    const dt = new Date(ts);
    return daySet.has(dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate());
  };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let cursor = today.getTime();
  if (!hasDay(cursor)) cursor -= DAY; // сегодня ещё можно успеть
  let streak = 0;
  while (hasDay(cursor)) { streak++; cursor -= DAY; }

  // Уровень дисциплины
  let lvlIdx = 0;
  for (let i = 0; i < PULSE_LEVELS.length; i++) if (streak >= PULSE_LEVELS[i].min) lvlIdx = i;
  const level = PULSE_LEVELS[lvlIdx];
  const next = PULSE_LEVELS[lvlIdx + 1];
  const pct = next ? Math.min(1, (streak - level.min) / (next.min - level.min)) : 1;

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText("pulse-level", ops ? level.name : "Старт");
  setText("pulse-streak", streak + " " + daysWord(streak));

  if (totalExp <= 0) {
    setText("pulse-cushion", ops ? "∞" : "—");
  } else {
    const cushion = Math.max(0, total / (totalExp / months));
    setText("pulse-cushion", cushion.toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + " мес.");
  }

  const fill = document.getElementById("pulse-bar-fill");
  if (fill) fill.style.width = Math.round((ops ? pct : 0) * 100) + "%";

  if (!ops) setText("pulse-note", "Добавьте первую операцию — и пульс запустится.");
  else if (!next) setText("pulse-note", "Месяц без пропусков — финансы на автопилоте. Так держать!");
  else {
    const left = next.min - streak;
    setText("pulse-note", "До уровня «" + next.name + "» — ещё " + left + " " + daysWord(left) + " регулярного учёта.");
  }

  setText("num-months", months ? months.toLocaleString("ru-RU") : "0");
  setText("num-ops", ops.toLocaleString("ru-RU"));
  setText("num-biggest", ops ? fmtShort(biggest) : "—");
  if (earliest) {
    const d = new Date(earliest);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    setText("num-since", d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) + (sameYear ? "" : " " + String(d.getFullYear()).slice(2)));
  } else {
    setText("num-since", "—");
  }
}

let registeredUsers = null;

function renderUsersCount() {
  const text = registeredUsers == null ? "—" : Number(registeredUsers).toLocaleString("ru-RU");
  document.querySelectorAll("[data-users-count]").forEach(el => {
    el.textContent = text;
    el.classList.remove("count-pop");
    void el.offsetWidth;
    el.classList.add("count-pop");
  });
}

function subscribeUsersCount() {
  onSnapshot(doc(db, "stats", "users"), snap => {
    registeredUsers = snap.exists() ? Number(snap.data().count) || 0 : 0;
    renderUsersCount();
  }, err => {
    console.error("users count", err);
    registeredUsers = null;
    renderUsersCount();
  });
}

async function registerUserProfile(user) {
  const now = Date.now();
  const publicId = makeUserId(user.uid);
  const name = String(user.displayName || (user.email ? user.email.split("@")[0] : "") || "Без имени").slice(0, 60);
  try {
    await runTransaction(db, async tx => {
      const profRef = doc(db, "profiles", user.uid);
      const prof = await tx.get(profRef);
      if (prof.exists()) {
        tx.set(profRef, { publicId, name, lastSeen: now }, { merge: true });
        return;
      }
      const statRef = doc(db, "stats", "users");
      const stat = await tx.get(statRef);
      const current = stat.exists() ? Number(stat.data().count) || 0 : 0;
      tx.set(profRef, { publicId, name, createdAt: now, lastSeen: now, totalTime: 0 });
      tx.set(statRef, { count: current + 1, updatedAt: now }, { merge: true });
    });
    if (syncCode) persistSyncCode(syncCode);
    return true;
  } catch (e) {
    console.error("register profile", e);
    return false;
  }
}

function currentProfileRef() {
  return currentUser ? doc(db, "profiles", currentUser.uid) : null;
}

function computeBalances() {
  const sums = { card: 0, cash: 0, savings: 0 };
  allDocs.forEach(d => {
    const acc = sums[d.account] !== undefined ? d.account : "card";
    sums[acc] += (d.type === "income" ? 1 : -1) * (Number(d.amount) || 0);
  });
  const round = n => Math.round(n * 100) / 100;
  const card = round(sums.card), cash = round(sums.cash), savings = round(sums.savings);
  return { card, cash, savings, total: round(card + cash + savings) };
}

/* Публикуем баланс в профиль, чтобы админка могла видеть его у любого пользователя */
function publishBalance(force) {
  const ref = currentProfileRef();
  if (!ref) return;
  const balances = computeBalances();
  const key = JSON.stringify(balances) + "|" + currency;
  if (!force && key === lastPublishedBalances) return;
  lastPublishedBalances = key;
  updateDoc(ref, {
    balances,
    balance: balances.total,
    balanceScope: syncCode ? "space" : "personal",
    currency
  }).catch(e => {
    console.error("publish balance", e);
    lastPublishedBalances = "";
  });
}

function sendSessionTime(ms) {
  const ref = currentProfileRef();
  if (!ref || ms < 1000) return;
  updateDoc(ref, { totalTime: increment(ms), lastSeen: Date.now() }).catch(e => console.error("session time", e));
}

function markSeen() {
  const ref = currentProfileRef();
  if (ref) updateDoc(ref, { lastSeen: Date.now() }).catch(() => {});
}

function startSessionTracking() {
  stopSessionTracking();
  activeSince = document.visibilityState === "visible" ? Date.now() : 0;
  sessionTimer = setInterval(() => {
    if (!currentUser) return;
    if (document.visibilityState !== "visible") { activeSince = 0; return; }
    const now = Date.now();
    if (!activeSince) activeSince = now;
    const elapsed = now - activeSince;
    activeSince = now;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  }, 30000);
  markSeen();
}

function stopSessionTracking() {
  if (sessionTimer) { clearInterval(sessionTimer); sessionTimer = null; }
  if (activeSince && document.visibilityState === "visible") {
    const elapsed = Date.now() - activeSince;
    activeSince = 0;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  } else {
    activeSince = 0;
  }
}

document.addEventListener("visibilitychange", () => {
  if (!currentUser) return;
  if (document.visibilityState === "visible") {
    activeSince = Date.now();
    markSeen();
  } else if (activeSince) {
    const elapsed = Date.now() - activeSince;
    activeSince = 0;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  }
});

window.addEventListener("pagehide", () => {
  if (activeSince && currentUser) {
    const elapsed = Date.now() - activeSince;
    activeSince = 0;
    if (elapsed >= 1000) sendSessionTime(elapsed);
  }
});

function isAdminUser() {
  return !!currentUser && makeUserId(currentUser.uid) === ADMIN_PUBLIC_ID;
}

function updateAdminUI() {
  const shield = document.getElementById("admin-shield-btn");
  if (shield) shield.style.display = isAdminUser() ? "flex" : "none";
  updateSuggestionBadges();
}

function userWord(n) {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "пользователь";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "пользователя";
  return "пользователей";
}

function formatDuration(ms) {
  const totalMin = Math.floor((Number(ms) || 0) / 60000);
  if (totalMin < 1) return "0 мин";
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  if (h && m) return h + " ч " + m + " мин";
  if (h) return h + " ч";
  return m + " мин";
}

function presenceText(lastSeen) {
  if (!lastSeen) return "не заходил";
  const diff = Date.now() - lastSeen;
  if (diff < 90000) return "онлайн";
  if (diff < 3600000) return Math.max(1, Math.round(diff / 60000)) + " мин назад";
  if (diff < 86400000) return Math.round(diff / 3600000) + " ч назад";
  return new Date(lastSeen).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

function loadAdminSpaces(users) {
  const codes = [...new Set(users
    .map(u => String(u.syncCode || "").trim().toUpperCase())
    .filter(c => /^[A-Z0-9]{6}$/.test(c)))];
  const missing = codes.filter(code => !(code in adminSpaces));
  if (!missing.length) return;
  missing.forEach(code => { adminSpaces[code] = null; });
  Promise.all(missing.map(async code => {
    try {
      const snap = await getDoc(doc(db, "spaces", code));
      adminSpaces[code] = snap.exists() ? { id: code, ...snap.data() } : false;
    } catch (e) {
      console.warn("admin space", code, e);
      adminSpaces[code] = false;
    }
  })).then(() => renderAdmin());
}

function adminPeerAccounts(u) {
  const map = new Map();
  const addProfile = id => {
    if (!id || id === u.id || map.has(id)) return;
    const profile = adminProfiles.find(p => p.id === id);
    map.set(id, profile || { id, name: "Аккаунт " + String(id).slice(0, 6), publicId: "" });
  };
  const code = String(u.syncCode || "").trim().toUpperCase();
  if (code) {
    adminProfiles.forEach(p => {
      if (String(p.syncCode || "").trim().toUpperCase() === code) addProfile(p.id);
    });
  }
  Object.values(adminSpaces).forEach(space => {
    if (!space || !Array.isArray(space.members)) return;
    if (space.members.length < 2 || !space.members.includes(u.id)) return;
    space.members.forEach(addProfile);
  });
  return [...map.values()];
}

function renderAdmin() {
  const users = adminProfiles.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const now = Date.now();
  const online = users.filter(u => u.lastSeen && now - u.lastSeen < 90000).length;
  const totalTime = users.reduce((s, u) => s + (Number(u.totalTime) || 0), 0);
  const set = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  set("admin-users-total", users.length.toLocaleString("ru-RU"));
  set("admin-online", online.toLocaleString("ru-RU"));
  set("admin-total-time", formatDuration(totalTime));
  set("admin-avg-time", users.length ? formatDuration(totalTime / users.length) : "—");
  set("admin-count-label", users.length ? users.length + " " + userWord(users.length) : "");

  const list = document.getElementById("admin-users-list");
  if (!list) return;
  if (!users.length) {
    list.innerHTML = "<div class='admin-empty'>Пользователей пока нет.</div>";
    return;
  }
  list.innerHTML = "";
  users.forEach(u => {
    const name = u.name || "Без имени";
    const initials = name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "?";
    const isOnline = u.lastSeen && now - u.lastSeen < 90000;
    const created = u.createdAt
      ? new Date(u.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" })
      : "—";
    const isOpen = adminOpenUser === u.id;
    const peers = adminPeerAccounts(u);
    const isSynced = peers.length > 0;
    const peerNames = peers.map(p => p.name || "Без имени");
    const peerTitle = peers.map(p => (p.name || "Без имени") + (p.publicId ? " · " + p.publicId : "")).join(", ");
    const peerLabel = peers.map(p => (p.name || "Без имени") + (p.publicId ? " (" + p.publicId + ")" : "")).join(", ");

    const item = document.createElement("div");
    item.className = "admin-item" + (isOpen ? " open" : "") + (isSynced ? " synced" : "");

    const row = document.createElement("div");
    row.className = "admin-user" + (isSynced ? " synced" : "");
    row.tabIndex = 0;
    row.setAttribute("role", "button");
    row.setAttribute("aria-expanded", isOpen ? "true" : "false");
    row.setAttribute("aria-label", name + (isSynced ? " — синхронизация с " + peerLabel : "") + " — показать баланс");
    row.innerHTML = "<div class='admin-avatar'>" + esc(initials) + "</div>" +
      "<div class='admin-user-main'><div class='admin-name'><span>" + esc(name) + "</span>" +
      "<i class='admin-dot" + (isOnline ? " online" : "") + "'></i></div>" +
      "<div class='admin-id'>" + esc(u.publicId || "—") + "</div>" +
      "<div class='admin-meta'>Регистрация: " + esc(created) + " · " + esc(presenceText(u.lastSeen)) + "</div>" +
      (isSynced
        ? "<div class='admin-sync-with' title='" + esc(peerTitle) + "'>Синхронизация с <b>" +
          esc(peerLabel) + "</b></div>"
        : "") + "</div>" +
      "<div class='admin-time'><div class='admin-time-val'>" + formatDuration(u.totalTime) + "</div>" +
      "<div class='admin-time-sub'>в приложении</div></div>" +
      "<span class='admin-caret'>" + svgIcon("chevron-right", 14) + "</span>";
    item.appendChild(row);

    if (isOpen) {
      const info = adminBalanceInfo(u);
      const box = document.createElement("div");
      box.className = "admin-balance";
      if (info.total == null) {
        box.innerHTML = "<div class='admin-balance-top'><span class='admin-balance-label'>Общий баланс</span>" +
          "<span class='admin-balance-none'>нет данных</span></div>";
      } else {
        box.innerHTML = "<div class='admin-balance-top'><span class='admin-balance-label'>Общий баланс</span>" +
          "<span class='admin-balance-total" + (info.total < 0 ? " neg" : "") + "'>" +
          esc(fmtCompact(info.total, info.cur)) + "</span></div>" +
          (info.parts
            ? "<div class='admin-balance-parts'>" +
              "<span>Карта <b>" + esc(fmtCompact(info.parts.card, info.cur)) + "</b></span>" +
              "<span>Наличные <b>" + esc(fmtCompact(info.parts.cash, info.cur)) + "</b></span>" +
              "<span>Копилка <b>" + esc(fmtCompact(info.parts.savings, info.cur)) + "</b></span>" +
              "</div>"
            : "");
      }
      item.appendChild(box);
    }

    const toggle = () => {
      adminOpenUser = adminOpenUser === u.id ? null : u.id;
      renderAdmin();
    };
    row.addEventListener("click", toggle);
    row.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    });

    list.appendChild(item);
  });
}

function adminBalanceInfo(u) {
  const cur = u.currency || currency;
  const num = v => Number(v) || 0;
  const b = u.balances && typeof u.balances === "object" ? u.balances : null;
  if (b) {
    const card = num(b.card), cash = num(b.cash), savings = num(b.savings);
    return {
      cur,
      total: b.total != null ? num(b.total) : card + cash + savings,
      parts: { card, cash, savings }
    };
  }
  if (u.balance != null && Number.isFinite(Number(u.balance))) {
    return { cur, total: Number(u.balance), parts: null };
  }
  return { cur, total: null, parts: null };
}

function openAdmin() {
  if (!isAdminUser()) return;
  document.getElementById("settings-overlay").style.display = "none";
  const ov = document.getElementById("admin-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  renderAdmin();
  if (unsubAdmin) { unsubAdmin(); unsubAdmin = null; }
  unsubAdmin = onSnapshot(query(collection(db, "profiles"), orderBy("createdAt", "desc")), snap => {
    adminProfiles = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    loadAdminSpaces(adminProfiles);
    renderAdmin();
  }, err => {
    console.error("admin profiles", err);
    const list = document.getElementById("admin-users-list");
    if (list) list.innerHTML = "<div class='admin-empty'>Не удалось загрузить пользователей.<br>Проверьте правила Firestore.</div>";
  });
  if (unsubAdminSpaces) { unsubAdminSpaces(); unsubAdminSpaces = null; }
  unsubAdminSpaces = onSnapshot(collection(db, "spaces"), snap => {
    const map = {};
    snap.docs.forEach(d => { map[d.id] = { id: d.id, ...d.data() }; });
    adminSpaces = map;
    renderAdmin();
  }, err => {
    console.warn("admin spaces list is unavailable", err);
  });
}

function closeAdmin() {
  const ov = document.getElementById("admin-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
  adminOpenUser = null;
  if (unsubAdmin) { unsubAdmin(); unsubAdmin = null; }
  if (unsubAdminSpaces) { unsubAdminSpaces(); unsubAdminSpaces = null; }
  adminSpaces = {};
}

document.getElementById("profile-btn").onclick = () => {
  document.getElementById("app-view").style.display = "none";
  document.getElementById("profile-view").style.display = "block";
  fillProfileFields();
  window.scrollTo(0, 0);
};

const adminShieldBtn = document.getElementById("admin-shield-btn");
if (adminShieldBtn) adminShieldBtn.onclick = openAdmin;

const hideAmountsBtn = document.getElementById("hide-amounts-btn");
function syncHideAmountsBtn() {
  if (!hideAmountsBtn) return;
  const name = amountsHidden ? "eye-off" : "eye";
  const span = hideAmountsBtn.querySelector("[data-icon]");
  if (span) {
    span.dataset.icon = name;
    span.innerHTML = svgIcon(name, 16);
  } else {
    hideAmountsBtn.innerHTML = svgIcon(name, 16);
  }
  hideAmountsBtn.classList.toggle("active", amountsHidden);
  const label = amountsHidden ? "Показать суммы" : "Скрыть суммы";
  hideAmountsBtn.title = label;
  hideAmountsBtn.setAttribute("aria-label", label);
}
if (hideAmountsBtn) {
  hideAmountsBtn.onclick = () => {
    amountsHidden = !amountsHidden;
    localStorage.setItem("hideAmounts", amountsHidden ? "1" : "0");
    syncHideAmountsBtn();
    render();
  };
  syncHideAmountsBtn();
}

function updateBellBadge() {
  const bell = document.getElementById("notify-bell-btn");
  if (bell) bell.classList.toggle("has-badge", localStorage.getItem("whatsNewSeen") !== WHATS_NEW_VERSION);
}
const notifyBellBtn = document.getElementById("notify-bell-btn");
if (notifyBellBtn) {
  notifyBellBtn.onclick = () => {
    localStorage.setItem("whatsNewSeen", WHATS_NEW_VERSION);
    updateBellBadge();
    openUpdates("app");
  };
  updateBellBadge();
}

document.getElementById("profile-back").onclick = () => {
  document.getElementById("profile-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
};

document.getElementById("profile-avatar").onclick = openProfileEdit;
document.getElementById("profile-edit-close").onclick = closeProfileEdit;
document.getElementById("profile-edit-overlay").onclick = (e) => {
  if (e.target.id === "profile-edit-overlay") closeProfileEdit();
};

document.getElementById("profile-save").onclick = async () => {
  if (!currentUser) return;
  const name = document.getElementById("profile-name-input").value.trim().slice(0, 50);
  if (chosenAvatar) saveAvatar(chosenAvatar);
  try {
    await updateProfile(currentUser, { displayName: name || null });
    updateDoc(doc(db, "profiles", currentUser.uid), { name: name || "Без имени", avatar: currentAvatarId() }).catch(() => {});
    fillProfileFields();
    closeProfileEdit();
  } catch (e) { alert("Ошибка сохранения имени: " + e.message); }
};

document.getElementById("profile-name-input").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("profile-save").click();
});

document.getElementById("copy-user-id").onclick = async () => {
  if (!currentUser) return;
  const id = makeUserId(currentUser.uid);
  try {
    await navigator.clipboard.writeText(id);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = id;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  const icon = document.querySelector("#copy-user-id .profile-id-copy");
  if (icon) {
    icon.innerHTML = svgIcon("check", 14);
    setTimeout(() => { icon.innerHTML = svgIcon("copy", 14); }, 1500);
  }
};

document.getElementById("cal-back").onclick = () => {
  document.getElementById("calendar-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
};

function syncAnaUI() {
  document.querySelectorAll("#ana-period .tab").forEach(t => t.classList.toggle("active", t.dataset.anaPeriod === anaPeriod));
  document.querySelectorAll("#ana-accounts .ana-chip").forEach(b => b.classList.toggle("sel", b.dataset.anaAcc === anaAccount));
}

function openAnalytics() {
  anaAccount = currentTab === "all" ? "all" : currentTab;
  syncAnaUI();
  ["app-view", "profile-view", "ops-view", "calendar-view", "updates-view"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
  document.getElementById("analytics-view").style.display = "block";
  renderAnalytics();
  window.scrollTo(0, 0);
}

document.getElementById("open-analytics").onclick = openAnalytics;

document.getElementById("ana-back").onclick = () => {
  document.getElementById("analytics-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
  window.scrollTo(0, 0);
};

document.querySelectorAll("#ana-period .tab").forEach(tab => {
  tab.onclick = () => {
    anaPeriod = tab.dataset.anaPeriod;
    syncAnaUI();
    renderAnalytics();
  };
});

document.querySelectorAll("#ana-accounts .ana-chip").forEach(chip => {
  chip.onclick = () => {
    anaAccount = chip.dataset.anaAcc;
    syncAnaUI();
    renderAnalytics();
  };
});

function openOps() {
  document.getElementById("app-view").style.display = "none";
  document.getElementById("profile-view").style.display = "none";
  document.getElementById("ops-view").style.display = "block";
  renderList();
  window.scrollTo(0, 0);
}

document.getElementById("open-ops").onclick = openOps;

document.getElementById("ops-back").onclick = () => {
  document.getElementById("ops-view").style.display = "none";
  document.getElementById("app-view").style.display = "block";
};

document.querySelectorAll("#ops-filter .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll("#ops-filter .tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    opsFilter = tab.dataset.ops;
    renderList();
  };
});

document.querySelectorAll("#ops-type-filter .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll("#ops-type-filter .tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    opsType = tab.dataset.opsType;
    renderList();
  };
});

function exportCsv() {
  const accName = { card: "Карта", cash: "Наличка", savings: "Копилка" };
  const rows = [["Дата", "Тип", "Счёт", "Категория", "Комментарий", "Сумма"]];
  allDocs.forEach(d => {
    rows.push([
      new Date(d.createdAt).toLocaleString("ru-RU"),
      d.type === "income" ? "Приход" : "Расход",
      accName[d.account] || "Карта",
      d.category || "",
      d.note || "",
      d.amount.toFixed(2)
    ]);
  });
  const csv = "\uFEFF" + rows.map(r => r.map(v => "\"" + String(v).replace(/"/g, '""') + "\"").join(";")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "finance-" + new Date().toISOString().slice(0, 10) + ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

onAuthStateChanged(auth, user => {
  if (currentUser && (!user || user.uid !== currentUser.uid)) stopSessionTracking();
  currentUser = user;
  if (unsub) { unsub(); unsub = null; }
  if (unsubCats) { unsubCats(); unsubCats = null; }
  if (unsubStash) { unsubStash(); unsubStash = null; }
  if (unsubDebts) { unsubDebts(); unsubDebts = null; }
  if (unsubPets) { unsubPets(); unsubPets = null; }
  if (unsubPetEvents) { unsubPetEvents(); unsubPetEvents = null; }
  if (unsubPetVisits) { unsubPetVisits(); unsubPetVisits = null; }
  if (unsubAdmin) { unsubAdmin(); unsubAdmin = null; }
  if (unsubAdminSpaces) { unsubAdminSpaces(); unsubAdminSpaces = null; }
  if (unsubSuggestions) { unsubSuggestions(); unsubSuggestions = null; }
  if (unsubGoals) { unsubGoals(); unsubGoals = null; }
  if (unsubProperties) { unsubProperties(); unsubProperties = null; }
  if (unsubPropertyBills) { unsubPropertyBills(); unsubPropertyBills = null; }
  if (unsubPropertyMeters) { unsubPropertyMeters(); unsubPropertyMeters = null; }
  if (unsubPropertyRequisites) { unsubPropertyRequisites(); unsubPropertyRequisites = null; }
  stashDocs = [];
  debtDocs = [];
  goalDocs = [];
  propertyDocs = [];
  propertyBillDocs = [];
  propertyMeterDocs = [];
  propertyRequisiteDocs = [];
  selectedPropertyId = null;
  propertyAdding = false;
  editingPropertyId = null;
  propertyBillFormOpen = false;
  editingBillId = null;
  propertyRequisiteFormOpen = false;
  editingRequisiteId = null;
  propertyChartMeterId = null;
  stopMeterTorch();
  meterConfigOpen = false;
  editingMeterId = null;
  meterFormOpen = false;
  meterFormMeterId = null;
  editingMeterBillId = null;
  meterPhotoData = "";
  petDocs = [];
  petEventDocs = [];
  petVisitDocs = [];
  selectedPetId = null;
  editingPetId = null;
  petAdding = false;
  adminProfiles = [];
  adminSpaces = {};
  adminOpenUser = null;
  lastPublishedBalances = "";
  suggestionDocs = [];
  suggestionsLive = false;
  suggestionsError = "";
  sgEditingId = null;
  sgDrafts = {};
  clearTimeout(sgToastTimer);
  clearTimeout(sgToastHideTimer);
  hideSuggestionToast();
  unsubscribeUpdateVotes();
  const stashOv = document.getElementById("stash-overlay");
  if (stashOv) stashOv.style.display = "none";
  const debtsOv = document.getElementById("debts-overlay");
  if (debtsOv) debtsOv.style.display = "none";
  const goalsOv = document.getElementById("goals-overlay");
  if (goalsOv) goalsOv.style.display = "none";
  const propertyOv = document.getElementById("property-overlay");
  if (propertyOv) propertyOv.style.display = "none";
  const meterOv = document.getElementById("meter-overlay");
  if (meterOv) meterOv.style.display = "none";
  const readingOv = document.getElementById("reading-overlay");
  if (readingOv) readingOv.style.display = "none";
  const photoOv = document.getElementById("photo-overlay");
  if (photoOv) photoOv.style.display = "none";
  const petsOv = document.getElementById("pets-overlay");
  if (petsOv) petsOv.style.display = "none";
  const adminOv = document.getElementById("admin-overlay");
  if (adminOv) adminOv.style.display = "none";
  const paletteOv = document.getElementById("palette-overlay");
  if (paletteOv) paletteOv.style.display = "none";
  const suggestionsOv = document.getElementById("suggestions-overlay");
  if (suggestionsOv) suggestionsOv.style.display = "none";
  document.body.classList.remove("sheet-open");
  updateAdminUI();
  if (user) {
    document.getElementById("auth-view").style.display = "none";
    document.getElementById("app-view").style.display = "block";
    avatarId = localStorage.getItem(avatarStorageKey(user.uid)) || "";
    fillProfileFields();
    syncAvatarFromProfile(user);
    document.getElementById("cat-overlay").style.display = "none";

    syncCode = localStorage.getItem(syncStorageKey(user.uid)) || "";
    updateSyncUI();
    if (syncCode) {
      const cachedCode = syncCode;
      getDoc(doc(db, "spaces", cachedCode)).then(snap => {
        if (!snap.exists() && syncCode === cachedCode) {
          syncCode = "";
          localStorage.removeItem(syncStorageKey(user.uid));
          updateSyncUI();
          subscribeData();
        }
      }).catch(() => {});
    }
    subscribeData();
    subscribeSuggestions();
    loadNotificationSettings();
    UPDATES.forEach(u => subscribeUpdateVotes(u.version));
    registerUserProfile(user).then(ok => {
      if (!ok) return;
      startSessionTracking();
      publishBalance(true);
    });
    setTimeout(maybeShowWhatsNew, 500);
  } else {
    syncCode = "";
    avatarId = "";
    notifPrefs = NOTIF_DEFAULTS();
    document.getElementById("auth-view").style.display = "block";
    document.getElementById("app-view").style.display = "none";
    document.getElementById("profile-view").style.display = "none";
    document.getElementById("ops-view").style.display = "none";
    document.getElementById("calendar-view").style.display = "none";
    document.getElementById("updates-view").style.display = "none";
    document.getElementById("cat-overlay").style.display = "none";
    document.getElementById("profile-edit-overlay").style.display = "none";
    document.getElementById("settings-overlay").style.display = "none";
    document.getElementById("whats-new-overlay").style.display = "none";
    document.getElementById("whats-new-overlay").classList.remove("closing");
    document.body.classList.remove("sheet-open");
    allDocs = [];
    categories = [];
    updateSyncUI();
    document.getElementById("category").innerHTML = "";
    document.getElementById("recent-list").innerHTML = "";
  }
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
