const STORAGE_KEY = "coldchain-monitor-v1";
const CRITICAL_MARGIN = 2;

const sampleShipments = [
  {
    id: "SHP-101",
    cargoType: "Fresh produce",
    source: "Mumbai",
    destination: "Pune",
    minTemperature: 2,
    maxTemperature: 8,
    status: "Active",
    icon: "❋",
    iconClass: "produce",
    readings: [
      { timestamp: "2026-12-02T08:00:00", temperature: 5.2 },
      { timestamp: "2026-12-02T08:15:00", temperature: 5.4 },
      { timestamp: "2026-12-02T08:30:00", temperature: 9.1 },
    ],
  },
  {
    id: "SHP-102",
    cargoType: "Dairy products",
    source: "Nashik",
    destination: "Mumbai",
    minTemperature: 1,
    maxTemperature: 5,
    status: "Active",
    icon: "◒",
    iconClass: "dairy",
    readings: [
      { timestamp: "2026-12-02T08:05:00", temperature: 3.4 },
      { timestamp: "2026-12-02T08:20:00", temperature: 3.7 },
      { timestamp: "2026-12-02T08:35:00", temperature: 3.6 },
    ],
  },
  {
    id: "SHP-103",
    cargoType: "Frozen seafood",
    source: "Kochi",
    destination: "Bengaluru",
    minTemperature: -22,
    maxTemperature: -18,
    status: "Active",
    icon: "⌁",
    iconClass: "seafood",
    readings: [
      { timestamp: "2026-12-02T07:55:00", temperature: -20.5 },
      { timestamp: "2026-12-02T08:10:00", temperature: -20.1 },
      { timestamp: "2026-12-02T08:25:00", temperature: -17.2 },
    ],
  },
  {
    id: "SHP-104",
    cargoType: "Vaccines",
    source: "Hyderabad",
    destination: "Chennai",
    minTemperature: 2,
    maxTemperature: 8,
    status: "Active",
    icon: "✚",
    iconClass: "pharma",
    readings: [
      { timestamp: "2026-12-02T08:02:00", temperature: 4.2 },
      { timestamp: "2026-12-02T08:17:00", temperature: 4.5 },
      { timestamp: "2026-12-02T08:32:00", temperature: 4.6 },
    ],
  },
  {
    id: "SHP-105",
    cargoType: "Frozen desserts",
    source: "Pune",
    destination: "Goa",
    minTemperature: -20,
    maxTemperature: -16,
    status: "Active",
    icon: "✳",
    iconClass: "dairy",
    readings: [
      { timestamp: "2026-12-02T07:50:00", temperature: -18.2 },
      { timestamp: "2026-12-02T08:05:00", temperature: -15.1 },
      { timestamp: "2026-12-02T08:20:00", temperature: -13.5 },
    ],
  },
  {
    id: "SHP-106",
    cargoType: "Leafy greens",
    source: "Mysuru",
    destination: "Bengaluru",
    minTemperature: 2,
    maxTemperature: 7,
    status: "Active",
    icon: "❋",
    iconClass: "produce",
    readings: [
      { timestamp: "2026-12-02T08:04:00", temperature: 4.1 },
      { timestamp: "2026-12-02T08:19:00", temperature: 4.4 },
      { timestamp: "2026-12-02T08:34:00", temperature: 4.2 },
    ],
  },
];

let state;
let activeView = "dashboard";
let shipmentFilter = "all";
let alertFilter = "open";
let searchTerm = "";
let toastTimer;

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [
  ...parent.querySelectorAll(selector),
];

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    state = saved
      ? JSON.parse(saved)
      : { shipments: structuredClone(sampleShipments), alerts: [] };
    if (!Array.isArray(state.shipments) || !Array.isArray(state.alerts))
      throw new Error("Saved shipment data is incomplete.");
    state.shipments.forEach((shipment) => {
      if (!Array.isArray(shipment.readings)) shipment.readings = [];
    });
    syncAlertsFromReadings();
    saveState();
    return true;
  } catch (error) {
    console.error("Unable to load ColdChain data", error);
    showFatalError(
      "Shipment data could not be loaded. Check browser storage and refresh the page.",
    );
    return false;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error("Unable to save ColdChain data", error);
    showToast("Couldn’t save changes. Check browser storage settings.");
    return false;
  }
}

