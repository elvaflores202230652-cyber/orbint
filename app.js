const STORAGE_KEY = "orbint.movements.v1";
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

let movements = loadMovements();
let deferredInstallPrompt = null;
let recognition = null;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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

function parseCommand(raw) {
  const source = raw.trim();
  const normalized = source.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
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
    deleteButton.addEventListener("click", () => deleteMovement(item.id));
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
  const parsed = parseCommand(commandInput.value);
  if (parsed.error) {
    showMessage(parsed.error, true);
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

dotChatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = dotChatInput.value.trim();
  if (!question) return;
  addChatMessage("Tú", question, true);
  addChatMessage("Dot", answerLocalQuestion(question), false);
  dotChatInput.value = "";
  dotChatInput.focus();
});

function addChatMessage(author, text, isUser) {
  const paragraph = document.createElement("p");
  paragraph.className = `chat-message ${isUser ? "user-message" : "dot-message"}`;
  const label = document.createElement("strong");
  label.textContent = author;
  paragraph.append(label, document.createTextNode(text));
  dotChatLog.append(paragraph);
  dotChatLog.scrollTop = dotChatLog.scrollHeight;
}

function normalizeSpanish(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function answerLocalQuestion(question) {
  const normalized = normalizeSpanish(question);
  if (/\b(hola|buenas|buenos dias|buenas tardes|buenas noches)\b/.test(normalized)) {
    return "¡Hola! Puedo resumir tus entradas y salidas por fecha, calcular el balance o mostrar los movimientos recientes. Por ejemplo: “¿Cuánto gasté esta semana?”";
  }
  if (/\b(ayuda|que puedes hacer|como te uso)\b/.test(normalized)) {
    return "Puedo consultar los movimientos guardados aquí: “¿Cuánto entró hoy?”, “¿Cuánto gasté esta semana?”, “¿Cuál es mi balance de este mes?” o “Muéstrame los últimos movimientos”. Todo se calcula en este dispositivo.";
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

document.querySelector("#clear-button").addEventListener("click", () => {
  if (movements.length === 0) {
    showMessage("No hay movimientos que borrar.", true);
    return;
  }
  if (!window.confirm(`¿Borrar los ${movements.length} movimientos guardados en este dispositivo? Esta acción no se puede deshacer.`)) return;
  const previous = movements;
  movements = [];
  if (saveMovements()) showMessage("Movimientos borrados.");
  else movements = previous;
  render();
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

if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./service-worker.js").catch((error) => {
    console.error("No se pudo activar el modo sin conexión.", error);
  });
}
