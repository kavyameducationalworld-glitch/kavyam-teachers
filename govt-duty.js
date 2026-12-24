// govt-duty.js — Kavyam Educational World (Govt. Duty: Training, Board Assessment, Election Duty + Optional Order/Certificate)

const DUTY_ROLE_OPTIONS = {
  training: ["તાલીમાર્થી", "રિસોર્સ પર્સન", "માસ્ટર ટ્રેનર", "અન્ય"],
  assessment: ["પરીક્ષક", "મોડરેટર", "સબ કોર્ડિનેટર"],
  election: ["પ્રિસાઇડીંગ", "આસિસ્ટન્ટ પ્રિસાઇડીંગ", "PO1", "PO2", "Ladies Polling", "Zonal", "Trainer"]
};

const ELECTION_TYPES = [
  "વિધાનસભા",
  "લોકસભા",
  "ગ્રામ પંચાયત",
  "જિલ્લા પંચાયત",
  "તાલુકા પંચાયત",
  "નગરપાલિકા"
];

let activeDutySubTab = "training";
let dutyFormOpen = false;
let editingDutyId = null;

function ensureGovtDutyStore() {
  if (!Array.isArray(appData.govtDuties)) appData.govtDuties = [];
  return appData.govtDuties;
}

function calcDutyDays(fromISO, toISO) {
  if (!fromISO || !toISO) return "";
  const a = new Date(fromISO + "T00:00:00");
  const b = new Date(toISO + "T00:00:00");
  if (isNaN(a) || isNaN(b) || b < a) return "";
  return Math.floor((b - a) / 86400000) + 1;
}

function readScanFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    if (file.size > 2.5 * 1024 * 1024) {
      return reject(new Error("ફાઇલ 2.5 MB થી નાની રાખો (મોબાઇલમાં ફોટો crop/compress કરીને અપલોડ કરો)."));
    }
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name,
      type: file.type || "application/octet-stream",
      dataUrl: reader.result
    });
    reader.onerror = () => reject(new Error("ફાઇલ વાંચી શકાઈ નહીં."));
    reader.readAsDataURL(file);
  });
}

function openScanPreview(recordId, docKey) {
  const rec = ensureGovtDutyStore().find(x => x.id === recordId);
  const doc = rec?.[docKey];
  if (!doc || !doc.dataUrl) return;
  const win = window.open("", "_blank");
  if (!win) {
    if (typeof showToast === "function") showToast("Popup block છે — browser માં allow કરો.", "⚠️");
    return;
  }
  if (doc.type.startsWith("image/")) {
    win.document.write(`<!DOCTYPE html><html><head><title>${doc.name || "Scan"}</title></head><body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh"><img src="${doc.dataUrl}" style="max-width:100%;max-height:100vh;object-fit:contain"></body></html>`);
  } else {
    win.document.write(`<!DOCTYPE html><html><head><title>${doc.name || "Document"}</title></head><body style="margin:0"><iframe src="${doc.dataUrl}" style="width:100vw;height:100vh;border:0"></iframe></body></html>`);
  }
  win.document.close();
}

function switchDutySubTab(sub) {
  activeDutySubTab = sub;
  dutyFormOpen = false;
  editingDutyId = null;
  renderGovtDutyView();
}

function toggleDutyForm(id = null) {
  editingDutyId = id;
  dutyFormOpen = id ? true : !dutyFormOpen;
  renderGovtDutyView();
}

function autoFillDutyDays() {
  const f = document.getElementById("dutyFromDate")?.value || "";
  const t = document.getElementById("dutyToDate")?.value || "";
  const dEl = document.getElementById("dutyDays");
  const calc = calcDutyDays(f, t);
  if (dEl && calc !== "") dEl.value = calc;
}

