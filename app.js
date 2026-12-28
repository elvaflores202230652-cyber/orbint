const STORAGE_KEY = "orbint.movements.v1";
const CREDIT_STORAGE_KEY = "orbint.credits.v1";
const DOT_CONFIG_KEY = "orbint.dot-ai-config.v1";
const CURRENCY_CODE = "GTQ";

const form = document.querySelector("#movement-form");
const commandInput = document.querySelector("#command");
const dateInput = document.querySelector("#movement-date");
const message = document.querySelector("#form-message");
const list = document.querySelector("#movement-list");
const emptyState = document.querySelector("#empty-state");
const dateFilter = document.querySelector("#date-filter");
const voiceButton = document.querySelector("#voice-button");
const dotChatForm = document.querySelector("#dot-chat-form");
const dotChatInput = document.querySelector("#dot-chat-input");
const dotChatLog = document.querySelector("#dot-chat-log");
const dotChatSubmit = document.querySelector("#dot-chat-submit");
const dotSettings = document.querySelector("#dot-settings");
const dotSettingsForm = document.querySelector("#dot-settings-form");
const dotWorkerUrlInput = document.querySelector("#dot-worker-url");
const dotAccessTokenInput = document.querySelector("#dot-access-token");
const dotConnectionStatus = document.querySelector("#dot-connection-status");
const dotDisconnectButton = document.querySelector("#dot-disconnect-button");
const dotConnectionBadge = document.querySelector(".local-ai-badge");
const creditEntryCard = document.querySelector("#credit-entry-card");
const creditForm = document.querySelector("#credit-form");
const creditPartyInput = document.querySelector("#credit-party");
const creditDescriptionInput = document.querySelector("#credit-description");
const creditAmountInput = document.querySelector("#credit-amount");
const creditIntervalSelect = document.querySelector("#credit-interval");
const creditQuantityInput = document.querySelector("#credit-quantity");
const creditQuantityField = document.querySelector("#credit-quantity-field");
const creditDateInput = document.querySelector("#credit-date");
const creditTimeInput = document.querySelector("#credit-time");
const creditDateField = document.querySelector("#credit-date-field");
const creditTimeField = document.querySelector("#credit-time-field");
const creditDuePreview = document.querySelector("#credit-due-preview");
const creditDirectionBadge = document.querySelector("#credit-direction-badge");
const creditsList = document.querySelector("#credits-list");
const creditsEmptyState = document.querySelector("#credits-empty-state");
const reminderAlerts = document.querySelector("#reminder-alerts");
const notificationsButton = document.querySelector("#enable-notifications-button");
const clearConfirmationDialog = document.querySelector("#clear-confirm-dialog");
const clearConfirmationMessage = document.querySelector("#clear-confirm-message");
const cancelClearButton = document.querySelector("#cancel-clear-button");
const backupClearButton = document.querySelector("#backup-clear-button");
const confirmClearButton = document.querySelector("#confirm-clear-button");

let movements = loadMovements();
let credits = loadCredits();
let deferredInstallPrompt = null;
let recognition = null;
let pendingCreditDraft = null;
let dotAIConfig = loadDotAIConfig();
let pendingClearSnapshot = null;
let clearBackupReady = false;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isClearMovementsCommand(value) {
  const normalized = normalizeSpanish(value);
  return /\b(?:borra|borrar|borre|borres|elimina|eliminar|elimine|elimines|limpia|limpiar)\s+(?:(?:por favor|absolutamente)\s+)*(?:todo(?:s)?(?:\s+los)?(?:\s+movimientos)?|todas(?:\s+las)?(?:\s+entradas)?|los movimientos|movimientos|el historial|historial)\b/.test(normalized);
}

function loadMovements() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) throw new Error("Formato de datos inválido");
    return stored.filter((item) =>
      item && typeof item.id === "string" &&
      ["Entra", "Sale"].includes(item.type) &&
      Number.isFinite(item.amount) && item.amount > 0 &&
      typeof item.date === "string"
    );
  } catch (error) {
    console.error("No se pudieron leer los movimientos guardados.", error);
    return [];
  }
}

function loadCredits() {
  try {
    const stored = JSON.parse(localStorage.getItem(CREDIT_STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) throw new Error("Formato de créditos inválido");
    return stored.filter((item) =>
      item && typeof item.id === "string" &&
      ["collect", "pay"].includes(item.direction) &&
      ["pending", "settled"].includes(item.status) &&
      Number.isFinite(item.amount) && item.amount > 0 &&
      typeof item.dueAt === "string" && Number.isFinite(Date.parse(item.dueAt))
    );
  } catch (error) {
    console.error("No se pudieron leer los créditos guardados.", error);
    return [];
  }
}

function loadDotAIConfig() {
  try {
    const stored = JSON.parse(localStorage.getItem(DOT_CONFIG_KEY) || "null");
    if (!stored || typeof stored.endpoint !== "string" || typeof stored.accessToken !== "string") return null;
    const endpoint = new URL(stored.endpoint);
    if (endpoint.protocol !== "https:" || !endpoint.pathname.endsWith("/api/dot") || stored.accessToken.length < 32) return null;
    return { endpoint: endpoint.toString(), accessToken: stored.accessToken };
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.error("La configuración local de la IA de Dot no es válida.", error);
    } else if (error.name !== "SecurityError") {
      console.error("No se pudo leer la configuración local de la IA de Dot.", error);
    }
    return null;
  }
}

function saveMovements() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(movements));
    return true;
  } catch (error) {
    console.error("No se pudieron guardar los movimientos.", error);
    showMessage("No se pudo guardar. Exporta una copia o libera espacio del navegador.", true);
    return false;
  }
}

function saveCredits() {
  try {
    localStorage.setItem(CREDIT_STORAGE_KEY, JSON.stringify(credits));
    return true;
  } catch (error) {
    console.error("No se pudieron guardar los créditos.", error);
    showMessage("No se pudo guardar el crédito. Libera espacio del navegador e inténtalo de nuevo.", true);
    return false;
  }
}

function parseCommand(raw) {
  const source = raw.trim();
  const normalized = source.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const collectCredit = /\bdi\s+a\s+credito\b/.test(normalized);
  const payCredit = /\bme\s+dieron\s+a\s+credito\b/.test(normalized);
  if (collectCredit || payCredit) {
    const amountMatch = normalized.match(/(?:^|\s)([-+]?\d[\d.,]*)(?=\s|$)/);
    if (!amountMatch) return { error: "Incluye el monto del crédito. Ejemplo: di a crédito 250 venta." };
    const amount = parseAmount(amountMatch[1]);
    if (!Number.isFinite(amount) || amount <= 0) return { error: "El monto del crédito debe ser mayor que cero." };
    const phrase = collectCredit ? /\bdi\s+a\s+credito\b/ : /\bme\s+dieron\s+a\s+credito\b/;
    const description = normalized
      .replace(phrase, " ")
      .replace(amountMatch[1], " ")
      .replace(/[,.!?;:¿¡]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      kind: "credit",
      direction: collectCredit ? "collect" : "pay",
      amount,
      description: description ? description[0].toUpperCase() + description.slice(1) : "",
    };
  }
  const typeMatch = normalized.match(/\b(entrada|entradas|entra|ingreso|ingresos|ingresa|sale|salida|salidas)\b/);
  if (!typeMatch) return { error: "Indica “entra” o “sale” para clasificar el movimiento." };

  const type = /^(sale|salida|salidas)$/.test(typeMatch[1]) ? "Sale" : "Entra";
  const amountMatch = normalized.match(/(?:^|\s)([-+]?\d[\d.,]*)(?=\s|$)/);
  if (!amountMatch) return { error: "No encontré el monto. Ejemplo: entra 125 venta efectivo." };

  const amount = parseAmount(amountMatch[1]);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "El monto debe ser un número mayor que cero." };

  let description = normalized;
  description = description.replace(typeMatch[0], " ");
  description = description.replace(amountMatch[1], " ");

  let payment = "No especificado";
  const paymentMatch = description.match(/\b(efectivo|transferencia|tarjeta|otro)\b/);
  if (paymentMatch) {
    payment = paymentMatch[1][0].toUpperCase() + paymentMatch[1].slice(1);
    description = description.replace(paymentMatch[0], " ");
  }
  description = description
    .replace(/[,.!?;:¿¡]+/g, " ")
    .replace(/^\s*(en|por)\b\s*/, "")
    .replace(/\b(en|por)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!description) description = "Sin descripción";
  description = description.charAt(0).toUpperCase() + description.slice(1);

  return { type, amount, description, payment };
}

