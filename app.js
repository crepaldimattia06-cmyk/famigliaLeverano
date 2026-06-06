const STORAGE_KEY = "family-expenses-app-v1";
const legacyKeys = [
  STORAGE_KEY,
  "family-expense-dashboard-v2",
  "family-expense-dashboard-v1"
];
const defaultFamilies = ["Famiglia 1", "Famiglia 2", "Famiglia 3", "Famiglia 4"];
const formatter = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const monthFormatter = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric" });

const els = {
  monthTitle: document.getElementById("monthTitle"),
  monthPicker: document.getElementById("monthPicker"),
  monthTotal: document.getElementById("monthTotal"),
  shareAmount: document.getElementById("shareAmount"),
  confirmCount: document.getElementById("confirmCount"),
  detailsTotal: document.getElementById("detailsTotal"),
  balanceNote: document.getElementById("balanceNote"),
  familyGrid: document.getElementById("familyGrid"),
  toggleNames: document.getElementById("toggleNames"),
  closeNames: document.getElementById("closeNames"),
  namePanel: document.getElementById("namePanel"),
  nameEditor: document.getElementById("nameEditor"),
  expenseForm: document.getElementById("expenseForm"),
  expenseDate: document.getElementById("expenseDate"),
  expenseCategory: document.getElementById("expenseCategory"),
  expenseDescription: document.getElementById("expenseDescription"),
  expenseAmount: document.getElementById("expenseAmount"),
  expenseBody: document.getElementById("expenseBody"),
  resetConfirmations: document.getElementById("resetConfirmations"),
  useDetailsTotal: document.getElementById("useDetailsTotal"),
  monthHistory: document.getElementById("monthHistory"),
  exportCsv: document.getElementById("exportCsv"),
  exportJson: document.getElementById("exportJson"),
  importJsonButton: document.getElementById("importJsonButton"),
  importJson: document.getElementById("importJson"),
  installApp: document.getElementById("installApp")
};

let state = loadState();
let currentMonth = getCurrentMonthKey();
let deferredInstallPrompt = null;

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function normalizeFamilies(families) {
  return defaultFamilies.map((fallback, index) => {
    const name = families[index];
    return typeof name === "string" && name.trim() ? name.trim() : fallback;
  });
}

function normalizeMonth(record) {
  return {
    total: Number(record && record.total) || 0,
    confirmations: Array.isArray(record && record.confirmations)
      ? defaultFamilies.map((_, index) => Boolean(record.confirmations[index]))
      : [false, false, false, false],
    confirmedAt: Array.isArray(record && record.confirmedAt)
      ? defaultFamilies.map((_, index) => record.confirmedAt[index] || null)
      : [null, null, null, null],
    expenses: Array.isArray(record && record.expenses)
      ? record.expenses.map(normalizeExpense).filter(Boolean)
      : []
  };
}

function normalizeExpense(expense) {
  if (!expense) return null;
  return {
    id: Number(expense.id) || Date.now(),
    date: typeof expense.date === "string" ? expense.date : getCurrentMonthKey() + "-01",
    category: typeof expense.category === "string" ? expense.category : "Altro",
    description: typeof expense.description === "string" ? expense.description : "",
    amount: Number(expense.amount) || 0
  };
}

function loadState() {
  for (const key of legacyKeys) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && Array.isArray(saved.families) && saved.months) {
        const months = {};
        Object.keys(saved.months).forEach((monthKey) => {
          months[monthKey] = normalizeMonth(saved.months[monthKey]);
        });
        return { families: normalizeFamilies(saved.families), months };
      }
    } catch (error) {
      console.warn("Dati salvati non validi", error);
    }
  }
  return { families: [...defaultFamilies], months: {} };
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Salvataggio locale non disponibile", error);
  }
}

function ensureMonth(monthKey) {
  if (!state.months[monthKey]) {
    state.months[monthKey] = normalizeMonth({});
  }
  return state.months[monthKey];
}

function getRecord() {
  return ensureMonth(currentMonth);
}

