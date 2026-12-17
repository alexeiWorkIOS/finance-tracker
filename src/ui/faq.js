/**
 * MyCashᵖʳᵒ: ui/faq.
 */
import { FAQ } from "../config/content.js";
import { esc } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

export function renderFaq() {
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

export function openFaq() {
  const ov = document.getElementById("faq-overlay");
  if (!ov) return;
  renderFaq();
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  const sheet = ov.querySelector(".faq-sheet");
  if (sheet) sheet.scrollTop = 0;
  setTimeout(() => document.getElementById("faq-close").focus(), 80);
}

export function closeFaq() {
  const ov = document.getElementById("faq-overlay");
  if (!ov || ov.style.display !== "flex") return;
  ov.style.display = "none";
  document.body.classList.remove("sheet-open");
}