function parseAmount(value) {
  let normalized = value;
  if (normalized.includes(",") && normalized.includes(".")) {
    if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = normalized.replace(/,/g, "");
    }
  } else if (normalized.includes(",")) {
    normalized = /^\+?\d{1,3}(,\d{3})+$/.test(normalized) ? normalized.replace(/,/g, "") : normalized.replace(",", ".");
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) ? Math.round((amount + Number.EPSILON) * 100) / 100 : NaN;
}

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

function formatMoney(value) {
  return new Intl.NumberFormat("es", {
    style: "currency",
    currency: CURRENCY_CODE,
    minimumFractionDigits: 2,
  }).format(value);
}

function formatDateTime(item) {
  const [year, month, day] = item.date.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const dateText = new Intl.DateTimeFormat("es", { day: "2-digit", month: "short", year: "numeric" }).format(date);
  return `${dateText} · ${item.time}`;
}

function render() {
  const today = localDateString();
  const todayMovements = movements.filter((item) => item.date === today);
  const totalInToday = todayMovements.filter((item) => item.type === "Entra").reduce((sum, item) => sum + item.amount, 0);
  const totalOutToday = todayMovements.filter((item) => item.type === "Sale").reduce((sum, item) => sum + item.amount, 0);
  const balance = movements.reduce((sum, item) => sum + (item.type === "Entra" ? item.amount : -item.amount), 0);

  document.querySelector("#today-in").textContent = formatMoney(totalInToday);
  document.querySelector("#today-out").textContent = formatMoney(totalOutToday);
  document.querySelector("#balance").textContent = formatMoney(balance);

  const visible = [...movements]
    .filter((item) => dateFilter.value !== "today" || item.date === today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.id.localeCompare(a.id));

  list.replaceChildren();
  emptyState.hidden = visible.length > 0;
  for (const item of visible) {
    const row = document.createElement("tr");
    const dateCell = document.createElement("td");
    dateCell.textContent = formatDateTime(item);
    const typeCell = document.createElement("td");
    const pill = document.createElement("span");
    pill.className = `type-pill ${item.type === "Entra" ? "in" : "out"}`;
    pill.textContent = item.type;
    typeCell.append(pill);
    const descriptionCell = document.createElement("td");
    descriptionCell.textContent = item.description;
    const paymentCell = document.createElement("td");
    paymentCell.textContent = item.payment;
    const amountCell = document.createElement("td");
    amountCell.className = "amount";
    amountCell.textContent = `${item.type === "Entra" ? "+" : "−"}${formatMoney(item.amount)}`;
    amountCell.style.color = item.type === "Entra" ? "var(--green)" : "var(--red)";
    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-row";
    deleteButton.type = "button";
    deleteButton.textContent = "×";
    deleteButton.setAttribute("aria-label", `Borrar movimiento: ${item.type} ${formatMoney(item.amount)} ${item.description}`);
    if (item.sourceCreditId) {
      deleteButton.disabled = true;
      deleteButton.title = "Este movimiento está vinculado a un crédito liquidado.";
    } else {
      deleteButton.addEventListener("click", () => deleteMovement(item.id));
    }
    actionCell.append(deleteButton);
    row.append(dateCell, typeCell, descriptionCell, paymentCell, amountCell, actionCell);
    list.append(row);
  }
}

function addMovement(parsed, date) {
  const now = new Date();
  const movement = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date,
    time: now.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", hour12: false }),
    type: parsed.type,
    amount: parsed.amount,
    description: parsed.description,
    payment: parsed.payment,
  };
  movements.push(movement);
  if (!saveMovements()) {
    movements = movements.filter((item) => item.id !== movement.id);
    return false;
  }
  render();
  return true;
}

function deleteMovement(id) {
  const previous = movements;
  movements = movements.filter((item) => item.id !== id);
  if (!saveMovements()) movements = previous;
  render();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (isClearMovementsCommand(commandInput.value)) {
    commandInput.value = "";
    beginClearConfirmation();
    return;
  }
  const parsed = parseCommand(commandInput.value);
  if (parsed.error) {
    showMessage(parsed.error, true);
    return;
  }
  if (parsed.kind === "credit") {
    pendingCreditDraft = parsed;
    creditDirectionBadge.textContent = parsed.direction === "collect" ? "Por cobrar" : "Por pagar";
    creditDirectionBadge.className = `type-pill ${parsed.direction === "collect" ? "in" : "out"}`;
    document.querySelector("#credit-entry-title").textContent =
      parsed.direction === "collect" ? "Programar recordatorio para cobrar" : "Programar recordatorio para pagar";
    creditPartyInput.value = "";
    creditDescriptionInput.value = parsed.description;
    creditAmountInput.value = parsed.amount.toFixed(2);
    creditIntervalSelect.value = "days";
    creditQuantityInput.value = "1";
    creditDateInput.value = "";
    creditEntryCard.hidden = false;
    updateCreditScheduleFields();
    updateCreditDuePreview();
    creditEntryCard.scrollIntoView({ behavior: "smooth", block: "center" });
    creditPartyInput.focus();
    showMessage("Completa a quién corresponde y cuándo quieres el recordatorio. El crédito no cambia tu caja.");
    return;
  }
  if (!dateInput.value) {
    showMessage("Selecciona la fecha del movimiento.", true);
    return;
  }
  if (!addMovement(parsed, dateInput.value)) return;
  showMessage(`${parsed.type} registrada: ${formatMoney(parsed.amount)} · ${parsed.description}.`);
  commandInput.value = "";
  commandInput.focus();
});

function updateCreditScheduleFields() {
  const calendarMode = creditIntervalSelect.value === "calendar";
  creditQuantityField.hidden = calendarMode;
  creditDateField.hidden = !calendarMode;
  creditTimeField.hidden = !calendarMode;
  creditQuantityInput.required = !calendarMode;
  creditDateInput.required = calendarMode;
  const quantityLabels = { minutes: "Minutos", hours: "Horas", days: "Días", weeks: "Semanas" };
  if (!calendarMode) creditQuantityField.firstChild.textContent = quantityLabels[creditIntervalSelect.value];
  updateCreditDuePreview();
}