function showFatalError(message) {
  const error = document.createElement("div");
  error.className = "fatal-error";
  error.setAttribute("role", "alert");
  error.innerHTML = `<strong>We couldn’t open your shipment data.</strong><span>${escapeHtml(message)}</span><button type="button" onclick="location.reload()">Try again</button>`;
  document.body.prepend(error);
}

function evaluateTemperature(temperature, shipment) {
  if (
    temperature >= shipment.minTemperature &&
    temperature <= shipment.maxTemperature
  )
    return "normal";
  const beyondLimit =
    temperature < shipment.minTemperature
      ? shipment.minTemperature - temperature
      : temperature - shipment.maxTemperature;
  return beyondLimit >= CRITICAL_MARGIN ? "critical" : "warning";
}

function syncAlertsFromReadings() {
  state.shipments.forEach((shipment) => {
    shipment.readings.forEach((reading) => {
      if (evaluateTemperature(reading.temperature, shipment) === "normal")
        return;
      const exists = state.alerts.some(
        (alert) =>
          alert.shipmentId === shipment.id &&
          alert.timestamp === reading.timestamp,
      );
      if (!exists) {
        state.alerts.push({
          id: `ALT-${shipment.id}-${new Date(reading.timestamp).getTime()}`,
          shipmentId: shipment.id,
          temperature: reading.temperature,
          timestamp: reading.timestamp,
          severity: evaluateTemperature(reading.temperature, shipment),
          status: "Active",
        });
      }
    });
  });
}

function latestReading(shipment) {
  return [...shipment.readings].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
  )[0];
}

function shipmentStatus(shipment) {
  const latest = latestReading(shipment);
  return latest ? evaluateTemperature(latest.temperature, shipment) : "normal";
}

function statusLabel(status) {
  return status === "normal"
    ? "Normal"
    : status === "critical"
      ? "Critical"
      : "Warning";
}

function formatTime(value, options = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  }).format(date);
}

function formatTemp(value) {
  return Number(value).toFixed(1);
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
}

function cargoIcon(shipment) {
  return `<span class="cargo-icon ${escapeHtml(shipment.iconClass || "produce")}">${escapeHtml(shipment.icon || "❄")}</span>`;
}

function shipmentCell(shipment) {
  return `<div class="shipment-cell">${cargoIcon(shipment)}<span class="shipment-meta"><strong>${escapeHtml(shipment.id)}</strong><small>${escapeHtml(shipment.cargoType)}</small></span></div>`;
}

function alertShipment(alert) {
  return state.shipments.find((shipment) => shipment.id === alert.shipmentId);
}

function openAlerts() {
  return state.alerts.filter((alert) => alert.status !== "Resolved");
}

function renderDashboard() {
  const violations = state.shipments.filter(
    (shipment) => shipmentStatus(shipment) !== "normal",
  ).length;
  const openCount = openAlerts().length;
  $("#total-stat").textContent = state.shipments.filter(
    (shipment) => shipment.status === "Active",
  ).length;
  $("#violation-stat").textContent = violations;
  $("#unresolved-stat").textContent = openCount;
  $("#shipment-nav-count").textContent = state.shipments.length;
  $("#alert-nav-count").textContent = openCount;
  $("#shipment-count-badge").textContent = state.shipments.length;
  $("#attention-count").textContent = openCount;
  const shipments = [...state.shipments]
    .sort((a, b) => {
      const rank = { critical: 0, warning: 1, normal: 2 };
      return rank[shipmentStatus(a)] - rank[shipmentStatus(b)];
    })
    .slice(0, 4);
  $("#shipment-rows").innerHTML = shipments
    .map((shipment) => {
      const latest = latestReading(shipment);
      const status = shipmentStatus(shipment);
      return `<tr data-shipment="${escapeHtml(shipment.id)}" tabindex="0" aria-label="View ${escapeHtml(shipment.id)} details"><td>${shipmentCell(shipment)}</td><td><span class="route-cell">${escapeHtml(shipment.source)} <span>→</span> ${escapeHtml(shipment.destination)}</span></td><td><strong class="temp-value">${formatTemp(latest?.temperature ?? 0)} <small>°C</small></strong><span class="temp-range">Range ${shipment.minTemperature}° to ${shipment.maxTemperature}°</span></td><td><span class="status ${status}">${statusLabel(status)}</span></td><td class="row-arrow">›</td></tr>`;
    })
    .join("");
  $("#mobile-shipment-list").innerHTML = shipments
    .map((shipment) => {
      const latest = latestReading(shipment);
      const status = shipmentStatus(shipment);
      return `<div class="mobile-ship-row" data-shipment="${escapeHtml(shipment.id)}" tabindex="0" role="button" aria-label="View ${escapeHtml(shipment.id)} details">${cargoIcon(shipment)}<div class="mobile-ship-main"><div class="mobile-ship-head"><strong>${escapeHtml(shipment.id)}</strong><span class="status ${status}">${statusLabel(status)}</span></div><div class="mobile-ship-route">${escapeHtml(shipment.source)} → ${escapeHtml(shipment.destination)}</div></div><div class="mobile-ship-temp"><strong>${formatTemp(latest?.temperature ?? 0)}°C</strong><small>${shipment.minTemperature}°–${shipment.maxTemperature}°C</small></div></div>`;
    })
    .join("");
  const attention = openAlerts()
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 4);
  $("#attention-list").innerHTML = attention
    .map((alert) => alertItem(alert, true))
    .join("");
  $("#no-attention").classList.toggle("hidden", attention.length > 0);
  $("#last-updated").textContent =
    `Updated ${new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" }).format(new Date())}`;
}

