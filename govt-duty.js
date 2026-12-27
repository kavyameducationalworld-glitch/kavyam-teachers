// govt-duty.js — Kavyam Educational World
// Govt. Duty Module: Training, Board Paper Assessment, Election Duty, BLO, HLO, સિદ્ધિઓ / એવોર્ડ, અન્ય સરકારી ફરજ
// Features: Latest-First Sorting, Custom "Other" Input, Auto Photo Compression, Optional Order/Certificate Scan, A4 Print/PDF

const DUTY_TABS = [
  { key: "training", label: "🎓 Training", printTitle: "TRAINING DETAILS" },
  { key: "assessment", label: "📝 Board Assessment", printTitle: "BOARD PAPER ASSESSMENT DETAILS" },
  { key: "election", label: "🗳️ Election Duty", printTitle: "ELECTION DUTY DETAILS" },
  { key: "blo", label: "📋 BLO", printTitle: "BLO (BOOTH LEVEL OFFICER) DETAILS" },
  { key: "hlo", label: "🏠 HLO", printTitle: "HLO (HOUSE LISTING OFFICER / CENSUS) DETAILS" },
  { key: "achievement", label: "🏆 સિદ્ધિઓ / એવોર્ડ", printTitle: "સિદ્ધિઓ / એવોર્ડ વિગત (ACHIEVEMENT / AWARD)" },
  { key: "otherDuty", label: "📌 અન્ય સરકારી ફરજ", printTitle: "અન્ય સરકારી ફરજ વિગત (OTHER GOVT. DUTY)" }
];

const DUTY_ROLE_OPTIONS = {
  training: ["તાલીમાર્થી", "રિસોર્સ પર્સન", "માસ્ટર ટ્રેનર", "અન્ય"],
  assessment: ["પરીક્ષક", "મોડરેટર", "સબ કોર્ડિનેટર", "મધ્યસ્થ મૂલ્યાંકન", "અન્ય"],
  election: ["પ્રિસાઇડીંગ", "આસિસ્ટન્ટ પ્રિસાઇડીંગ", "PO1", "PO2", "Ladies Polling", "Zonal", "Trainer", "અન્ય"],
  hlo: ["ગણતરીદાર (Enumerator)", "સુપરવાઇઝર (Supervisor)", "માસ્ટર ટ્રેનર", "ચાર્જ ઓફિસર", "અન્ય"]
};

const ACHIEVEMENT_LEVELS = ["Taluka", "District", "Zone", "State", "National"];

const ELECTION_TYPES = [
  "વિધાનસભા",
  "લોકસભા",
  "ગ્રામ પંચાયત",
  "જિલ્લા પંચાયત",
  "તાલુકા પંચાયત",
  "નગરપાલિકા",
  "અન્ય"
];

let activeDutySubTab = "training";
let dutyFormOpen = false;
let editingDutyId = null;

function ensureGovtDutyStore() {
  if (!Array.isArray(appData.govtDuties)) appData.govtDuties = [];
  return appData.govtDuties;
}

function dutyEsc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function dutyFmtDate(iso) {
  if (!iso) return "";
  if (typeof formatDDMMYYYY === "function") return formatDDMMYYYY(iso);
  const p = String(iso).split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
}

function calcDutyDays(fromISO, toISO) {
  if (!fromISO || !toISO) return "";
  const a = new Date(fromISO + "T00:00:00");
  const b = new Date(toISO + "T00:00:00");
  if (isNaN(a) || isNaN(b) || b < a) return "";
  return Math.floor((b - a) / 86400000) + 1;
}