function getCreditDueDate() {
  if (creditIntervalSelect.value === "calendar") {
    if (!creditDateInput.value || !creditTimeInput.value) return null;
    const date = new Date(`${creditDateInput.value}T${creditTimeInput.value}:00`);
    return Number.isFinite(date.getTime()) ? date : null;
  }
  const quantity = Number(creditQuantityInput.value);
  if (!Number.isInteger(quantity) || quantity < 1) return null;
  const dueAt = new Date();
  switch (creditIntervalSelect.value) {
    case "minutes":
      dueAt.setMinutes(dueAt.getMinutes() + quantity);
      break;
    case "hours":
      dueAt.setHours(dueAt.getHours() + quantity);
      break;
    case "days":
      dueAt.setDate(dueAt.getDate() + quantity);
      break;
    case "weeks":
      dueAt.setDate(dueAt.getDate() + quantity * 7);
      break;
    default:
      return null;
  }
  if (dueAt.getTime() - Date.now() > 10 * 365.25 * 86_400_000) return null;
  return dueAt;
}

function formatReminderDate(date) {
  return new Intl.DateTimeFormat("es-GT", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function updateCreditDuePreview() {
  if (!creditDuePreview) return;
  const dueAt = getCreditDueDate();
  if (!dueAt) {
    creditDuePreview.textContent = creditIntervalSelect.value === "calendar"
      ? "Elige la fecha y hora para el recordatorio."
      : "Indica un intervalo válido para el recordatorio.";
    return;
  }
  creditDuePreview.textContent = `Dot te recordará el ${formatReminderDate(dueAt)} mientras Orbint esté abierto.`;
}

creditIntervalSelect.addEventListener("change", updateCreditScheduleFields);
creditQuantityInput.addEventListener("input", updateCreditDuePreview);
creditDateInput.addEventListener("change", updateCreditDuePreview);
creditTimeInput.addEventListener("change", updateCreditDuePreview);
document.querySelector("#cancel-credit-button").addEventListener("click", () => {
  pendingCreditDraft = null;
  creditForm.reset();
  creditEntryCard.hidden = true;
  showMessage("No se guardó el crédito.");
});

creditForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!pendingCreditDraft) {
    showMessage("Primero escribe “di a crédito” o “me dieron a crédito”.", true);
    creditEntryCard.hidden = true;
    return;
  }
  const amount = Number(creditAmountInput.value);
  const party = creditPartyInput.value.trim();
  const description = creditDescriptionInput.value.trim();
  const dueAt = getCreditDueDate();
  if (!Number.isFinite(amount) || amount <= 0 || !party || !description || !dueAt) {
    showMessage("Completa el cliente/proveedor, concepto, monto y fecha del recordatorio.", true);
    return;
  }
  if (dueAt.getTime() <= Date.now()) {
    showMessage("El recordatorio debe programarse para una fecha y hora futuras.", true);
    return;
  }
  const credit = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    direction: pendingCreditDraft.direction,
    party,
    description,
    amount: Math.round((amount + Number.EPSILON) * 100) / 100,
    createdAt: new Date().toISOString(),
    dueAt: dueAt.toISOString(),
    status: "pending",
    notifiedAt: null,
    settledAt: null,
  };
  credits.push(credit);
  if (!saveCredits()) {
    credits = credits.filter((item) => item.id !== credit.id);
    return;
  }
  pendingCreditDraft = null;
  creditForm.reset();
  creditEntryCard.hidden = true;
  renderCredits();
  showMessage(`${credit.direction === "collect" ? "Cuenta por cobrar" : "Cuenta por pagar"} guardada para ${party}. No cambió el saldo de caja.`);
});

function renderCredits() {
  creditsList.replaceChildren();
  const dueCredits = credits.filter((credit) =>
    credit.status === "pending" && credit.notifiedAt
  );
  reminderAlerts.replaceChildren();
  for (const credit of dueCredits) {
    const alert = document.createElement("div");
    alert.className = "reminder-alert";
    const text = document.createElement("span");
    const action = credit.direction === "collect" ? "cobrar" : "pagar";
    text.textContent = `Recordatorio: ${action} ${formatMoney(credit.amount)} a ${credit.party} — ${credit.description}.`;
    const acknowledge = document.createElement("button");
    acknowledge.className = "button credit-settle-button";
    acknowledge.type = "button";
    acknowledge.textContent = credit.direction === "collect" ? "Marcar cobrado" : "Marcar pagado";
    acknowledge.addEventListener("click", () => settleCredit(credit.id));
    alert.append(text, acknowledge);
    reminderAlerts.append(alert);
  }

  const ordered = [...credits].sort((a, b) =>
    (a.status === "settled") - (b.status === "settled") ||
    a.dueAt.localeCompare(b.dueAt)
  );
  creditsEmptyState.hidden = ordered.length > 0;
  for (const credit of ordered) {
    const dueDate = new Date(credit.dueAt);
    const overdue = credit.status === "pending" && dueDate.getTime() <= Date.now();
    const item = document.createElement("article");
    item.className = `credit-item${overdue ? " overdue" : ""}${credit.status === "settled" ? " settled" : ""}`;
    const main = document.createElement("div");
    main.className = "credit-main";
    const title = document.createElement("strong");
    title.textContent = `${credit.direction === "collect" ? "Por cobrar" : "Por pagar"} · ${formatMoney(credit.amount)} · ${credit.party}`;
    const detail = document.createElement("span");
    detail.textContent = `${credit.description} · Recordatorio: ${formatReminderDate(dueDate)}`;
    main.append(title, detail);
    const actions = document.createElement("div");
    actions.className = "credit-actions";
    const status = document.createElement("span");
    status.className = `credit-status${overdue ? " overdue" : ""}${credit.status === "settled" ? " settled" : ""}`;
    status.textContent = credit.status === "settled" ? "Pagado/cobrado" : overdue ? "Vencido" : "Pendiente";
    actions.append(status);
    if (credit.status === "pending") {
      const button = document.createElement("button");
      button.className = "button credit-settle-button";
      button.type = "button";
      button.textContent = credit.direction === "collect" ? "Marcar cobrado" : "Marcar pagado";
      button.addEventListener("click", () => settleCredit(credit.id));
      actions.append(button);
      const calendarButton = document.createElement("button");
      calendarButton.className = "button button-outline calendar-reminder-button";
      calendarButton.type = "button";
      calendarButton.textContent = "Descargar .ics";
      calendarButton.setAttribute("aria-label", `Descargar recordatorio de calendario para ${credit.direction === "collect" ? "cobrar" : "pagar"} a ${credit.party}`);
      calendarButton.addEventListener("click", () => downloadCalendarReminder(credit));
      actions.append(calendarButton);
    }
    item.append(main, actions);
    creditsList.append(item);
  }
}

