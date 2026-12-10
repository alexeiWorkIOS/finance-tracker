
const sdkPath = "https://" + ["www", "gstatic", "com"].join(".") + "/firebasejs/10.12.0";
const { initializeApp } = await import(sdkPath + "/firebase-app.js");
const { getFirestore, collection, addDoc, onSnapshot, query, orderBy, deleteDoc, doc } = await import(sdkPath + "/firebase-firestore.js");
const { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut } = await import(sdkPath + "/firebase-auth.js");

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

let currentTab = "all", allDocs = [], currentUser = null, unsub = null;
const getCol = () => collection(db, "users", currentUser.uid, "transactions");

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

document.getElementById("logout-btn").onclick = () => signOut(auth);

function quickTopUp(acc) {
  document.getElementById("account").value = acc;
  document.getElementById("type").value = "income";
  document.getElementById("category").value = "Зарплата";
  const inp = document.getElementById("amount");
  inp.focus();
  inp.scrollIntoView({ behavior: "smooth", block: "center" });
}

document.getElementById("plus-card").onclick = () => quickTopUp("card");
document.getElementById("plus-cash").onclick = () => quickTopUp("cash");
document.getElementById("plus-savings").onclick = () => quickTopUp("savings");
document.getElementById("main-plus").onclick = () => { if (currentTab !== "all") quickTopUp(currentTab); };

document.querySelectorAll(".tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    currentTab = tab.dataset.tab;
    if (currentTab !== "all") document.getElementById("account").value = currentTab;
    render();
  };
});

document.getElementById("add-btn").onclick = async () => {
  if (!currentUser) return;
  const account = document.getElementById("account").value;
  const type = document.getElementById("type").value;
  const amount = parseFloat(document.getElementById("amount").value);
  const category = document.getElementById("category").value;
  const note = document.getElementById("note").value;
  if (!amount || amount <= 0) return alert("Введите сумму");
  try {
    await addDoc(getCol(), { account, type, amount, category, note, createdAt: Date.now() });
    document.getElementById("amount").value = "";
    document.getElementById("note").value = "";
  } catch (e) { alert("Ошибка сохранения: " + e.message); }
};

function render() {
  const totals = { card: { inc: 0, exp: 0 }, cash: { inc: 0, exp: 0 }, savings: { inc: 0, exp: 0 } };
  allDocs.forEach(d => {
    const acc = totals[d.account] ? d.account : "card";
    if (d.type === "income") totals[acc].inc += d.amount; else totals[acc].exp += d.amount;
  });
  const balanceOf = a => totals[a].inc - totals[a].exp;
  const cBal = balanceOf("card"), mBal = balanceOf("cash"), sBal = balanceOf("savings");
  document.getElementById("card-bal").textContent = cBal.toFixed(2);
  document.getElementById("cash-bal").textContent = mBal.toFixed(2);
  document.getElementById("savings-bal").textContent = sBal.toFixed(2);

  const subBals = document.getElementById("sub-bals"), mainPlus = document.getElementById("main-plus");
  const setUI = (title, bal, inc, exp, hist, showSub) => {
    document.getElementById("bal-title").textContent = title;
    document.getElementById("main-balance").textContent = bal.toFixed(2);
    document.getElementById("total-inc").textContent = inc.toFixed(2);
    document.getElementById("total-exp").textContent = exp.toFixed(2);
    document.getElementById("history-title").textContent = hist;
    subBals.style.display = showSub ? "flex" : "none";
    mainPlus.style.display = showSub ? "none" : "flex";
  };

  if (currentTab === "all") setUI("Общий баланс", cBal + mBal + sBal, totals.card.inc + totals.cash.inc + totals.savings.inc, totals.card.exp + totals.cash.exp + totals.savings.exp, "Все операции", true);
  else if (currentTab === "card") setUI("Баланс карты", cBal, totals.card.inc, totals.card.exp, "Операции по карте", false);
  else if (currentTab === "cash") setUI("Баланс наличных", mBal, totals.cash.inc, totals.cash.exp, "Операции по наличным", false);
  else setUI("Баланс копилки", sBal, totals.savings.inc, totals.savings.exp, "Операции по копилке", false);

  const filtered = allDocs.filter(d => currentTab === "all" || (d.account || "card") === currentTab);
  const listEl = document.getElementById("list");
  listEl.innerHTML = filtered.length ? "" : "<div style='color:#9ca3af;text-align:center;'>Операций пока нет</div>";

  filtered.forEach(d => {
    const dateStr = new Date(d.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
    const badge = currentTab === "all" ? "<span class='badge'>" + ({ card: "💳 Карта", cash: "💵 Наличка", savings: "🐷 Копилка" }[d.account || "card"] || "💳 Карта") + "</span>" : "";
    const note = d.note ? " (" + d.note + ")" : "";
    const row = document.createElement("div");
    row.className = "item";
    row.innerHTML = "<div><div class='cat'>" + d.category + badge + note + "</div><div class='date'>" + dateStr + "</div></div>" +
      "<div style='display:flex;align-items:center;'><span class='" + (d.type === "income" ? "inc" : "exp") + "'>" +
      (d.type === "income" ? "+" : "-") + d.amount.toFixed(2) + "</span><button class='del' data-id='" + d.id + "'>✕</button></div>";
    listEl.appendChild(row);
  });

  document.querySelectorAll(".del").forEach(b => b.onclick = () => deleteDoc(doc(db, "users", currentUser.uid, "transactions", b.dataset.id)));
}

onAuthStateChanged(auth, user => {
  currentUser = user;
  if (unsub) { unsub(); unsub = null; }
  if (user) {
    document.getElementById("auth-view").style.display = "none";
    document.getElementById("app-view").style.display = "block";
    document.getElementById("user-email").textContent = user.email;
    unsub = onSnapshot(query(getCol(), orderBy("createdAt", "desc")), snap => {
      allDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      render();
    }, err => { document.getElementById("list").innerHTML = "<div style='color:#dc2626;'>Ошибка: " + err.message + "</div>"; });
  } else {
    document.getElementById("auth-view").style.display = "block";
    document.getElementById("app-view").style.display = "none";
    allDocs = [];
  }
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");