function alertItem(alert, compact = false) {
  const shipment = alertShipment(alert);
  const cargo = shipment?.cargoType || "Unknown cargo";
  const severity = alert.severity === "critical" ? "critical" : "";
  const actions =
    alert.status === "Active"
      ? `<button class="mini-action" data-alert-action="acknowledge" data-alert-id="${escapeHtml(alert.id)}">Acknowledge</button>`
      : `<span class="alert-status acknowledged">Acknowledged</span>`;
  if (compact)
    return `<div class="alert-item"><span class="alert-mark ${severity}">${alert.severity === "critical" ? "!" : "⌁"}</span><div class="alert-copy"><strong>${escapeHtml(alert.shipmentId)} · ${formatTemp(alert.temperature)}°C</strong><p>${escapeHtml(cargo)} temperature ${alert.temperature < (shipment?.minTemperature ?? 0) ? "below" : "above"} range</p><small>${formatTime(alert.timestamp)}</small></div>${actions}</div>`;
  return `<article class="full-alert"><span class="alert-mark ${severity}">${alert.severity === "critical" ? "!" : "⌁"}</span><div class="full-alert-copy"><strong>${escapeHtml(alert.shipmentId)} · Temperature ${alert.temperature < (shipment?.minTemperature ?? 0) ? "below" : "above"} range</strong><p>${escapeHtml(cargo)} · Recorded at ${formatTemp(alert.temperature)}°C · Range ${shipment?.minTemperature ?? "–"}° to ${shipment?.maxTemperature ?? "–"}°C</p><small>${formatTime(alert.timestamp, { year: "numeric" })}</small></div><span class="status ${severity || "warning"}">${statusLabel(severity || "warning")} alert</span><span class="alert-status ${alert.status.toLowerCase()}">${escapeHtml(alert.status)}</span><div class="alert-actions">${alert.status === "Active" ? `<button data-alert-action="acknowledge" data-alert-id="${escapeHtml(alert.id)}">Acknowledge</button>` : ""}${alert.status !== "Resolved" ? `<button data-alert-action="resolve" data-alert-id="${escapeHtml(alert.id)}">Resolve</button>` : ""}<button data-open-shipment="${escapeHtml(alert.shipmentId)}">Details</button></div></article>`;
}

function renderShipments() {
  const filtered = state.shipments.filter((shipment) => {
    const status = shipmentStatus(shipment);
    const matchesFilter = shipmentFilter === "all" || status === shipmentFilter;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !query ||
      `${shipment.id} ${shipment.cargoType} ${shipment.source} ${shipment.destination}`
        .toLowerCase()
        .includes(query);
    return matchesFilter && matchesSearch;
  });
  $("#all-shipments-list").innerHTML =
    filtered
      .map((shipment) => {
        const latest = latestReading(shipment);
        const status = shipmentStatus(shipment);
        return `<article class="shipment-card" data-shipment="${escapeHtml(shipment.id)}" tabindex="0" role="button" aria-label="View ${escapeHtml(shipment.id)} details"><div class="shipment-card-top">${shipmentCell(shipment)}<span class="status ${status}">${statusLabel(status)}</span></div><p class="card-route">${escapeHtml(shipment.source)} <span>→</span> ${escapeHtml(shipment.destination)}</p><div class="card-temp-row"><strong class="card-temp">${formatTemp(latest?.temperature ?? 0)} <small>°C</small></strong><span>Safe range ${shipment.minTemperature}° to ${shipment.maxTemperature}°C</span></div></article>`;
      })
      .join("") ||
    `<div class="empty-state"><div class="empty-illustration">⌕</div><strong>No shipments match</strong><span>Try another search or status.</span></div>`;
}