function settleCredit(id) {
  const target = credits.find((credit) => credit.id === id && credit.status === "pending");
  if (!target) return;
  const now = new Date();
  const movement = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: localDateString(now),
    time: now.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", hour12: false }),
    type: target.direction === "collect" ? "Entra" : "Sale",
    amount: target.amount,
    description: `${target.direction === "collect" ? "Cobro" : "Pago"} de crédito: ${target.description} — ${target.party}`,
    payment: "No especificado",
    sourceCreditId: target.id,
  };
  const updatedCredits = credits.map((credit) =>
    credit.id === id ? { ...credit, status: "settled", settledAt: now.toISOString() } : credit
  );
  const updatedMovements = [...movements, movement];
  const previousMovementStorage = localStorage.getItem(STORAGE_KEY);
  const previousCreditStorage = localStorage.getItem(CREDIT_STORAGE_KEY);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedMovements));
    localStorage.setItem(CREDIT_STORAGE_KEY, JSON.stringify(updatedCredits));
  } catch (error) {
    try {
      if (previousMovementStorage === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, previousMovementStorage);
      if (previousCreditStorage === null) localStorage.removeItem(CREDIT_STORAGE_KEY);
      else localStorage.setItem(CREDIT_STORAGE_KEY, previousCreditStorage);
    } catch (rollbackError) {
      console.error("No se pudieron revertir los datos después de fallar el registro del cobro/pago.", rollbackError);
    }
    console.error("No se pudo liquidar el crédito y registrar el movimiento de caja.", error);
    showMessage("No se completó el cobro/pago porque no se pudieron guardar ambos registros. Libera espacio e inténtalo de nuevo.", true);
    return;
  }
  movements = updatedMovements;
  credits = updatedCredits;
  render();
  renderCredits();
  showMessage(`${target.direction === "collect" ? "Cobro" : "Pago"} registrado en caja y marcado como completado.`);
}

function downloadCalendarReminder(credit) {
  const dueAt = new Date(credit.dueAt);
  if (!Number.isFinite(dueAt.getTime())) {
    showMessage("La fecha del recordatorio no es válida.", true);
    return;
  }
  const formatIcsDate = (date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orbint//Dot Reminder//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(credit.id)}@orbint.local`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(dueAt)}`,
    `DTEND:${formatIcsDate(new Date(dueAt.getTime() + 15 * 60_000))}`,
    "SUMMARY:Recordatorio de Orbint",
    "DESCRIPTION:Abre Orbint para revisar tu recordatorio pendiente. Los detalles permanecen guardados en la aplicacion.",
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Abre Orbint para revisar un recordatorio pendiente.",
    "TRIGGER:PT0S",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const calendar = lines.map(foldIcsLine).join("\r\n") + "\r\n";
  downloadBlob(
    new Blob([calendar], { type: "text/calendar;charset=utf-8" }),
    `orbint-recordatorio-${credit.id}.ics`
  );
  showMessage("Se descargó el .ics. Ábrelo en el teléfono y confirma añadirlo al calendario para recibir el aviso.");
}

function escapeIcsText(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function foldIcsLine(line) {
  const chunks = [];
  let current = "";
  let byteLength = 0;
  for (const character of line) {
    const characterBytes = new TextEncoder().encode(character).length;
    if (byteLength + characterBytes > 75) {
      chunks.push(current);
      current = ` ${character}`;
      byteLength = 1 + characterBytes;
    } else {
      current += character;
      byteLength += characterBytes;
    }
  }
  chunks.push(current);
  return chunks.join("\r\n");
}

function checkDueReminders() {
  const now = Date.now();
  const newlyDue = credits.filter((credit) =>
    credit.status === "pending" && !credit.notifiedAt && Date.parse(credit.dueAt) <= now
  );
  if (newlyDue.length === 0) return;
  const dueIds = new Set(newlyDue.map((credit) => credit.id));
  const originalCredits = credits;
  const notifiedAt = new Date(now).toISOString();
  credits = credits.map((credit) => dueIds.has(credit.id) ? { ...credit, notifiedAt } : credit);
  if (!saveCredits()) {
    credits = originalCredits;
    return;
  }
  renderCredits();
  for (const credit of newlyDue) showSystemReminder(credit);
}

function showSystemReminder(credit) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const action = credit.direction === "collect" ? "Cobrar" : "Pagar";
  const options = {
    body: `${action} ${formatMoney(credit.amount)} · ${credit.party} · ${credit.description}`,
    icon: "./icon.svg",
    tag: `orbint-credit-${credit.id}`,
  };
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready
      .then((registration) => registration.showNotification(`Orbint: ${action}`, options))
      .catch((error) => console.error("No se pudo mostrar la notificación del recordatorio.", error));
  } else {
    new Notification(`Orbint: ${action}`, options);
  }
}

notificationsButton.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    showMessage("Este navegador no admite notificaciones; los recordatorios se verán dentro de Orbint.", true);
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      notificationsButton.textContent = "Avisos activados";
      showMessage("Avisos activados. Orbint debe permanecer abierto para revisar los vencimientos.");
      checkDueReminders();
    } else {
      showMessage("No se concedió permiso. Los recordatorios seguirán visibles dentro de Orbint.", true);
    }
  } catch (error) {
    console.error("No se pudo solicitar permiso de notificaciones.", error);
    showMessage("No se pudo activar la notificación. Los recordatorios siguen visibles en Orbint.", true);
  }
});

function updateNotificationButton() {
  if (!("Notification" in window)) {
    notificationsButton.textContent = "Avisos en pantalla";
    return;
  }
  if (Notification.permission === "granted") notificationsButton.textContent = "Avisos activados";
  if (Notification.permission === "denied") notificationsButton.textContent = "Permiso bloqueado";
}

document.querySelector("#export-credits-button").addEventListener("click", () => {
  if (credits.length === 0) {
    showMessage("Aún no hay créditos para exportar.", true);
    return;
  }
  const columns = ["Tipo", "Cliente / Proveedor", "Concepto", "Monto GTQ", "Fecha de recordatorio", "Estado"];
  const rows = credits.map((credit) => [
    credit.direction === "collect" ? "Por cobrar" : "Por pagar",
    credit.party,
    credit.description,
    credit.amount.toFixed(2),
    formatReminderDate(new Date(credit.dueAt)),
    credit.status === "settled" ? "Pagado/cobrado" : "Pendiente",
  ]);
  const csv = [columns, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  downloadBlob(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }), `orbint-creditos-${localDateString()}.csv`);
  showMessage("Copia de créditos descargada en CSV.");
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkDueReminders();
});
window.setInterval(checkDueReminders, 30_000);

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "es-GT";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.addEventListener("start", () => {
    voiceButton.classList.add("listening");
    voiceButton.setAttribute("aria-pressed", "true");
    voiceButton.lastChild.textContent = " Escuchando…";
    showMessage("Te escucho. Di, por ejemplo: “entra 125 venta en efectivo”.");
  });
  recognition.addEventListener("result", (event) => {
    const transcript = event.results[0]?.[0]?.transcript?.trim();
    if (!transcript) {
      showMessage("No entendí el dictado. Inténtalo otra vez o escribe el movimiento.", true);
      return;
    }
    if (isClearMovementsCommand(transcript)) {
      commandInput.value = "";
      beginClearConfirmation();
      return;
    }
    commandInput.value = transcript;
    commandInput.focus();
    showMessage(`Escuché: “${transcript}”. Revísalo y pulsa Registrar.`);
  });
  recognition.addEventListener("error", (event) => {
    const errors = {
      "not-allowed": "No hay permiso para usar el micrófono. Actívalo en la configuración del navegador.",
      "service-not-allowed": "El servicio de reconocimiento de voz no está permitido por el navegador.",
      "no-speech": "No detecté voz. Pulsa Hablar e inténtalo de nuevo.",
      "network": "El reconocimiento de voz requiere conexión a internet; revisa tu conexión.",
      "audio-capture": "No se encontró un micrófono disponible.",
    };
    showMessage(errors[event.error] || "No se pudo reconocer el audio. Puedes escribir el movimiento.", true);
  });
  recognition.addEventListener("end", () => {
    voiceButton.classList.remove("listening");
    voiceButton.setAttribute("aria-pressed", "false");
    voiceButton.lastChild.textContent = " Hablar";
  });
  voiceButton.addEventListener("click", () => {
    if (voiceButton.getAttribute("aria-pressed") === "true") {
      recognition.stop();
      return;
    }
    try {
      recognition.start();
    } catch (error) {
      console.error("No se pudo iniciar el reconocimiento de voz.", error);
      showMessage("No se pudo iniciar el micrófono. Espera un momento e inténtalo otra vez.", true);
    }
  });
} else {
  voiceButton.disabled = true;
  voiceButton.title = "Este navegador no admite reconocimiento de voz. Usa Chrome o escribe el movimiento.";
  document.querySelector("#voice-help").textContent =
    "Este navegador no admite dictado. Prueba en Chrome o escribe el movimiento.";
}

