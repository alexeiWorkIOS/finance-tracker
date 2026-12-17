/**
 * MyCashᵖʳᵒ: utils/csv.
 */
import { state } from "../state/store.js";

export function exportCsv() {
  const accName = { card: "Карта", cash: "Наличка", savings: "Копилка" };
  const rows = [["Дата", "Тип", "Счёт", "Категория", "Комментарий", "Сумма"]];
  state.allDocs.forEach(d => {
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