function renderAlerts() {
  const filtered = state.alerts
    .filter((alert) => {
      if (alertFilter === "all") return true;
      if (alertFilter === "open") return alert.status !== "Resolved";
      return alert.status === alertFilter;
    })
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  $("#all-alerts-list").innerHTML = filtered
    .map((alert) => alertItem(alert, false))
    .join("");
  $("#no-alerts").classList.toggle("hidden", filtered.length > 0);
  $("#alert-summary-text").textContent =
    `${openAlerts().length} open alert${openAlerts().length === 1 ? "" : "s"}`;
}

function renderAll() {
  renderDashboard();
  renderShipments();
  renderAlerts();
}

function setView(view) {
  activeView = view;
  $$(".view-panel").forEach((panel) => panel.classList.add("hidden"));
  $(`#${view}-view`).classList.remove("hidden");
  $$("[data-view]").forEach((button) =>
    button.classList.toggle("active", button.dataset.view === view),
  );
  const headings = {
    dashboard: [
      "Overview",
      "Good morning, team",
      "Here’s what’s happening across your cold chain today.",
    ],
    shipments: [
      "Shipments",
      "Your shipment network",
      "Track every trip and its current temperature.",
    ],
    alerts: [
      "Alerts",
      "Alert center",
      "Review excursions and keep your team in the loop.",
    ],
  };
  $("#breadcrumb-view").textContent = headings[view][0];
  $("#page-title").innerHTML =
    `${headings[view][1]}${view === "dashboard" ? ' <span class="wave">✳</span>' : ""}`;
  $("#page-subtitle").textContent = headings[view][2];
  $("#simulate-button").classList.toggle("hidden", view === "alerts");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openShipmentDetails(shipmentId) {
  const shipment = state.shipments.find((item) => item.id === shipmentId);
  if (!shipment) return;
  const readings = [...shipment.readings].sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp),
  );
  const alerts = state.alerts
    .filter((alert) => alert.shipmentId === shipmentId)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const latest = latestReading(shipment);
  const status = shipmentStatus(shipment);
  $("#modal-content").innerHTML =
    `<span class="modal-eyebrow">SHIPMENT DETAILS</span><div class="modal-title-row">${shipmentCell(shipment)}<span class="status ${status}">${statusLabel(status)}</span></div><p class="modal-subtitle">${escapeHtml(shipment.source)} → ${escapeHtml(shipment.destination)} · ${escapeHtml(shipment.status)} shipment</p><div class="detail-overview"><div class="detail-metric"><span>Latest reading</span><strong>${formatTemp(latest?.temperature ?? 0)}°C</strong></div><div class="detail-metric"><span>Safe temperature</span><strong>${shipment.minTemperature}° to ${shipment.maxTemperature}°C</strong></div><div class="detail-metric"><span>Temperature status</span><strong>${statusLabel(status)}</strong></div></div><h3 class="modal-section-title">Temperature history</h3><table class="history-table"><thead><tr><th>TIME</th><th>READING</th><th>ALLOWED RANGE</th><th>STATUS</th></tr></thead><tbody>${readings
      .map((reading) => {
        const readingStatus = evaluateTemperature(
          reading.temperature,
          shipment,
        );
        return `<tr><td>${formatTime(reading.timestamp, { year: "numeric" })}</td><td class="${readingStatus === "normal" ? "" : "reading-alert"}">${formatTemp(reading.temperature)}°C</td><td>${shipment.minTemperature}°–${shipment.maxTemperature}°C</td><td><span class="status ${readingStatus}">${statusLabel(readingStatus)}</span></td></tr>`;
      })
      .join("")}</tbody></table>${
      alerts.length
        ? `<h3 class="modal-section-title">Related alerts</h3><div class="modal-alerts">${alerts
            .slice(0, 3)
            .map(
              (alert) =>
                `<div class="modal-alert"><span class="status ${alert.severity}">${statusLabel(alert.severity)}</span><span>${formatTemp(alert.temperature)}°C recorded ${formatTime(alert.timestamp, { year: "numeric" })}</span><span class="alert-status ${alert.status.toLowerCase()}">${escapeHtml(alert.status)}</span></div>`,
            )
            .join("")}</div>`
        : ""
    }`;
  $("#detail-modal").classList.remove("hidden");
  $("#modal-close").focus();
}