document.querySelectorAll(".example-command").forEach((button) => {
  button.addEventListener("click", () => {
    commandInput.value = button.dataset.command;
    commandInput.focus();
  });
});

dateFilter.addEventListener("change", render);

dotChatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = dotChatInput.value.trim();
  if (!question) return;
  const conversation = getDotConversationHistory();
  addChatMessage("Tú", question, true);
  dotChatInput.value = "";
  dotChatInput.disabled = true;
  dotChatSubmit.disabled = true;
  const response = addChatMessage("Dot", dotAIConfig ? "Estoy revisando tu pregunta y los datos de Orbint…" : answerLocalQuestion(question), false);
  if (!dotAIConfig) {
    dotChatInput.disabled = false;
    dotChatSubmit.disabled = false;
    dotChatInput.focus();
    return;
  }
  try {
    response.lastChild.textContent = await askDotAI(question, conversation);
    setDotConnectionStatus("IA conectada y lista.", true);
  } catch (error) {
    console.error("Dot no pudo completar la consulta con IA.", error);
    const errorMessage = error.message || "No se pudo conectar con la IA de Dot. Revisa la configuración del Worker.";
    response.lastChild.textContent = errorMessage;
    setDotConnectionStatus(errorMessage, false);
  } finally {
    dotChatInput.disabled = false;
    dotChatSubmit.disabled = false;
    dotChatInput.focus();
    dotChatLog.scrollTop = dotChatLog.scrollHeight;
  }
});

function addChatMessage(author, text, isUser) {
  const paragraph = document.createElement("p");
  paragraph.className = `chat-message ${isUser ? "user-message" : "dot-message"}`;
  const label = document.createElement("strong");
  label.textContent = author;
  paragraph.append(label, document.createTextNode(text));
  dotChatLog.append(paragraph);
  dotChatLog.scrollTop = dotChatLog.scrollHeight;
  return paragraph;
}

function getDotConversationHistory() {
  return Array.from(dotChatLog.querySelectorAll(".chat-message")).slice(-12).flatMap((message) => {
    const author = message.querySelector("strong")?.textContent;
    if (author !== "Tú" && author !== "Dot") return [];
    const content = message.cloneNode(true);
    content.querySelector("strong")?.remove();
    const text = content.textContent.trim().slice(0, 1000);
    return text ? [{ role: author === "Tú" ? "user" : "assistant", content: text }] : [];
  });
}

function createDotBusinessContext() {
  const totalFor = (items, type) => items
    .filter((item) => item.type === type)
    .reduce((sum, item) => sum + item.amount, 0);
  const today = localDateString();
  const month = today.slice(0, 7);
  const sortedMovements = [...movements].sort((a, b) =>
    b.date.localeCompare(a.date) || String(b.time || "").localeCompare(String(a.time || ""))
  );
  const monthlyTotals = new Map();
  for (const movement of movements) {
    const key = movement.date.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) continue;
    const totals = monthlyTotals.get(key) || { month: key, count: 0, entries: 0, exits: 0 };
    totals.count += 1;
    if (movement.type === "Entra") totals.entries += movement.amount;
    else totals.exits += movement.amount;
    monthlyTotals.set(key, totals);
  }
  const recentMonths = [...monthlyTotals.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-24);
  const pending = credits.filter((credit) => credit.status === "pending")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return {
    currency: CURRENCY_CODE,
    asOf: today,
    totals: {
      allTime: { count: movements.length, entries: totalFor(movements, "Entra"), exits: totalFor(movements, "Sale") },
      today: (() => {
        const items = movements.filter((item) => item.date === today);
        return { count: items.length, entries: totalFor(items, "Entra"), exits: totalFor(items, "Sale") };
      })(),
      thisMonth: (() => {
        const items = movements.filter((item) => item.date.startsWith(month));
        return { count: items.length, entries: totalFor(items, "Entra"), exits: totalFor(items, "Sale") };
      })(),
    },
    monthlyTotals: recentMonths.map((item) => ({
      ...item,
      net: item.entries - item.exits,
    })),
    olderMonthsOmitted: Math.max(0, monthlyTotals.size - recentMonths.length),
    recentMovements: sortedMovements.slice(0, 50).map((item) => ({
      date: String(item.date).slice(0, 10),
      time: String(item.time || "").slice(0, 8),
      type: item.type,
      amount: item.amount,
      description: String(item.description || "").slice(0, 160),
      payment: String(item.payment || "").slice(0, 40),
    })),
    pendingCredits: pending.slice(0, 200).map((credit) => ({
      direction: credit.direction,
      party: String(credit.party || "").slice(0, 100),
      description: String(credit.description || "").slice(0, 160),
      amount: credit.amount,
      dueAt: credit.dueAt,
    })),
    pendingCreditsOmitted: Math.max(0, pending.length - 200),
    settledCreditCount: credits.filter((credit) => credit.status === "settled").length,
  };
}

