/**
 * MyCashᵖʳᵒ: список достижений за регулярность учёта.
 * metric: streak — серия дней подряд, ops — число операций, months — число месяцев с записями.
 * frame — id рамки аватара, которую открывает достижение.
 */
export const ACHIEVEMENTS = [
  { id: "first", title: "Первая запись", desc: "Добавьте первую операцию", icon: "star", xp: 10, metric: "ops", min: 1 },
  { id: "streak3", title: "Три дня подряд", desc: "Серия 3 дня", icon: "flame", xp: 15, metric: "streak", min: 3, frame: "spark", reward: "Рамка «Искра»" },
  { id: "ops10", title: "Десятка", desc: "10 операций", icon: "receipt", xp: 20, metric: "ops", min: 10 },
  { id: "streak7", title: "Неделя в ритме", desc: "Серия 7 дней", icon: "flame", xp: 30, metric: "streak", min: 7, frame: "flame", reward: "Рамка «Пламя»" },
  { id: "ops50", title: "Полсотни", desc: "50 операций", icon: "trophy", xp: 40, metric: "ops", min: 50 },
  { id: "streak14", title: "Две недели", desc: "Серия 14 дней", icon: "flame", xp: 60, metric: "streak", min: 14, frame: "aurora", reward: "Рамка «Сияние»" },
  { id: "months3", title: "Три месяца", desc: "Записи в 3 разных месяцах", icon: "calendar-days", xp: 70, metric: "months", min: 3 },
  { id: "ops100", title: "Сотня", desc: "100 операций", icon: "trophy", xp: 80, metric: "ops", min: 100 },
  { id: "streak30", title: "Месяц на автопилоте", desc: "Серия 30 дней", icon: "award", xp: 100, metric: "streak", min: 30, frame: "legend", reward: "Рамка «Легенда»" },
  { id: "streak100", title: "Сто дней", desc: "Серия 100 дней", icon: "award", xp: 200, metric: "streak", min: 100 }
];

/* XP за одну операцию. */
export const XP_PER_OP = 2;
/* Шаг формулы уровня: до уровня N нужно (N-1)*N/2 * LEVEL_STEP XP. */
export const LEVEL_STEP = 50;
