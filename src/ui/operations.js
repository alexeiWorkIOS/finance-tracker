/**
 * MyCashᵖʳᵒ: ui/operations.
 */
import { state } from "../state/store.js";
import { renderList } from "./home.js";

export function openOps() {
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
    state.opsFilter = tab.dataset.ops;
    renderList();
  };
});

document.querySelectorAll("#ops-type-filter .tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll("#ops-type-filter .tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    state.opsType = tab.dataset.opsType;
    renderList();
  };
});