async function askDotAI(question, conversation) {
  let response;
  try {
    const requestOptions = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${dotAIConfig.accessToken}`,
      },
      body: JSON.stringify({ question, conversation, businessData: createDotBusinessContext() }),
    };
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      requestOptions.signal = AbortSignal.timeout(35_000);
    }
    response = await fetch(dotAIConfig.endpoint, requestOptions);
  } catch (error) {
    throw new Error("No se pudo contactar al Worker. Revisa la URL, la conexión a internet y los orígenes permitidos en Cloudflare.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || "El Worker rechazó la consulta. Revisa el código privado y la configuración de OpenAI.");
  }
  if (typeof result.answer !== "string" || !result.answer.trim()) {
    throw new Error("La IA respondió sin texto. Inténtalo otra vez.");
  }
  return result.answer.trim();
}

function setDotConnectionStatus(text, connected) {
  dotConnectionStatus.textContent = text;
  dotConnectionBadge.lastChild.textContent = connected ? " IA configurada" : " IA no conectada";
  dotConnectionBadge.style.borderColor = connected ? "#cfe9dd" : "#dce2eb";
  dotConnectionBadge.style.background = connected ? "#f1faf5" : "#f6f8fc";
  dotConnectionBadge.style.color = connected ? "#26744f" : "#68758a";
  dotConnectionBadge.querySelector("span").style.background = connected ? "#20a26e" : "#aab2c0";
}

function initializeDotConfiguration() {
  if (!dotAIConfig) {
    dotSettings.open = true;
    setDotConnectionStatus("IA no conectada; Dot responderá con reglas locales.", false);
    return;
  }
  dotWorkerUrlInput.value = dotAIConfig.endpoint.replace(/\/api\/dot$/, "");
  dotAccessTokenInput.value = dotAIConfig.accessToken;
  dotSettings.open = false;
  setDotConnectionStatus("Configuración guardada en este dispositivo. Se validará al enviar tu próxima pregunta.", true);
}

dotSettingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const rawUrl = dotWorkerUrlInput.value.trim();
  const accessToken = dotAccessTokenInput.value.trim();
  let workerUrl;
  try {
    workerUrl = new URL(rawUrl);
  } catch {
    setDotConnectionStatus("Escribe una URL válida del Worker de Cloudflare.", false);
    return;
  }
  if (workerUrl.protocol !== "https:" || workerUrl.username || workerUrl.password ||
      workerUrl.search || workerUrl.hash || !["", "/", "/api/dot"].includes(workerUrl.pathname.replace(/\/+$/, ""))) {
    setDotConnectionStatus("La URL debe ser HTTPS y apuntar al Worker, sin rutas adicionales.", false);
    return;
  }
  if (accessToken.length < 32) {
    setDotConnectionStatus("El código privado debe tener al menos 32 caracteres.", false);
    return;
  }
  const config = { endpoint: `${workerUrl.origin}/api/dot`, accessToken };
  try {
    localStorage.setItem(DOT_CONFIG_KEY, JSON.stringify(config));
  } catch (error) {
    console.error("No se pudo guardar la configuración privada de Dot.", error);
    setDotConnectionStatus("No se pudo guardar en este dispositivo. Revisa el espacio disponible del navegador.", false);
    return;
  }
  dotAIConfig = config;
  dotSettings.open = false;
  setDotConnectionStatus("Configuración guardada en este dispositivo. Se validará al enviar tu próxima pregunta.", true);
});

dotDisconnectButton.addEventListener("click", () => {
  try {
    localStorage.removeItem(DOT_CONFIG_KEY);
  } catch (error) {
    console.error("No se pudo borrar la configuración privada de Dot.", error);
    setDotConnectionStatus("No se pudo borrar la configuración. Revisa los permisos del navegador.", true);
    return;
  }
  dotAIConfig = null;
  dotWorkerUrlInput.value = "";
  dotAccessTokenInput.value = "";
  dotSettings.open = true;
  setDotConnectionStatus("IA desconectada; Dot responderá con reglas locales.", false);
});

initializeDotConfiguration();

function normalizeSpanish(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function answerLocalQuestion(question) {
  const normalized = normalizeSpanish(question);
  const asksWhoOwesMe = /\b(quien(?:es)?\s+me\s+debe(?:n)?|me\s+debe(?:n)?)\b/.test(normalized);
  const asksWhoIDebt = /\b(?:a\s+quien(?:es)?(?:\s+le)?\s+debo(?:\s+dinero)?|debo\s+(?:dinero|pagar))\b/.test(normalized);
  if (/\b(credito|creditos|cobrar|cobro|cobros|por pagar|por cobrar|pendiente|pendientes)\b/.test(normalized) ||
      /\bdebo\s+(cobrar|pagar)\b/.test(normalized) ||
      /\ba quien\s+(le\s+)?(cobro|pago)\b/.test(normalized) ||
      asksWhoOwesMe || asksWhoIDebt) {
    const collectOnly = /\b(cobrar|cobro|por cobrar)\b/.test(normalized) || asksWhoOwesMe;
    const payOnly = /\b(pagar|pago|por pagar)\b/.test(normalized) ||
      (asksWhoIDebt && !collectOnly);
    let pending = credits.filter((credit) => credit.status === "pending");
    if (collectOnly && !payOnly) pending = pending.filter((credit) => credit.direction === "collect");
    if (payOnly && !collectOnly) pending = pending.filter((credit) => credit.direction === "pay");
    if (pending.length === 0) {
      if (collectOnly && !payOnly) return "No tienes créditos pendientes por cobrar.";
      if (payOnly && !collectOnly) return "No tienes créditos pendientes por pagar.";
      return "No tienes créditos pendientes por cobrar o pagar.";
    }
    const toCollect = pending.filter((credit) => credit.direction === "collect");
    const toPay = pending.filter((credit) => credit.direction === "pay");
    const totalCollect = toCollect.reduce((sum, credit) => sum + credit.amount, 0);
    const totalPay = toPay.reduce((sum, credit) => sum + credit.amount, 0);
    const details = pending.slice(0, 5).map((credit) =>
      `${credit.direction === "collect" ? "Cobrar a" : "Pagar a"} ${credit.party}: ${formatMoney(credit.amount)} (${formatReminderDate(new Date(credit.dueAt))})`
    );
    if (payOnly && !collectOnly) {
      return `Debes pagar a ${toPay.length} persona${toPay.length === 1 ? "" : "s"} (${formatMoney(totalPay)} en total):\n${details.join("\n")}`;
    }
    if (collectOnly && !payOnly) {
      return `Te deben ${formatMoney(totalCollect)} en total:\n${details.join("\n")}`;
    }
    return `Pendientes: ${toCollect.length} por cobrar (${formatMoney(totalCollect)}) y ${toPay.length} por pagar (${formatMoney(totalPay)}).\n${details.join("\n")}`;
  }
  if (/\b(hola|buenas|buenos dias|buenas tardes|buenas noches)\b/.test(normalized)) {
    return "¡Hola! Puedo resumir tus entradas y salidas por fecha, calcular el balance o mostrar los movimientos recientes. Por ejemplo: “¿Cuánto gasté esta semana?”";
  }
  if (/\b(ayuda|que puedes hacer|como te uso)\b/.test(normalized)) {
    return "Puedo consultar movimientos y créditos pendientes aquí. Prueba “¿Cuánto entró hoy?”, “¿Cuál es mi balance de este mes?”, “¿A quién le debo dinero?” o “¿Quién me debe?”. Para crear un crédito escribe “di a crédito 250 venta” o “me dieron a crédito 400 compra” y completa el recordatorio. Todo se calcula en este dispositivo.";
  }

  const { start, end, label } = getQuestionPeriod(normalized);
  let results = movements.filter((item) => item.date >= start && item.date <= end);
  const wantsOut = /\b(gasto|gastos|gaste|gastaste|salida|salidas|salio|salieron|egreso|egresos|pago|pague|pagaste|compre|compras)\b/.test(normalized);
  const wantsIn = /\b(entrada|entradas|entra|entro|entraron|ingreso|ingresos|ingrese|ingresaron|recibi|recibio|recibieron|venta|ventas|vendi|vendiste)\w*\b/.test(normalized);
  const wantsBalance = /\b(balance|saldo|diferencia|neto|tengo|quedo|quedan|resta|disponible)\b/.test(normalized);
  const wantsList = /\b(ultimo|ultimos|reciente|recientes|lista|listar|muestra|mostrar|detalle|movimientos|historial)\b/.test(normalized);

  if (wantsOut && !wantsIn) results = results.filter((item) => item.type === "Sale");
  else if (wantsIn && !wantsOut) results = results.filter((item) => item.type === "Entra");

  const periodNote = ` (${label})`;
  if (results.length === 0) {
    const typeNote = wantsOut && !wantsIn ? " de salida" : wantsIn && !wantsOut ? " de entrada" : "";
    return `No encontré movimientos${typeNote}${periodNote}.`;
  }

  const totalIn = results.filter((item) => item.type === "Entra").reduce((sum, item) => sum + item.amount, 0);
  const totalOut = results.filter((item) => item.type === "Sale").reduce((sum, item) => sum + item.amount, 0);
  const balance = totalIn - totalOut;
  if (wantsList) {
    const latest = [...results].sort((a, b) =>
      b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.id.localeCompare(a.id)
    ).slice(0, 5);
    const lines = latest.map((item) =>
      `${item.date} ${item.time} — ${item.type}: ${formatMoney(item.amount)} (${item.description})`
    );
    return `Estos son tus ${latest.length} movimientos más recientes${periodNote}:\n${lines.join("\n")}`;
  }
  if (/\b(mayor|mas grande|mas alto|mas alta)\b/.test(normalized)) {
    const largest = results.reduce((best, item) => item.amount > best.amount ? item : best);
    return `El movimiento mayor${periodNote} fue ${largest.type.toLowerCase()} de ${formatMoney(largest.amount)}: ${largest.description} (${largest.date}).`;
  }
  if (wantsBalance) {
    return `Resumen${periodNote}: entradas ${formatMoney(totalIn)}, salidas ${formatMoney(totalOut)} y balance neto ${formatMoney(balance)} en ${results.length} movimiento${results.length === 1 ? "" : "s"}.`;
  }
  if (wantsIn && !wantsOut) {
    return `Registraste ${results.length} entrada${results.length === 1 ? "" : "s"}${periodNote}, por un total de ${formatMoney(totalIn)}.`;
  }
  if (wantsOut && !wantsIn) {
    return `Registraste ${results.length} salida${results.length === 1 ? "" : "s"}${periodNote}, por un total de ${formatMoney(totalOut)}.`;
  }
  return `Resumen${periodNote}: ${results.length} movimiento${results.length === 1 ? "" : "s"}, entradas ${formatMoney(totalIn)}, salidas ${formatMoney(totalOut)} y balance neto ${formatMoney(balance)}.`;
}

function getQuestionPeriod(question) {
  const today = localDateString();
  if (/\b(ayer)\b/.test(question)) {
    const date = new Date();
    date.setDate(date.getDate() - 1);
    const day = localDateString(date);
    return { start: day, end: day, label: "ayer" };
  }
  if (/\b(semana|semanal|ultimos 7 dias|ultimas 7 dias)\b/.test(question)) {
    const endDate = new Date();
    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 6);
    return { start: localDateString(startDate), end: localDateString(endDate), label: "los últimos 7 días" };
  }
  if (/\b(mes|mensual)\b/.test(question)) {
    const now = new Date();
    const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    return { start, end: today, label: "este mes" };
  }
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const monthIndex = months.findIndex((month) => new RegExp(`\\b${month}\\b`).test(question));
  if (monthIndex >= 0) {
    const year = new Date().getFullYear();
    const start = `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
    const finalDay = new Date(year, monthIndex + 1, 0).getDate();
    const end = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(finalDay).padStart(2, "0")}`;
    return { start, end, label: months[monthIndex] };
  }
  return { start: today, end: today, label: "hoy" };
}

document.querySelector("#export-button").addEventListener("click", () => {
  if (movements.length === 0) {
    showMessage("Aún no hay movimientos para exportar.", true);
    return;
  }
  const columns = ["Fecha", "Hora", "Tipo", "Concepto / Descripción", "Monto", "Medio de pago", "Referencia", "Observaciones"];
  const lines = [columns, ...movements
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .map((item) => [item.date, item.time, item.type, item.description, item.amount.toFixed(2), item.payment, "", ""])]
    .map((row) => row.map(csvCell).join(";"));
  const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `orbint-movimientos-${localDateString()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showMessage("Copia CSV descargada; puedes abrirla en Excel.");
});

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