function getMonthDate(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

function money(value) {
  return formatter.format(Number(value) || 0);
}

function getDetailsSum(record) {
  return record.expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

function setDefaultDate() {
  const today = new Date();
  const selected = getMonthDate(currentMonth);
  const isCurrentMonth = selected.getFullYear() === today.getFullYear() && selected.getMonth() === today.getMonth();
  const day = isCurrentMonth ? today.getDate() : 1;
  els.expenseDate.value = `${currentMonth}-${String(day).padStart(2, "0")}`;
}

function render() {
  const record = getRecord();
  const total = Number(record.total) || 0;
  const share = total / 4;
  const detailsSum = getDetailsSum(record);
  const confirmedCount = record.confirmations.filter(Boolean).length;

  els.monthPicker.value = currentMonth;
  els.monthTitle.textContent = monthFormatter.format(getMonthDate(currentMonth));
  els.monthTotal.value = total ? total.toFixed(2) : "";
  els.shareAmount.textContent = money(share);
  els.confirmCount.textContent = `${confirmedCount}/4`;
  els.detailsTotal.textContent = money(detailsSum);
  renderBalance(total, detailsSum);
  renderFamilies(record, share);
  renderNameEditor();
  renderExpenses(record);
  renderHistory();
  saveState();
}

function refreshCalculatedViews() {
  const record = getRecord();
  const total = Number(record.total) || 0;
  const share = total / 4;
  const detailsSum = getDetailsSum(record);
  const confirmedCount = record.confirmations.filter(Boolean).length;

  els.shareAmount.textContent = money(share);
  els.confirmCount.textContent = `${confirmedCount}/4`;
  els.detailsTotal.textContent = money(detailsSum);
  renderBalance(total, detailsSum);
  renderFamilies(record, share);
  renderHistory();
  saveState();
}

function renderBalance(total, detailsSum) {
  const difference = total - detailsSum;
  els.balanceNote.classList.toggle("warning", Math.abs(difference) >= 0.01);
  if (Math.abs(difference) < 0.01) {
    els.balanceNote.textContent = "Allineato";
  } else if (difference > 0) {
    els.balanceNote.textContent = `Differenza ${money(difference)}`;
  } else {
    els.balanceNote.textContent = `Extra ${money(Math.abs(difference))}`;
  }
}

function renderFamilies(record, share) {
  els.familyGrid.innerHTML = "";
  state.families.forEach((family, index) => {
    const confirmed = Boolean(record.confirmations[index]);
    const confirmedText = record.confirmedAt[index]
      ? new Date(record.confirmedAt[index]).toLocaleDateString("it-IT")
      : "";
    const article = document.createElement("article");
    article.className = `family-card ${confirmed ? "confirmed" : "pending"}`;
    article.innerHTML = `
      <span class="status-strip" aria-hidden="true"></span>
      <div class="family-head">
        <h3>${escapeHtml(family)}</h3>
        <span class="status-pill">${confirmed ? "Confermato" : "Da confermare"}${confirmedText ? ` - ${confirmedText}` : ""}</span>
      </div>
      <div>
        <div class="due-label">Quota</div>
        <strong class="due">${money(share)}</strong>
      </div>
      <div class="family-actions">
        <button class="${confirmed ? "secondary" : "success"}" type="button" data-confirm="${index}">
          ${confirmed ? "Annulla conferma" : "Conferma"}
        </button>
      </div>
    `;
    els.familyGrid.appendChild(article);
  });
}

function renderNameEditor() {
  els.nameEditor.innerHTML = "";
  state.families.forEach((family, index) => {
    const field = document.createElement("div");
    field.className = "field";
    field.innerHTML = `
      <label for="familyName${index}">Famiglia ${index + 1}</label>
      <input id="familyName${index}" type="text" maxlength="40" value="${escapeAttribute(family)}" data-family-name="${index}">
    `;
    els.nameEditor.appendChild(field);
  });
}

function renderExpenses(record) {
  els.expenseBody.innerHTML = "";
  if (!record.expenses.length) {
    els.expenseBody.innerHTML = '<tr><td class="empty" colspan="5">Nessun dettaglio inserito</td></tr>';
    return;
  }

  const sortedExpenses = [...record.expenses].sort((a, b) => {
    if (a.date === b.date) return b.id - a.id;
    return a.date.localeCompare(b.date);
  });

  sortedExpenses.forEach((expense) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td data-label="Data">${formatDate(expense.date)}</td>
      <td data-label="Voce">${escapeHtml(expense.category)}</td>
      <td data-label="Descrizione">${escapeHtml(expense.description || "-")}</td>
      <td data-label="Importo" class="amount">${money(expense.amount)}</td>
      <td data-label="Azione"><button class="danger delete-btn" type="button" data-delete-expense="${expense.id}">Elimina</button></td>
    `;
    els.expenseBody.appendChild(row);
  });
}

function renderHistory() {
  const monthKeys = Object.keys(state.months).sort().reverse();
  els.monthHistory.innerHTML = "";
  monthKeys.forEach((monthKey) => {
    const record = state.months[monthKey];
    const confirmedCount = record.confirmations.filter(Boolean).length;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `history-row${monthKey === currentMonth ? " active" : ""}`;
    button.dataset.month = monthKey;
    button.innerHTML = `
      <span>${monthFormatter.format(getMonthDate(monthKey))}</span>
      <strong>${money(record.total)}</strong>
      <span>${confirmedCount}/4 conferme</span>
    `;
    els.monthHistory.appendChild(button);
  });
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(`${value}T00:00:00`).toLocaleDateString("it-IT");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}

function updateTotal(value, normalizeInput = true) {
  const record = getRecord();
  record.total = Math.max(0, Number(value) || 0);
  if (normalizeInput) {
    render();
  } else {
    refreshCalculatedViews();
  }
}

function addExpense(event) {
  event.preventDefault();
  const record = getRecord();
  const amount = Number(els.expenseAmount.value);
  if (!amount || amount <= 0) return;

  record.expenses.push({
    id: Date.now(),
    date: els.expenseDate.value || `${currentMonth}-01`,
    category: els.expenseCategory.value,
    description: els.expenseDescription.value.trim(),
    amount
  });

  els.expenseDescription.value = "";
  els.expenseAmount.value = "";
  setDefaultDate();
  render();
}

function exportCsv() {
  const record = getRecord();
  const share = (Number(record.total) || 0) / 4;
  const familyLines = state.families.map((family, index) => [
    currentMonth,
    "Quota famiglia",
    family,
    share.toFixed(2),
    record.confirmations[index] ? "Confermato" : "Da confermare"
  ]);
  const expenseLines = record.expenses.map((expense) => [
    currentMonth,
    expense.category,
    expense.description || "",
    Number(expense.amount).toFixed(2),
    expense.date
  ]);
  const rows = [
    ["Mese", "Tipo/Voce", "Nome/Descrizione", "Importo", "Stato/Data"],
    ...familyLines,
    ...expenseLines
  ];
  downloadBlob(rows.map((row) => row.map(csvCell).join(";")).join("\n"), `spese-familiari-${currentMonth}.csv`, "text/csv;charset=utf-8");
}

function exportJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Spese Famiglia",
    version: 1,
    data: state
  };
  downloadBlob(JSON.stringify(payload, null, 2), "spese-famiglia-backup.json", "application/json;charset=utf-8");
}

function importJsonFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const data = parsed.data || parsed;
      if (!data || !Array.isArray(data.families) || !data.months) {
        throw new Error("Formato non valido");
      }
      const months = {};
      Object.keys(data.months).forEach((monthKey) => {
        months[monthKey] = normalizeMonth(data.months[monthKey]);
      });
      state = { families: normalizeFamilies(data.families), months };
      ensureMonth(currentMonth);
      saveState();
      render();
    } catch (error) {
      window.alert("Il file JSON non e valido.");
    } finally {
      els.importJson.value = "";
    }
  };
  reader.readAsText(file);
}

function csvCell(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

els.monthPicker.addEventListener("change", () => {
  currentMonth = els.monthPicker.value || getCurrentMonthKey();
  ensureMonth(currentMonth);
  setDefaultDate();
  render();
});

els.monthTotal.addEventListener("input", () => updateTotal(els.monthTotal.value, false));
els.monthTotal.addEventListener("change", () => updateTotal(els.monthTotal.value));
els.monthTotal.addEventListener("blur", () => updateTotal(els.monthTotal.value));
els.expenseForm.addEventListener("submit", addExpense);

els.resetConfirmations.addEventListener("click", () => {
  const record = getRecord();
  record.confirmations = [false, false, false, false];
  record.confirmedAt = [null, null, null, null];
  render();
});

els.toggleNames.addEventListener("click", () => {
  const isHidden = els.namePanel.hasAttribute("hidden");
  els.namePanel.toggleAttribute("hidden", !isHidden);
  els.toggleNames.setAttribute("aria-expanded", String(isHidden));
  els.toggleNames.textContent = isHidden ? "Nascondi nomi" : "Modifica nomi";
});

els.closeNames.addEventListener("click", () => {
  els.namePanel.setAttribute("hidden", "");
  els.toggleNames.setAttribute("aria-expanded", "false");
  els.toggleNames.textContent = "Modifica nomi";
});

els.useDetailsTotal.addEventListener("click", () => {
  const record = getRecord();
  record.total = getDetailsSum(record);
  render();
});

els.exportCsv.addEventListener("click", exportCsv);
els.exportJson.addEventListener("click", exportJson);
els.importJsonButton.addEventListener("click", () => els.importJson.click());
els.importJson.addEventListener("change", () => {
  const file = els.importJson.files && els.importJson.files[0];
  if (file) importJsonFile(file);
});

document.addEventListener("click", (event) => {
  const confirmButton = event.target.closest("[data-confirm]");
  if (confirmButton) {
    const index = Number(confirmButton.dataset.confirm);
    const record = getRecord();
    record.confirmations[index] = !record.confirmations[index];
    record.confirmedAt[index] = record.confirmations[index] ? new Date().toISOString() : null;
    render();
    return;
  }

  const deleteButton = event.target.closest("[data-delete-expense]");
  if (deleteButton) {
    const id = Number(deleteButton.dataset.deleteExpense);
    const record = getRecord();
    record.expenses = record.expenses.filter((expense) => expense.id !== id);
    render();
    return;
  }

  const monthButton = event.target.closest("[data-month]");
  if (monthButton) {
    currentMonth = monthButton.dataset.month;
    setDefaultDate();
    render();
  }
});

document.addEventListener("input", (event) => {
  const input = event.target.closest("[data-family-name]");
  if (!input) return;
  const index = Number(input.dataset.familyName);
  state.families[index] = input.value.trim() || defaultFamilies[index];
  saveState();
  renderFamilies(getRecord(), (Number(getRecord().total) || 0) / 4);
  renderHistory();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  els.installApp.hidden = false;
});

els.installApp.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  els.installApp.hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch((error) => {
      console.warn("Service worker non registrato", error);
    });
  });
}

ensureMonth(currentMonth);
setDefaultDate();
render();