// Auto-compress photos (for fast Drive sync); PDF allowed up to 2.5 MB
function readScanFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);

    if (file.type && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("ફોટો વાંચી શકાયો નહીં."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("માન્ય ઇમેજ ફાઇલ નથી."));
        img.onload = () => {
          const maxDim = 1280;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
          resolve({
            name: file.name || "scan.jpg",
            type: "image/jpeg",
            dataUrl
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      return;
    }

    if (file.size > 2.5 * 1024 * 1024) {
      return reject(new Error("PDF ફાઇલ 2.5 MB થી નાની રાખો."));
    }
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name || "document.pdf",
      type: file.type || "application/pdf",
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
  const safeName = dutyEsc(doc.name || "Document");
  if (doc.type && doc.type.startsWith("image/")) {
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${safeName}</title>
      <style media="print">
        ${portalPrintFooterCSS}
        body { display:block!important; background:white!important; min-height:0!important; padding:0!important }
        body > div:not(.portalBrand) { display:none!important }
        body > img { display:block; margin:auto; max-height:268mm!important; border-radius:0!important }
      </style></head><body style="margin:0;background:#0f172a;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:10px;padding:10px;box-sizing:border-box">${portalBrandHTML}<div style="display:flex;gap:8px"><a href="${doc.dataUrl}" download="${safeName}" style="padding:8px 14px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;font-family:sans-serif;font-size:13px;font-weight:700">⬇ Download</a><button onclick="Promise.all(Array.from(document.images, img => img.decode().catch(()=>{}))).then(()=>window.print())" style="padding:8px 14px;background:#fff;color:#0f172a;border:0;border-radius:8px;font-family:sans-serif;font-size:13px;font-weight:700;cursor:pointer">🖨 Print</button></div><img src="${doc.dataUrl}" style="max-width:100%;max-height:90vh;object-fit:contain;border-radius:6px"></body></html>`);
  } else {
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${safeName}</title></head><body style="margin:0"><iframe src="${doc.dataUrl}" style="width:100vw;height:100vh;border:0"></iframe></body></html>`);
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

function toggleDutyCustomInput(selectId, wrapId) {
  const sel = document.getElementById(selectId);
  const wrap = document.getElementById(wrapId);
  if (!sel || !wrap) return;
  wrap.classList.toggle("hidden", sel.value !== "અન્ય");
}

function toggleBloOngoing() {
  const chk = document.getElementById("dutyOngoing");
  const toEl = document.getElementById("dutyToDate");
  if (!chk || !toEl) return;
  if (chk.checked) {
    toEl.value = "";
    toEl.disabled = true;
    toEl.classList.add("bg-slate-100", "text-slate-400");
  } else {
    toEl.disabled = false;
    toEl.classList.remove("bg-slate-100", "text-slate-400");
  }
}

function getSortedDutyItems(category) {
  return ensureGovtDutyStore()
    .filter(x => x.category === category)
    .sort((a, b) => {
      const da = a.fromDate || a.createdAt || "";
      const db = b.fromDate || b.createdAt || "";
      if (db !== da) return db.localeCompare(da);
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });
}

async function saveGovtDutyRecord(e) {
  e.preventDefault();
  try {
    const store = ensureGovtDutyStore();
    const existing = editingDutyId ? store.find(x => x.id === editingDutyId) : null;
    const cat = activeDutySubTab;

    const fromDate = (document.getElementById("dutyFromDate")?.value || "").trim();
    const ongoing = cat === "blo" ? Boolean(document.getElementById("dutyOngoing")?.checked) : false;
    const toDate = (ongoing || cat === "achievement") ? "" : (document.getElementById("dutyToDate")?.value || "").trim();
    const daysRaw = (document.getElementById("dutyDays")?.value || "").trim();
    const days = (cat === "training" || cat === "assessment" || cat === "hlo")
      ? (daysRaw || String(calcDutyDays(fromDate, toDate) || ""))
      : "";

    let role = "";
    if (cat === "otherDuty") {
      role = (document.getElementById("dutyRoleText")?.value || "").trim();
    } else if (cat !== "blo" && cat !== "achievement") {
      const roleSel = (document.getElementById("dutyRole")?.value || "").trim();
      const roleOther = (document.getElementById("dutyRoleOther")?.value || "").trim();
      role = roleSel === "અન્ય" ? (roleOther || "અન્ય") : roleSel;
    }

    let electionType = "";
    if (cat === "election") {
      const elSel = (document.getElementById("dutyElectionType")?.value || "").trim();
      const elOther = (document.getElementById("dutyElectionTypeOther")?.value || "").trim();
      electionType = elSel === "અન્ય" ? (elOther || "અન્ય") : elSel;
    }

    const orderFile = document.getElementById("dutyOrderFile")?.files?.[0] || null;
    const certFile = document.getElementById("dutyCertFile")?.files?.[0] || null;
    const removeOrder = Boolean(document.getElementById("dutyRemoveOrder")?.checked);
    const removeCert = Boolean(document.getElementById("dutyRemoveCert")?.checked);

    let orderScan = cat === "achievement" ? null : (existing?.orderScan || null);
    let certScan = existing?.certScan || null;

    if (removeOrder) orderScan = null;
    if (orderFile && cat !== "achievement") orderScan = await readScanFileAsDataUrl(orderFile);

    if (removeCert) certScan = null;
    if (certFile) certScan = await readScanFileAsDataUrl(certFile);

    const rec = {
      id: existing ? existing.id : ("duty_" + Date.now() + "_" + Math.floor(Math.random() * 10000)),
      category: cat,
      role,
      electionType,
      fromDate,
      toDate,
      ongoing,
      days,
      subject: (cat === "training" || cat === "assessment") ? (document.getElementById("dutySubject")?.value || "").trim() : "",
      acName: cat === "blo" ? (document.getElementById("dutyAcName")?.value || "").trim() : "",
      partNo: cat === "blo" ? (document.getElementById("dutyPartNo")?.value || "").trim() : "",
      phase: cat === "hlo" ? (document.getElementById("dutyPhase")?.value || "").trim() : "",
      blockNo: cat === "hlo" ? (document.getElementById("dutyBlockNo")?.value || "").trim() : "",
      title: cat === "achievement" ? (document.getElementById("dutyTitle")?.value || "").trim() : "",
      level: cat === "achievement" ? (document.getElementById("dutyLevel")?.value || "").trim() : "",
      rank: cat === "achievement" ? (document.getElementById("dutyRank")?.value || "").trim() : "",
      organiser: cat === "achievement" ? (document.getElementById("dutyOrganiser")?.value || "").trim() : "",
      dutyType: cat === "otherDuty" ? (document.getElementById("dutyTypeText")?.value || "").trim() : "",
      venue: (document.getElementById("dutyVenue")?.value || "").trim(),
      remarks: (document.getElementById("dutyRemarks")?.value || "").trim(),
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
    if (typeof showToast === "function") showToast("Govt. Duty નોંધ Drive માં સેવ થઈ ગઈ!", "✅");
  } catch (err) {
    if (typeof showToast === "function") showToast(err.message || "સેવ કરવામાં ભૂલ આવી.", "❌");
  }
}

async function deleteGovtDutyRecord(id) {
  if (!confirm("આ નોંધ કાઢી નાખવી છે?")) return;
  appData.govtDuties = ensureGovtDutyStore().filter(x => x.id !== id);
  renderGovtDutyView();
  if (typeof syncWithDrive === "function") await syncWithDrive(true);
}

function buildDutyFormHTML(cat, editing) {
  const roles = DUTY_ROLE_OPTIONS[cat] || [];
  const isCustomRole = Boolean(editing?.role && roles.length && !roles.includes(editing.role));
  const selectedRole = isCustomRole ? "અન્ય" : (editing?.role || roles[0] || "");

  const isCustomElection = Boolean(editing?.electionType && !ELECTION_TYPES.includes(editing.electionType));
  const selectedElection = isCustomElection ? "અન્ય" : (editing?.electionType || ELECTION_TYPES[0]);

  const certLabel = cat === "blo"
    ? "Relieving / Certificate Scan (વૈકલ્પિક)"
    : "સર્ટિફિકેટ Image / PDF (વૈકલ્પિક)";

  let fieldsHtml = "";

  if (cat === "training" || cat === "assessment") {
    fieldsHtml = `
      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Role</label>
        <select id="dutyRole" onchange="toggleDutyCustomInput('dutyRole','dutyRoleOtherWrap')" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
          ${roles.map(r => `<option value="${dutyEsc(r)}" ${selectedRole === r ? "selected" : ""}>${dutyEsc(r)}</option>`).join("")}
        </select>
      </div>

      <div id="dutyRoleOtherWrap" class="${selectedRole === "અન્ય" ? "" : "hidden"}">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">અન્ય Role લખો</label>
        <input id="dutyRoleOther" type="text" value="${dutyEsc(isCustomRole ? editing.role : "")}" placeholder="Role લખો" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
        <input id="dutyFromDate" type="date" onchange="autoFillDutyDays()" value="${dutyEsc(editing?.fromDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
        <input id="dutyToDate" type="date" onchange="autoFillDutyDays()" value="${dutyEsc(editing?.toDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Days</label>
        <input id="dutyDays" type="number" min="1" value="${dutyEsc(editing?.days || "")}" placeholder="દિવસ (ઓટો)" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">વિષય</label>
        <input id="dutySubject" type="text" value="${dutyEsc(editing?.subject || "")}" placeholder="વિષય" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div class="sm:col-span-2">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">સ્થળ</label>
        <input id="dutyVenue" type="text" value="${dutyEsc(editing?.venue || "")}" placeholder="સ્થળ / કેન્દ્ર" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>
    `;
  } else if (cat === "election") {
    fieldsHtml = `
      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Election Type</label>
        <select id="dutyElectionType" onchange="toggleDutyCustomInput('dutyElectionType','dutyElectionOtherWrap')" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
          ${ELECTION_TYPES.map(v => `<option value="${dutyEsc(v)}" ${selectedElection === v ? "selected" : ""}>${dutyEsc(v)}</option>`).join("")}
        </select>
      </div>

      <div id="dutyElectionOtherWrap" class="${selectedElection === "અન્ય" ? "" : "hidden"}">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">અન્ય Election Type</label>
        <input id="dutyElectionTypeOther" type="text" value="${dutyEsc(isCustomElection ? editing.electionType : "")}" placeholder="ચૂંટણીનો પ્રકાર" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Role</label>
        <select id="dutyRole" onchange="toggleDutyCustomInput('dutyRole','dutyRoleOtherWrap')" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
          ${roles.map(r => `<option value="${dutyEsc(r)}" ${selectedRole === r ? "selected" : ""}>${dutyEsc(r)}</option>`).join("")}
        </select>
      </div>

      <div id="dutyRoleOtherWrap" class="${selectedRole === "અન્ય" ? "" : "hidden"}">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">અન્ય Role લખો</label>
        <input id="dutyRoleOther" type="text" value="${dutyEsc(isCustomRole ? editing.role : "")}" placeholder="Role લખો" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
        <input id="dutyFromDate" type="date" value="${dutyEsc(editing?.fromDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
        <input id="dutyToDate" type="date" value="${dutyEsc(editing?.toDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div class="sm:col-span-2">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">સ્થળ / બૂથ</label>
        <input id="dutyVenue" type="text" value="${dutyEsc(editing?.venue || "")}" placeholder="બૂથ / મતદાન મથક / સ્થળ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>
    `;
  } else if (cat === "blo") {
    const isOngoing = Boolean(editing?.ongoing);
    fieldsHtml = `
      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">વિધાનસભા / AC No. &amp; Name</label>
        <input id="dutyAcName" type="text" value="${dutyEsc(editing?.acName || "")}" placeholder="દા.ત. 179 - વલસાડ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">ભાગ નં. (Part No.)</label>
        <input id="dutyPartNo" type="text" value="${dutyEsc(editing?.partNo || "")}" placeholder="દા.ત. 142" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div class="sm:col-span-2">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">બૂથ / સ્થળ</label>
        <input id="dutyVenue" type="text" value="${dutyEsc(editing?.venue || "")}" placeholder="મતદાન મથકનું નામ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">From Date (નિમણૂક તારીખ)</label>
        <input id="dutyFromDate" type="date" value="${dutyEsc(editing?.fromDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <div class="flex items-center justify-between mb-1">
          <label class="text-[11px] font-bold text-slate-600">To Date (છૂટા થયાની તારીખ)</label>
          <label class="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-700 cursor-pointer">
            <input id="dutyOngoing" type="checkbox" onchange="toggleBloOngoing()" ${isOngoing ? "checked" : ""} class="accent-indigo-600">
            હજી ચાલુ છે
          </label>
        </div>
        <input id="dutyToDate" type="date" value="${dutyEsc(isOngoing ? "" : (editing?.toDate || ""))}" ${isOngoing ? "disabled" : ""} class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px] ${isOngoing ? "bg-slate-100 text-slate-400" : ""}">
      </div>
    `;
  } else if (cat === "hlo") {
    fieldsHtml = `
      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Role</label>
        <select id="dutyRole" onchange="toggleDutyCustomInput('dutyRole','dutyRoleOtherWrap')" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
          ${roles.map(r => `<option value="${dutyEsc(r)}" ${selectedRole === r ? "selected" : ""}>${dutyEsc(r)}</option>`).join("")}
        </select>
      </div>

      <div id="dutyRoleOtherWrap" class="${selectedRole === "અન્ય" ? "" : "hidden"}">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">અન્ય Role લખો</label>
        <input id="dutyRoleOther" type="text" value="${dutyEsc(isCustomRole ? editing.role : "")}" placeholder="Role લખો" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Phase / Year</label>
        <input id="dutyPhase" type="text" value="${dutyEsc(editing?.phase || "")}" placeholder="દા.ત. Census 2027 - House Listing" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">HLB / Block &amp; Ward No.</label>
        <input id="dutyBlockNo" type="text" value="${dutyEsc(editing?.blockNo || "")}" placeholder="દા.ત. Ward 4 / Block 12" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
        <input id="dutyFromDate" type="date" onchange="autoFillDutyDays()" value="${dutyEsc(editing?.fromDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
        <input id="dutyToDate" type="date" onchange="autoFillDutyDays()" value="${dutyEsc(editing?.toDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Days</label>
        <input id="dutyDays" type="number" min="1" value="${dutyEsc(editing?.days || "")}" placeholder="દિવસ (ઓટો)" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">સ્થળ / વિસ્તાર</label>
        <input id="dutyVenue" type="text" value="${dutyEsc(editing?.venue || "")}" placeholder="કામગીરીનો વિસ્તાર / ગામ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>
    `;
  } else if (cat === "achievement") {
    fieldsHtml = `
      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Date (વૈકલ્પિક)</label>
        <input id="dutyFromDate" type="date" value="${dutyEsc(editing?.fromDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">સિદ્ધિ / એવોર્ડનું નામ</label>
        <input id="dutyTitle" type="text" value="${dutyEsc(editing?.title || "")}" placeholder="દા.ત. શ્રેષ્ઠ શિક્ષક, 100% પરિણામ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">લેવલ (Level)</label>
        <select id="dutyLevel" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
          <option value="">– પસંદ કરો –</option>
          ${ACHIEVEMENT_LEVELS.map(lv => `<option value="${lv}" ${editing?.level === lv ? "selected" : ""}>${lv}</option>`).join("")}
        </select>
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Rank</label>
        <input id="dutyRank" type="text" value="${dutyEsc(editing?.rank || "")}" placeholder="દા.ત. 1st / પ્રથમ / પસંદગી" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Organiser</label>
        <input id="dutyOrganiser" type="text" value="${dutyEsc(editing?.organiser || "")}" placeholder="દા.ત. DEO / DIET / GCERT" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">સ્થળ</label>
        <input id="dutyVenue" type="text" value="${dutyEsc(editing?.venue || "")}" placeholder="સ્થળ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>
    `;
  } else if (cat === "otherDuty") {
    fieldsHtml = `
      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">ફરજનો પ્રકાર</label>
        <input id="dutyTypeText" type="text" value="${dutyEsc(editing?.dutyType || "")}" placeholder="દા.ત. ગુણોત્સવ, પ્રવેશોત્સવ, વિજ્ઞાન મેળો" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">Role</label>
        <input id="dutyRoleText" type="text" value="${dutyEsc(editing?.role || "")}" placeholder="દા.ત. નિરીક્ષક, કો-ઓર્ડિનેટર" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
        <input id="dutyFromDate" type="date" value="${dutyEsc(editing?.fromDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div>
        <label class="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
        <input id="dutyToDate" type="date" value="${dutyEsc(editing?.toDate || "")}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
      </div>

      <div class="sm:col-span-2">
        <label class="block text-[11px] font-bold text-slate-600 mb-1">સ્થળ</label>
        <input id="dutyVenue" type="text" value="${dutyEsc(editing?.venue || "")}" placeholder="સ્થળ / શાળા / કચેરી" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
      </div>
    `;
  }

  const showRemarks = cat !== "achievement" && cat !== "otherDuty";
  const showOrderUpload = cat !== "achievement";

  return `
    <form onsubmit="saveGovtDutyRecord(event)" class="bg-white rounded-2xl p-4 border-2 border-indigo-200 shadow-xs space-y-3">
      <div class="flex items-center justify-between border-b border-slate-100 pb-2">
        <h3 class="text-sm font-extrabold text-indigo-950">${editing ? "નોંધ સુધારો" : "નવી નોંધ ઉમેરો"}</h3>
        <button type="button" onclick="toggleDutyForm()" class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">✕</button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${fieldsHtml}
        ${showRemarks ? `
          <div class="sm:col-span-2">
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Order No. / Remarks (વૈકલ્પિક)</label>
            <input id="dutyRemarks" type="text" value="${dutyEsc(editing?.remarks || "")}" placeholder="ઓર્ડર નંબર કે વધારાની નોંધ" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
          </div>` : ""}
      </div>

      <div class="grid grid-cols-1 ${showOrderUpload ? "sm:grid-cols-2" : ""} gap-2.5 pt-2 border-t border-dashed border-slate-200">
        ${showOrderUpload ? `
          <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200 space-y-1">
            <label class="block text-[11px] font-extrabold text-slate-700">ઓર્ડર Image / PDF (વૈકલ્પિક)</label>
            <input id="dutyOrderFile" type="file" accept="image/*,.pdf" capture="environment" class="w-full text-xs">
            ${editing?.orderScan ? `
              <p class="text-[10px] text-emerald-700 font-bold truncate">હાલની ફાઇલ: ${dutyEsc(editing.orderScan.name)}</p>
              <label class="flex items-center gap-1.5 text-[11px] text-rose-700 font-bold pt-0.5">
                <input id="dutyRemoveOrder" type="checkbox"> હાલનો Order કાઢી નાખો
              </label>` : ""}
          </div>` : ""}

        <div class="bg-slate-50 rounded-xl p-2.5 border border-slate-200 space-y-1">
          <label class="block text-[11px] font-extrabold text-slate-700">${certLabel}</label>
          <input id="dutyCertFile" type="file" accept="image/*,.pdf" capture="environment" class="w-full text-xs">
          ${editing?.certScan ? `
            <p class="text-[10px] text-emerald-700 font-bold truncate">હાલની ફાઇલ: ${dutyEsc(editing.certScan.name)}</p>
            <label class="flex items-center gap-1.5 text-[11px] text-rose-700 font-bold pt-0.5">
              <input id="dutyRemoveCert" type="checkbox"> હાલનું Certificate કાઢી નાખો
            </label>` : ""}
        </div>
      </div>

      <button type="submit" class="w-full py-3 rounded-xl bg-slate-900 hover:bg-indigo-800 text-white text-xs font-extrabold min-h-[44px]">
        💾 Drive માં સાચવો
      </button>
    </form>
  `;
}

function buildDutyCardHTML(item, idx) {
  const cat = item.category;
  const fStr = dutyFmtDate(item.fromDate);
  const tStr = cat === "blo" && item.ongoing ? "ચાલુ છે" : dutyFmtDate(item.toDate);
  const dRange = [fStr, tStr].filter(Boolean).join(" → ") || "–";

  const orderBtn = item.orderScan?.dataUrl
    ? `<button type="button" onclick="openScanPreview('${item.id}','orderScan')" class="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-extrabold">📄 ઓર્ડર</button>`
    : "";
  const certBtn = item.certScan?.dataUrl
    ? `<button type="button" onclick="openScanPreview('${item.id}','certScan')" class="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">🏅 ${cat === "blo" ? "Relieving / Certi" : "સર્ટિફિકેટ"}</button>`
    : "";

  let badges = `<span class="px-2 py-0.5 rounded-md bg-slate-200 text-slate-800 text-[11px] font-extrabold">#${idx + 1}</span>`;
  let bodyLines = "";

  if (cat === "blo") {
    if (item.acName) badges += `<span class="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-extrabold">${dutyEsc(item.acName)}</span>`;
    if (item.partNo) badges += `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-extrabold">Part: ${dutyEsc(item.partNo)}</span>`;
    if (item.ongoing) badges += `<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">● ચાલુ છે</span>`;
    bodyLines = `
      <p class="text-xs font-bold text-slate-700 mt-1.5">📅 ${dutyEsc(dRange)}</p>
      ${item.venue ? `<p class="text-xs font-semibold text-slate-700 mt-0.5">📍 બૂથ / સ્થળ: ${dutyEsc(item.venue)}</p>` : ""}
    `;
  } else if (cat === "hlo") {
    badges += `<span class="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-extrabold">${dutyEsc(item.role || "–")}</span>`;
    if (item.phase) badges += `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-extrabold">${dutyEsc(item.phase)}</span>`;
    if (item.days) badges += `<span class="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[11px] font-bold">${dutyEsc(item.days)} Days</span>`;
    bodyLines = `
      <p class="text-xs font-bold text-slate-700 mt-1.5">📅 ${dutyEsc(dRange)}</p>
      ${item.blockNo ? `<p class="text-xs font-bold text-slate-800 mt-0.5">🔢 HLB / Ward: ${dutyEsc(item.blockNo)}</p>` : ""}
      ${item.venue ? `<p class="text-xs font-semibold text-slate-600 mt-0.5">📍 સ્થળ: ${dutyEsc(item.venue)}</p>` : ""}
    `;
  } else if (cat === "achievement") {
    if (item.level) badges += `<span class="px-2 py-0.5 rounded-md bg-indigo-700 text-white text-[11px] font-extrabold">${dutyEsc(item.level)}</span>`;
    if (item.rank) badges += `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-extrabold">Rank: ${dutyEsc(item.rank)}</span>`;
    bodyLines = `
      ${item.title ? `<p class="text-xs font-extrabold text-slate-900 mt-1.5">🏆 ${dutyEsc(item.title)}</p>` : ""}
      ${fStr ? `<p class="text-xs font-bold text-slate-700 mt-0.5">📅 ${dutyEsc(fStr)}</p>` : ""}
      ${item.organiser ? `<p class="text-xs font-semibold text-slate-700 mt-0.5">🏛️ Organiser: ${dutyEsc(item.organiser)}</p>` : ""}
      ${item.venue ? `<p class="text-xs font-semibold text-slate-600 mt-0.5">📍 સ્થળ: ${dutyEsc(item.venue)}</p>` : ""}
    `;
  } else if (cat === "otherDuty") {
    if (item.dutyType) badges += `<span class="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-extrabold">${dutyEsc(item.dutyType)}</span>`;
    if (item.role) badges += `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-extrabold">${dutyEsc(item.role)}</span>`;
    bodyLines = `
      <p class="text-xs font-bold text-slate-700 mt-1.5">📅 ${dutyEsc(dRange)}</p>
      ${item.venue ? `<p class="text-xs font-semibold text-slate-600 mt-0.5">📍 સ્થળ: ${dutyEsc(item.venue)}</p>` : ""}
    `;
  } else {
    badges += `<span class="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-extrabold">${dutyEsc(item.role || "–")}</span>`;
    if (item.electionType) badges += `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-extrabold">${dutyEsc(item.electionType)}</span>`;
    if (item.days) badges += `<span class="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 text-[11px] font-bold">${dutyEsc(item.days)} Days</span>`;
    bodyLines = `
      <p class="text-xs font-bold text-slate-700 mt-1.5">📅 ${dutyEsc(dRange)}</p>
      ${item.subject ? `<p class="text-xs font-bold text-slate-800 mt-0.5">📘 વિષય: ${dutyEsc(item.subject)}</p>` : ""}
      ${item.venue ? `<p class="text-xs font-semibold text-slate-600 mt-0.5">📍 સ્થળ: ${dutyEsc(item.venue)}</p>` : ""}
    `;
  }

  return `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-1.5">${badges}</div>
          ${bodyLines}
          ${item.remarks ? `<p class="text-[11px] font-semibold text-slate-500 mt-1">📝 ${dutyEsc(item.remarks)}</p>` : ""}
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="toggleDutyForm('${item.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-extrabold">✎</button>
          <button type="button" onclick="deleteGovtDutyRecord('${item.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-extrabold">🗑️</button>
        </div>
      </div>
      ${(orderBtn || certBtn) ? `<div class="flex flex-wrap gap-2 pt-1.5 border-t border-slate-100">${orderBtn}${certBtn}</div>` : ""}
    </div>
  `;
}

function printGovtDutyTab() {
  const cat = activeDutySubTab;
  const tabMeta = DUTY_TABS.find(t => t.key === cat) || DUTY_TABS[0];
  const items = getSortedDutyItems(cat);
  const t = appData.teacher || {};

  let headers = [];
  let rowsHtml = "";

  if (cat === "training" || cat === "assessment") {
    headers = ["ક્રમ", "Role", "From Date", "To Date", "Days", "વિષય", "સ્થળ", "Remarks", "Order", "Certi"];
    rowsHtml = items.map((it, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${dutyEsc(it.role)}</td>
        <td>${dutyEsc(dutyFmtDate(it.fromDate))}</td>
        <td>${dutyEsc(dutyFmtDate(it.toDate))}</td>
        <td>${dutyEsc(it.days)}</td>
        <td class="text-left">${dutyEsc(it.subject)}</td>
        <td class="text-left">${dutyEsc(it.venue)}</td>
        <td class="text-left">${dutyEsc(it.remarks)}</td>
        <td>${it.orderScan ? "✓" : ""}</td>
        <td>${it.certScan ? "✓" : ""}</td>
      </tr>`).join("");
  } else if (cat === "election") {
    headers = ["ક્રમ", "Election Type", "Role", "From Date", "To Date", "સ્થળ / બૂથ", "Remarks", "Order", "Certi"];
    rowsHtml = items.map((it, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${dutyEsc(it.electionType)}</td>
        <td>${dutyEsc(it.role)}</td>
        <td>${dutyEsc(dutyFmtDate(it.fromDate))}</td>
        <td>${dutyEsc(dutyFmtDate(it.toDate))}</td>
        <td class="text-left">${dutyEsc(it.venue)}</td>
        <td class="text-left">${dutyEsc(it.remarks)}</td>
        <td>${it.orderScan ? "✓" : ""}</td>
        <td>${it.certScan ? "✓" : ""}</td>
      </tr>`).join("");
  } else if (cat === "blo") {
    headers = ["ક્રમ", "AC No. & Name", "Part No.", "બૂથ / સ્થળ", "From Date", "To Date / Status", "Order No. / Remarks", "Order", "Relieving"];
    rowsHtml = items.map((it, i) => `
      <tr>
        <td>${i + 1}</td>
        <td class="text-left">${dutyEsc(it.acName)}</td>
        <td>${dutyEsc(it.partNo)}</td>
        <td class="text-left">${dutyEsc(it.venue)}</td>
        <td>${dutyEsc(dutyFmtDate(it.fromDate))}</td>
        <td>${it.ongoing ? "ચાલુ છે" : dutyEsc(dutyFmtDate(it.toDate))}</td>
        <td class="text-left">${dutyEsc(it.remarks)}</td>
        <td>${it.orderScan ? "✓" : ""}</td>
        <td>${it.certScan ? "✓" : ""}</td>
      </tr>`).join("");
  } else if (cat === "hlo") {
    headers = ["ક્રમ", "Role", "Phase / Year", "From Date", "To Date", "Days", "HLB / Ward No.", "સ્થળ / વિસ્તાર", "Remarks", "Order", "Certi"];
    rowsHtml = items.map((it, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${dutyEsc(it.role)}</td>
        <td class="text-left">${dutyEsc(it.phase)}</td>
        <td>${dutyEsc(dutyFmtDate(it.fromDate))}</td>
        <td>${dutyEsc(dutyFmtDate(it.toDate))}</td>
        <td>${dutyEsc(it.days)}</td>
        <td>${dutyEsc(it.blockNo)}</td>
        <td class="text-left">${dutyEsc(it.venue)}</td>
        <td class="text-left">${dutyEsc(it.remarks)}</td>
        <td>${it.orderScan ? "✓" : ""}</td>
        <td>${it.certScan ? "✓" : ""}</td>
      </tr>`).join("");
  } else if (cat === "achievement") {
    headers = ["ક્રમ", "Date", "સિદ્ધિ / એવોર્ડનું નામ", "લેવલ", "Rank", "Organiser", "સ્થળ", "સર્ટિફિકેટ"];
    rowsHtml = items.map((it, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${dutyEsc(dutyFmtDate(it.fromDate))}</td>
        <td class="text-left">${dutyEsc(it.title)}</td>
        <td>${dutyEsc(it.level)}</td>
        <td>${dutyEsc(it.rank)}</td>
        <td class="text-left">${dutyEsc(it.organiser)}</td>
        <td class="text-left">${dutyEsc(it.venue)}</td>
        <td>${it.certScan ? "✓" : ""}</td>
      </tr>`).join("");
  } else if (cat === "otherDuty") {
    headers = ["ક્રમ", "ફરજનો પ્રકાર", "Role", "Date to Date", "સ્થળ", "ઓર્ડર", "સર્ટિફિકેટ"];
    rowsHtml = items.map((it, i) => {
      const range = [dutyFmtDate(it.fromDate), dutyFmtDate(it.toDate)].filter(Boolean).join(" થી ");
      return `
      <tr>
        <td>${i + 1}</td>
        <td class="text-left">${dutyEsc(it.dutyType)}</td>
        <td>${dutyEsc(it.role)}</td>
        <td>${dutyEsc(range)}</td>
        <td class="text-left">${dutyEsc(it.venue)}</td>
        <td>${it.orderScan ? "✓" : ""}</td>
        <td>${it.certScan ? "✓" : ""}</td>
      </tr>`;
    }).join("");
  }

  if (!items.length) {
    rowsHtml = `<tr><td colspan="${headers.length}" style="padding:14px;color:#64748b">કોઈ નોંધ ઉપલબ્ધ નથી.</td></tr>`;
  }

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<!DOCTYPE html><html lang="gu"><head><meta charset="UTF-8"><title>${dutyEsc(tabMeta.printTitle)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700;800&display=swap" rel="stylesheet">
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: 'Times New Roman', 'Cambria Math', 'Cambria', 'Noto Sans Gujarati', Georgia, serif;
        margin: 0;
        padding: 6px;
        color: #0f172a;
        background: #fff;
      }
      .head-box { text-align: center; border-bottom: 1.5px solid #1e293b; padding-bottom: 6px; margin-bottom: 10px; }
      .head-box h2 { margin: 0 0 2px; font-size: 16px; text-transform: uppercase; }
      .head-box h3 { margin: 0 0 3px; font-size: 13px; color: #1e1b4b; }
      .head-box p { margin: 0; font-size: 11.5px; font-weight: 700; color: #334155; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th, td { border: 1px solid #1e293b; padding: 6px 5px; height: 26px; line-height: 1.4; text-align: center; vertical-align: middle; }
      th { background: #1e1b4b; color: #fff; font-weight: 700; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      td.text-left { text-align: left; }
      thead { display: table-header-group; }
      tr { page-break-inside: avoid; break-inside: avoid; }
      .sign-bar { display: flex; justify-content: space-between; margin-top: 28px; font-size: 11.5px; font-weight: 700; }
      @media print {
        @page { size: A4 landscape; margin: 7mm; }
          ${portalPrintFooterCSS}
        body { padding: 0; }
      }
    </style>
  </head><body>${portalBrandHTML}
    <div class="head-box">
      <h2>${dutyEsc(t.school || "BAI AVABAI HIGH SCHOOL, VALSAD")}</h2>
      <h3>${dutyEsc(tabMeta.printTitle)}</h3>
      <p>Teacher: ${dutyEsc(t.name || "")} • Year: ${dutyEsc(t.year || "2026-27")}</p>
    </div>
    <table>
      <thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="sign-bar">
      <span>Teacher's Signature: _____________________</span>
      <span>Principal's Signature: _____________________</span>
    </div>
    <script>
      (function () {
        function go() { document.querySelector(".portalBrand img").decode().catch(()=>{}).then(()=>window.print()); }
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => setTimeout(go, 250));
        } else {
          setTimeout(go, 500);
        }
      })();
    <\/script>
  </body></html>`);
  win.document.close();
}

function renderGovtDutyView() {
  const host = document.getElementById("govtDutyHost");
  if (!host) return;

  const store = ensureGovtDutyStore();
  const items = getSortedDutyItems(activeDutySubTab);
  const editing = editingDutyId ? store.find(x => x.id === editingDutyId) : null;

  const tabCounts = {};
  DUTY_TABS.forEach(t => { tabCounts[t.key] = store.filter(x => x.category === t.key).length; });

  const formHtml = dutyFormOpen ? buildDutyFormHTML(activeDutySubTab, editing) : "";

  const listHtml = !items.length
    ? `<div class="bg-white rounded-2xl p-6 text-center border border-dashed border-slate-300 text-xs text-slate-500">આ વિભાગમાં હજી કોઈ નોંધ નથી. ઉપર <b>+ નવી નોંધ</b> પર ક્લિક કરી ઉમેરો.</div>`
    : `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${items.map((item, i) => buildDutyCardHTML(item, i)).join("")}</div>`;

  host.innerHTML = `
    <div class="space-y-3.5">
      <div class="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs space-y-2.5">
        <div class="flex flex-wrap gap-1.5">
          ${DUTY_TABS.map(t => `
            <button type="button" onclick="switchDutySubTab('${t.key}')"
              class="px-3 py-2 rounded-xl text-xs font-extrabold transition min-h-[40px] flex items-center gap-1.5 ${activeDutySubTab === t.key ? "bg-indigo-600 text-white shadow-xs" : "bg-slate-800 text-slate-200"}">
              <span>${t.label}</span>
              <span class="px-1.5 py-0.5 rounded-md text-[10px] ${activeDutySubTab === t.key ? "bg-white/20 text-white" : "bg-slate-700 text-slate-300"}">${tabCounts[t.key]}</span>
            </button>`).join("")}
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <span class="text-xs font-extrabold text-slate-600">કુલ નોંધ: ${items.length}</span>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="printGovtDutyTab()" class="px-3.5 py-2 rounded-xl bg-indigo-700 text-white text-xs font-extrabold min-h-[40px]">
              🖨️ Print / PDF
            </button>
            <button type="button" onclick="toggleDutyForm()" class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold min-h-[40px]">
              + નવી નોંધ
            </button>
          </div>
        </div>
      </div>

      ${formHtml}
      ${listHtml}
    </div>
  `;
}