async function saveGovtDutyRecord(e) {
  e.preventDefault();
  try {
    const store = ensureGovtDutyStore();
    const existing = editingDutyId ? store.find(x => x.id === editingDutyId) : null;

    const fromDate = (document.getElementById("dutyFromDate")?.value || "").trim();
    const toDate = (document.getElementById("dutyToDate")?.value || "").trim();
    const daysRaw = (document.getElementById("dutyDays")?.value || "").trim();
    const days = daysRaw || String(calcDutyDays(fromDate, toDate) || "");

    const orderFile = document.getElementById("dutyOrderFile")?.files?.[0] || null;
    const certFile = document.getElementById("dutyCertFile")?.files?.[0] || null;
    const removeOrder = Boolean(document.getElementById("dutyRemoveOrder")?.checked);
    const removeCert = Boolean(document.getElementById("dutyRemoveCert")?.checked);

    let orderScan = existing?.orderScan || null;
    let certScan = existing?.certScan || null;

    if (removeOrder) orderScan = null;
    if (orderFile) orderScan = await readScanFileAsDataUrl(orderFile);

    if (removeCert) certScan = null;
    if (certFile) certScan = await readScanFileAsDataUrl(certFile);

    const rec = {
      id: existing ? existing.id : ("duty_" + Date.now() + "_" + Math.floor(Math.random() * 10000)),
      category: activeDutySubTab,
      role: (document.getElementById("dutyRole")?.value || "").trim(),
      electionType: activeDutySubTab === "election" ? (document.getElementById("dutyElectionType")?.value || "") : "",
      fromDate,
      toDate,
      days,
      subject: activeDutySubTab !== "election" ? (document.getElementById("dutySubject")?.value || "").trim() : "",
      venue: (document.getElementById("dutyVenue")?.value || "").trim(),
      orderScan,
      certScan,
      createdAt: existing?.createdAt || new Date().toISOString()
    };

    if (existing) {
      const idx = store.findIndex(x => x.id === existing.id);
      store[idx] = rec;
    } else {
      store.push(rec);
    }

    dutyFormOpen = false;
    editingDutyId = null;
    renderGovtDutyView();
    if (typeof syncWithDrive === "function") await syncWithDrive(true);
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message, "❌");
  }
}

async function deleteGovtDutyRecord(id) {
  if (!confirm("આ Duty નોંધ કાઢી નાખવી છે?")) return;
  appData.govtDuties = ensureGovtDutyStore().filter(x => x.id !== id);
  renderGovtDutyView();
  if (typeof syncWithDrive === "function") await syncWithDrive(true);
}