document.querySelector("#download-workbook-button").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  if (movements.length > 2000) {
    showMessage("El libro admite hasta 2,000 movimientos. Exporta CSV para guardar el resto.", true);
    return;
  }
  button.disabled = true;
  button.textContent = "Preparando Excel…";
  try {
    const workbook = await buildUpdatedWorkbook(movements);
    downloadBlob(workbook, `orbint-libro-caja-${localDateString()}.xlsx`);
    showMessage(`Excel actualizado con ${movements.length} movimiento${movements.length === 1 ? "" : "s"}.`);
  } catch (error) {
    console.error("No se pudo generar el libro de Excel actualizado.", error);
    showMessage(`No se pudo actualizar Excel: ${error.message}`, true);
  } finally {
    button.disabled = false;
    button.textContent = "Descargar Excel actualizado";
  }
});

async function buildUpdatedWorkbook(records) {
  const response = await fetch("./Prototipo_de_excel_control_caja.xlsx");
  if (!response.ok) throw new Error("No se encontró la plantilla Excel incluida en Orbint.");
  const sourceBytes = await response.arrayBuffer();
  const entries = readZipEntries(sourceBytes);
  const sheet = entries.find((entry) => entry.name === "xl/worksheets/sheet4.xml");
  if (!sheet) throw new Error("La plantilla no contiene la hoja MOVIMIENTOS CAJA esperada.");
  if (sheet.method !== 8) throw new Error("El formato de compresión de la plantilla no es compatible.");

  const sortedRecords = [...records].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Tu navegador no puede preparar el Excel. Actualiza Chrome o Edge.");
  }
  const sheetXml = await new Response(
    new Blob([sheet.data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))
  ).text();
  sheet.data = new TextEncoder().encode(fillCashSheet(sheetXml, sortedRecords));
  sheet.method = 0;
  return new Blob([writeZip(entries)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function fillCashSheet(xml, records) {
  const populatedRows = new Set();
  const updated = xml.replace(/<row\b[^>]*\br="(\d+)"[^>]*>[\s\S]*?<\/row>/g, (rowXml, rowNumberText) => {
    const rowNumber = Number(rowNumberText);
    const movement = records[rowNumber - 8];
    if (rowNumber < 8 || rowNumber > 2007 || !movement) return rowXml;
    populatedRows.add(rowNumber - 8);

    const [year, month, day] = movement.date.split("-").map(Number);
    const excelDate = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86400000);
    const [hour = 0, minute = 0] = movement.time.split(":").map(Number);
    const excelTime = (hour * 3600 + minute * 60) / 86400;
    let result = rowXml;
    result = setExcelCell(result, `A${rowNumber}`, "83", "n", String(excelDate));
    result = setExcelCell(result, `B${rowNumber}`, "84", "n", String(excelTime));
    result = setExcelCell(result, `C${rowNumber}`, "85", "inlineStr", movement.type);
    result = setExcelCell(result, `D${rowNumber}`, "86", "inlineStr", movement.description);
    result = setExcelCell(result, `E${rowNumber}`, "90", "n", movement.amount.toFixed(2));
    result = setExcelCell(result, `F${rowNumber}`, "85", "inlineStr", movement.payment);
    result = setExcelCell(result, `G${rowNumber}`, "85", "inlineStr", "");
    result = setExcelCell(result, `I${rowNumber}`, "86", "inlineStr", "");
    return result;
  });
  if (populatedRows.size !== records.length) {
    throw new Error("La plantilla no tiene suficientes filas disponibles para todos los movimientos.");
  }
  return updated;
}

function setExcelCell(rowXml, reference, style, type, value) {
  const escapedRef = reference.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const cellPattern = new RegExp(`<c\\s+r="${escapedRef}"[^>]*?(?:\\/>|>[\\s\\S]*?<\\/c>)`);
  const cellValue = type === "inlineStr"
    ? `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
    : `<c r="${reference}" s="${style}" t="n"><v>${value}</v></c>`;
  const replaced = rowXml.replace(cellPattern, cellValue);
  if (replaced === rowXml) throw new Error(`No se encontró la celda ${reference} en la plantilla.`);
  return replaced;
}

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  })[character]);
}

function readZipEntries(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let endOffset = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset < 0) throw new Error("El archivo Excel incluido no es un ZIP válido.");
  const entryCount = view.getUint16(endOffset + 10, true);
  let centralOffset = view.getUint32(endOffset + 16, true);
  const decoder = new TextDecoder();
  const entries = [];

  for (let index = 0; index < entryCount; index++) {
    if (view.getUint32(centralOffset, true) !== 0x02014b50) throw new Error("El índice interno del Excel está dañado.");
    const flags = view.getUint16(centralOffset + 8, true);
    const method = view.getUint16(centralOffset + 10, true);
    const time = view.getUint16(centralOffset + 12, true);
    const date = view.getUint16(centralOffset + 14, true);
    const crc = view.getUint32(centralOffset + 16, true);
    const compressedSize = view.getUint32(centralOffset + 20, true);
    const uncompressedSize = view.getUint32(centralOffset + 24, true);
    const nameLength = view.getUint16(centralOffset + 28, true);
    const extraLength = view.getUint16(centralOffset + 30, true);
    const commentLength = view.getUint16(centralOffset + 32, true);
    const localOffset = view.getUint32(centralOffset + 42, true);
    const name = decoder.decode(bytes.subarray(centralOffset + 46, centralOffset + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    entries.push({
      name, flags, method, time, date, crc, compressedSize, uncompressedSize,
      data: bytes.slice(dataStart, dataStart + compressedSize),
    });
    centralOffset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function writeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const entry of entries) {
    const name = new TextEncoder().encode(entry.name);
    const isModified = entry.method === 0 && entry.name === "xl/worksheets/sheet4.xml";
    const data = entry.data;
    const crc = isModified ? crc32(data) : entry.crc;
    const uncompressedSize = isModified ? data.length : entry.uncompressedSize;
    const method = isModified ? 0 : entry.method;
    const local = new Uint8Array(30 + name.length + data.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, method, true);
    localView.setUint16(10, entry.time, true);
    localView.setUint16(12, entry.date, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, uncompressedSize, true);
    localView.setUint16(26, name.length, true);
    localView.setUint16(28, 0, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    localParts.push(local);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, method, true);
    centralView.setUint16(12, entry.time, true);
    centralView.setUint16(14, entry.date, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, uncompressedSize, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);
    central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, localOffset, true);
  endView.setUint16(20, 0, true);
  return concatenate([...localParts, ...centralParts, end]);
}

function concatenate(parts) {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function beginClearConfirmation() {
  if (movements.length === 0) {
    showMessage("No hay movimientos de caja que borrar.", true);
    return;
  }
  if (movements.length > 2000) {
    showMessage("No se puede borrar: el Excel de respaldo admite hasta 2,000 movimientos. Descarga un CSV antes de borrar o reduce la cantidad.", true);
    return;
  }
  pendingClearSnapshot = [...movements];
  clearBackupReady = false;
  clearConfirmationMessage.textContent =
    `Orbint preparará un Excel de respaldo con los ${pendingClearSnapshot.length} movimientos de caja. No se borrarán hasta que descargues el respaldo y confirmes en el siguiente paso.`;
  backupClearButton.hidden = false;
  backupClearButton.disabled = false;
  backupClearButton.textContent = "Descargar respaldo Excel";
  confirmClearButton.hidden = true;
  clearConfirmationDialog.showModal();
  backupClearButton.focus();
}

cancelClearButton.addEventListener("click", () => {
  pendingClearSnapshot = null;
  clearBackupReady = false;
  clearConfirmationDialog.close();
  showMessage("Se canceló el borrado. Tus movimientos siguen guardados.");
});

backupClearButton.addEventListener("click", async () => {
  if (!pendingClearSnapshot || pendingClearSnapshot.length === 0) return;
  backupClearButton.disabled = true;
  backupClearButton.textContent = "Preparando Excel…";
  try {
    const workbook = await buildUpdatedWorkbook(pendingClearSnapshot);
    const backupName = `orbint-respaldo-antes-de-borrar-${localDateString()}.xlsx`;
    downloadBlob(workbook, backupName);
    clearBackupReady = true;
    clearConfirmationMessage.textContent =
      `Se preparó y descargó ${backupName} con ${pendingClearSnapshot.length} movimientos. Revisa que aparezca en Descargas; solo después confirma el borrado.`;
    backupClearButton.hidden = true;
    confirmClearButton.hidden = false;
    confirmClearButton.focus();
  } catch (error) {
    console.error("No se pudo preparar el Excel de respaldo; se canceló el borrado.", error);
    clearConfirmationMessage.textContent =
      `No se pudo preparar el Excel de respaldo: ${error.message} No se borró ningún movimiento.`;
    backupClearButton.disabled = false;
    backupClearButton.textContent = "Intentar respaldo de nuevo";
    showMessage("No se pudo crear el respaldo; tus movimientos siguen guardados.", true);
  }
});

confirmClearButton.addEventListener("click", () => {
  if (!clearBackupReady || !pendingClearSnapshot) {
    showMessage("Primero descarga el Excel de respaldo.", true);
    return;
  }
  if (JSON.stringify(movements) !== JSON.stringify(pendingClearSnapshot)) {
    pendingClearSnapshot = null;
    clearBackupReady = false;
    clearConfirmationDialog.close();
    showMessage("Los movimientos cambiaron después del respaldo. No se borró nada; inicia de nuevo para guardar una copia actualizada.", true);
    return;
  }
  const previous = movements;
  movements = [];
  if (!saveMovements()) {
    movements = previous;
    render();
    return;
  }
  render();
  pendingClearSnapshot = null;
  clearBackupReady = false;
  clearConfirmationDialog.close();
  showMessage("Movimientos borrados. El respaldo Excel permanece en Descargas.");
});

document.querySelector("#clear-button").addEventListener("click", beginClearConfirmation);

clearConfirmationDialog.addEventListener("cancel", () => {
  pendingClearSnapshot = null;
  clearBackupReady = false;
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  document.querySelector("#install-button").hidden = false;
});

document.querySelector("#install-button").addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  document.querySelector("#install-button").hidden = true;
});

dateInput.value = localDateString();
render();
renderCredits();
updateNotificationButton();
checkDueReminders();

if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./service-worker.js").catch((error) => {
    console.error("No se pudo activar el modo sin conexión.", error);
  });
}