function closeModal() {
  $("#detail-modal").classList.add("hidden");
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function changeAlertStatus(alertId, action) {
  const alert = state.alerts.find((item) => item.id === alertId);
  if (!alert) return;
  alert.status = action === "acknowledge" ? "Acknowledged" : "Resolved";
  saveState();
  renderAll();
  const verb = action === "acknowledge" ? "acknowledged" : "resolved";
  showToast(`Alert ${verb}. Your dashboard is up to date.`);
}

function simulateReading() {
  const shipment =
    state.shipments[Math.floor(Math.random() * state.shipments.length)];
  const reading = {
    timestamp: new Date().toISOString(),
    temperature:
      Math.random() < 0.45
        ? Number(
            (shipment.maxTemperature + 0.5 + Math.random() * 2.5).toFixed(1),
          )
        : Number(
            (
              (shipment.minTemperature + shipment.maxTemperature) / 2 +
              (Math.random() - 0.5) * 1.5
            ).toFixed(1),
          ),
  };
  shipment.readings.push(reading);
  syncAlertsFromReadings();
  saveState();
  renderAll();
  showToast(
    evaluateTemperature(reading.temperature, shipment) === "normal"
      ? `New reading saved for ${shipment.id}: ${formatTemp(reading.temperature)}°C.`
      : `Temperature excursion detected for ${shipment.id}.`,
  );
}

function bindEvents() {
  $$("[data-view]").forEach((button) =>
    button.addEventListener("click", () => setView(button.dataset.view)),
  );
  $$("[data-go]").forEach((button) =>
    button.addEventListener("click", () => setView(button.dataset.go)),
  );
  $("#simulate-button").addEventListener("click", simulateReading);
  $("#shipment-search").addEventListener("input", (event) => {
    searchTerm = event.target.value;
    renderShipments();
  });
  $("#shipment-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    shipmentFilter = button.dataset.filter;
    $$("#shipment-filters .filter-chip").forEach((chip) =>
      chip.classList.toggle("selected", chip === button),
    );
    renderShipments();
  });
  $("#alert-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    alertFilter = button.dataset.filter;
    $$("#alert-filters .filter-chip").forEach((chip) =>
      chip.classList.toggle("selected", chip === button),
    );
    renderAlerts();
  });
  document.addEventListener("click", (event) => {
    const statusButton = event.target.closest("[data-alert-action]");
    if (statusButton)
      changeAlertStatus(
        statusButton.dataset.alertId,
        statusButton.dataset.alertAction,
      );
    const shipmentTrigger = event.target.closest("[data-shipment]");
    if (shipmentTrigger) openShipmentDetails(shipmentTrigger.dataset.shipment);
    const detailTrigger = event.target.closest("[data-open-shipment]");
    if (detailTrigger) openShipmentDetails(detailTrigger.dataset.openShipment);
  });
  document.addEventListener("keydown", (event) => {
    if (
      (event.key === "Enter" || event.key === " ") &&
      event.target.matches("[data-shipment]")
    ) {
      event.preventDefault();
      openShipmentDetails(event.target.dataset.shipment);
    }
    if (event.key === "Escape") closeModal();
  });
  $("#modal-close").addEventListener("click", closeModal);
  $("#detail-modal").addEventListener("click", (event) => {
    if (event.target.id === "detail-modal") closeModal();
  });
  $("#help-button").addEventListener("click", () =>
    showToast(
      "Training demo · Sample readings only · Temperatures shown in °C.",
    ),
  );
}

function init() {
  const date = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  $("#today-label").textContent = date.toUpperCase();
  if (!loadState()) return;
  bindEvents();
  renderAll();
}

init();