function renderGovtDutyView() {
  const host = document.getElementById("govtDutyHost");
  if (!host) return;

  const store = ensureGovtDutyStore();
  // Latest first (Date descending, then createdAt descending)
  const items = store
    .filter(x => x.category === activeDutySubTab)
    .sort((a, b) => {
      const da = a.fromDate || a.createdAt || "";
      const db = b.fromDate || b.createdAt || "";
      if (db !== da) return db.localeCompare(da);
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });

  const editing = editingDutyId ? store.find(x => x.id === editingDutyId) : null;
  const roles = DUTY_ROLE_OPTIONS[activeDutySubTab] || [];
  const isElection = activeDutySubTab === "election";

  const tabs = [
    { key: "training", label: "🎓 Training" },
    { key: "assessment", label: "📝 Board Paper Assessment" },
    { key: "election", label: "🗳️ Election Duty" }
  ];

  const formHtml = dutyFormOpen ? `
    <form onsubmit="saveGovtDutyRecord(event)" class="bg-white rounded-2xl p-4 border-2 border-indigo-200 shadow-xs space-y-3">
      <div class="flex items-center justify-between border-b border-slate-100 pb-2">
        <h3 class="text-sm font-extrabold text-indigo-950">${editing ? "નોંધ સુધારો" : "નવી નોંધ ઉમેરો"}</h3>
        <button type="button" onclick="toggleDutyForm()" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">✕</button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${isElection ? `
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Election Type</label>
            <select id="dutyElectionType" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
              ${ELECTION_TYPES.map(v => `<option value="${v}" ${editing?.electionType === v ? "selected" : ""}>${v}</option>`).join("")}
            </select>
          </div>` : ""}

        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">Role</label>
          <select id="dutyRole" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
            ${roles.map(r => `<option value="${r}" ${editing?.role === r ? "selected" : ""}>${r}</option>`).join("")}
          </select>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
          <input id="dutyFromDate" type="date" onchange="autoFillDutyDays()" value="${editing?.fromDate || ""}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
          <input id="dutyToDate" type="date" onchange="autoFillDutyDays()" value="${editing?.toDate || ""}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
        </div>

        ${!isElection ? `
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Days</label>
            <input id="dutyDays" type="number" min="1" value="${editing?.days || ""}" placeholder="દિવસ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">વિષય</label>
            <input id="dutySubject" type="text" value="${(editing?.subject || "").replace(/"/g, "&quot;")}" placeholder="વિષય" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
          </div>` : ""}

        <div class="${isElection ? "" : "sm:col-span-2"}">
          <label class="block text-[11px] font-bold text-slate-600 mb-1">સ્થળ</label>
          <input id="dutyVenue" type="text" value="${(editing?.venue || "").replace(/"/g, "&quot;")}" placeholder="સ્થળ / કેન્દ્ર / બૂથ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-dashed border-slate-200">
        <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200 space-y-1">
          <label class="block text-[11px] font-extrabold text-slate-700">Order Scan / Photo (વૈકલ્પિક)</label>
          <input id="dutyOrderFile" type="file" accept="image/*,.pdf" capture="environment" class="w-full text-xs">
          ${editing?.orderScan ? `
            <label class="flex items-center gap-1.5 text-[11px] text-rose-700 font-bold pt-1">
              <input id="dutyRemoveOrder" type="checkbox"> હાલનો Order કાઢી નાખો
            </label>` : ""}
        </div>

        <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200 space-y-1">
          <label class="block text-[11px] font-extrabold text-slate-700">Certificate Scan / Photo (વૈકલ્પિક)</label>
          <input id="dutyCertFile" type="file" accept="image/*,.pdf" capture="environment" class="w-full text-xs">
          ${editing?.certScan ? `
            <label class="flex items-center gap-1.5 text-[11px] text-rose-700 font-bold pt-1">
              <input id="dutyRemoveCert" type="checkbox"> હાલનું Certificate કાઢી નાખો
            </label>` : ""}
        </div>
      </div>

      <button type="submit" class="w-full py-3 rounded-xl bg-slate-900 hover:bg-indigo-800 text-white text-xs font-extrabold min-h-[44px]">
        💾 Drive માં સાચવો
      </button>
    </form>` : "";

  const listHtml = !items.length
    ? `<div class="bg-white rounded-2xl p-6 text-center border border-dashed border-slate-300 text-xs text-slate-500">આ વિભાગમાં હજી કોઈ નોંધ નથી.</div>`
    : `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${items.map(item => {
          const dRange = [item.fromDate, item.toDate].filter(Boolean).join(" → ") || "–";
          const orderBtn = item.orderScan?.dataUrl
            ? `<button type="button" onclick="openScanPreview('${item.id}','orderScan')" class="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-extrabold">📄 Order</button>`
            : "";
          const certBtn = item.certScan?.dataUrl
            ? `<button type="button" onclick="openScanPreview('${item.id}','certScan')" class="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">🏅 Certificate</button>`
            : "";

          return `
            <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-2">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-extrabold">${item.role || "–"}</span>
                    ${item.electionType ? `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-extrabold">${item.electionType}</span>` : ""}
                    ${item.days ? `<span class="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[11px] font-bold">${item.days} Days</span>` : ""}
                  </div>
                  <p class="text-xs font-bold text-slate-700 mt-1.5">📅 ${dRange}</p>
                  ${item.subject ? `<p class="text-xs font-bold text-slate-800 mt-0.5">📘 વિષય: ${item.subject}</p>` : ""}
                  ${item.venue ? `<p class="text-xs font-semibold text-slate-600 mt-0.5">📍 સ્થળ: ${item.venue}</p>` : ""}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="toggleDutyForm('${item.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-extrabold">✎</button>
                  <button type="button" onclick="deleteGovtDutyRecord('${item.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-extrabold">🗑️</button>
                </div>
              </div>
              ${(orderBtn || certBtn) ? `<div class="flex flex-wrap gap-2 pt-1.5 border-t border-slate-100">${orderBtn}${certBtn}</div>` : ""}
            </div>`;
        }).join("")}
      </div>`;

  host.innerHTML = `
    <div class="space-y-3.5">
      <div class="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap gap-1.5">
          ${tabs.map(t => `
            <button type="button" onclick="switchDutySubTab('${t.key}')"
              class="px-3.5 py-2 rounded-xl text-xs font-extrabold transition min-h-[40px] ${activeDutySubTab === t.key ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-200"}">
              ${t.label}
            </button>`).join("")}
        </div>
        <button type="button" onclick="toggleDutyForm()" class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold min-h-[40px]">
          + નવી નોંધ
        </button>
      </div>
      ${formHtml}
      ${listHtml}
    </div>
  `;
}
