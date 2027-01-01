// govt-duty.js — Kavyam Educational World
// Govt. Duty Module: Training, Board Paper Assessment, Election Duty, BLO, HLO, અન્ય સરકારી ફરજ
// Features: Latest-First Sorting, Custom "Other" Input, Auto Photo Compression, Optional Order/Certificate Scan, A4 Print/PDF

const DUTY_TABS = [
  { key: "training", label: "🎓 Training", printTitle: "TRAINING DETAILS" },
  { key: "assessment", label: "📝 Board Assessment", printTitle: "BOARD PAPER ASSESSMENT DETAILS" },
  { key: "election", label: "🗳️ Election Duty", printTitle: "ELECTION DUTY DETAILS" },
  { key: "blo", label: "📋 BLO", printTitle: "BLO (BOOTH LEVEL OFFICER) DETAILS" },
  { key: "hlo", label: "🏠 HLO", printTitle: "HLO (HOUSE LISTING OFFICER / CENSUS) DETAILS" },
  { key: "otherDuty", label: "📌 અન્ય સરકારી ફરજ", printTitle: "અન્ય સરકારી ફરજ વિગત (OTHER GOVT. DUTY)" },
  { key: "leave", label: "📅 રજા નોંધ", printTitle: "રજા નોંધ" }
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

function clearDutyView() {
  activeDutySubTab = "training";
  dutyFormOpen = false;
  editingDutyId = null;
  document.getElementById("govtDutyHost")?.replaceChildren();
}

function switchDutySubTab(sub) {
  if (!DUTY_TABS.some(t => t.key === sub)) return;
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

const leaveTypes = ["CL","DL","EL","Special","EDL"];
const clLimit = 15;

function leavePeriod() {
  const year = String(appData.teacher?.year || "").replace(/[૦-૯]/g, d => "૦૧૨૩૪૫૬૭૮૯".indexOf(d));
  const match = year.match(/\b(\d{4})\b/);
  const today = new Date();
  const start = match ? Number(match[1]) : today.getFullYear() - (today.getMonth() < 5 ? 1 : 0);
  return {min:start+"-06-01", max:(start+1)+"-05-31", label:"1 જૂન "+start+" – 31 મે "+(start+1)};
}

function leaveSummary(items, print=false) {
  const totals = leaveTypes.map(type => items.reduce((n,r) => n + (r.role===type ? Number(r.days) : 0),0));
  const cells = [["CL મળવાપાત્ર",clLimit],["CL લીધેલી",totals[0]],["CL બાકી",clLimit-totals[0]],
    ...leaveTypes.slice(1).map((type,i)=>[type,totals[i+1]])];
  if (print) return '<p style="text-align:center">'+cells.map(([k,v])=>k+' '+v).join(' | ')+'</p>';
  return `<div class="leaveBar"><strong>રજા નોંધ · ${leavePeriod().label}</strong>
    ${cells.map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join("")}</div>`;
}

function leaveForm(r) {
  const {min,max} = leavePeriod();
  return `<form class="leaveForm" onsubmit="saveLeave(event)" oninput="updateLeaveDays(this)">
    <label>રજાનો પ્રકાર<select name="kind">${leaveTypes.map(t=>`<option ${t===r?.role?'selected':''}>${t}</option>`).join("")}</select></label>
    <label>તારીખથી<input type="date" required name="start" min="${min}" max="${max}" value="${dutyEsc(r?.fromDate)}"></label>
    <label>તારીખ સુધી<input type="date" required name="end" min="${min}" max="${max}" value="${dutyEsc(r?.toDate)}"></label>
    <label>દિવસ <output name="count">${dutyEsc(r?.days || '–')}</output>
    <span><input type="checkbox" name="half" ${Number(r?.days)%1 ? 'checked':''}> <b>½ દિવસ</b> <small>(એકથી વધુ દિવસ હોય તો કુલમાંથી ½ ઓછો)</small></span></label>
    <label>કારણ<input name="reason" required maxlength="500" value="${dutyEsc(r?.remarks)}"></label>
    <label>Remarks (વૈકલ્પિક)<input name="leaveNote" maxlength="500" placeholder="દા.ત. Special રજા શેના માટે હતી?" value="${dutyEsc(r?.leaveNote)}"></label>
    <div role="alert"></div><div><button>સાચવો</button> <button type="button" onclick="toggleDutyForm()">રદ કરો</button></div>
  </form>`;
}

function updateLeaveDays(form) {
  const f = form.elements;
  if (f.start.value && !f.end.value) f.end.value = f.start.value;
  f.end.min = f.start.value || leavePeriod().min;
  const days = 1 + (f.end.valueAsNumber - f.start.valueAsNumber)/86400000 - (f.half.checked ? 0.5 : 0);
  f.count.value = days > 0 ? days : "–";
  form.querySelector('[role=alert]').textContent = "";
  return days;
}

async function saveLeave(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const f = form.elements;
  const days = updateLeaveDays(form);
  const role = f.kind.value;
  const remarks = f.reason.value.trim();
  const error = message => { form.querySelector('[role=alert]').textContent = message; };
  if (!form.reportValidity() || !(days>0) || !leaveTypes.includes(role)) return;
  if (!remarks) return error("રજાનું કારણ લખો.");
  const items = getSortedDutyItems("leave");
  const old = items.find(r=>r.id===editingDutyId);
  if (editingDutyId && !old) return error("વર્ષ બદલાયું છે. નોંધ ફરી ખોલો.");
  const used = items.reduce((n,r)=>n+(r!==old && r.role==="CL" ? Number(r.days):0),0);
  if (role==="CL" && used+days>clLimit) return error("કુલ CL 15 દિવસથી વધુ થઈ શકતી નથી.");
  const record = old || {id:crypto.randomUUID(),category:"leave",createdAt:new Date().toISOString()};
  Object.assign(record,{role,fromDate:f.start.value,toDate:f.end.value,days,remarks,leaveNote:f.leaveNote.value.trim()});
  if (!old) ensureGovtDutyStore().push(record);
  switchDutySubTab("leave");
  await syncWithDrive(true);
}

function getSortedDutyItems(category) {
  const period = category === "leave" ? leavePeriod() : null;
  return ensureGovtDutyStore()
    .filter(x => x.category === category && (!period || (x.fromDate >= period.min && x.toDate <= period.max)))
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

// The list and A4 printout use the same column order and saved values.
const dutyDates = [["fromDate","From Date"],["toDate","To Date"]];
const trainingColumns = [["role","Role"], ...dutyDates, ["days","Days"], ["subject","વિષય"], ["venue","સ્થળ"]];
const dutyColumns = {
  leave: [["role","પ્રકાર"], ...dutyDates, ["days","દિવસ"], ["remarks","કારણ"], ["leaveNote","Remarks"]],
  training: trainingColumns,
  assessment: trainingColumns,
  election: [["electionType","Election Type"], ["role","Role"], ...dutyDates, ["venue","સ્થળ / બૂથ"]],
  blo: [["acName","AC No. & Name"], ["partNo","Part No."], ["venue","બૂથ / સ્થળ"],
    ["fromDate","From Date"], ["toDate","To Date / Status"]],
  hlo: [["role","Role"], ["phase","Phase / Year"], ...dutyDates, ["days","Days"],
    ["blockNo","HLB / Ward No."], ["venue","સ્થળ / વિસ્તાર"]],
  otherDuty: [["dutyType","ફરજનો પ્રકાર"], ["role","Role"], ...dutyDates, ["venue","સ્થળ"]]
};

function buildDutyTable(cat, items, printing = false) {
  const columns = [["serial","ક્રમ"], ...dutyColumns[cat]];
  if (cat !== "leave") {
    if (cat !== "otherDuty" || items.some(item => item.remarks)) columns.push(["remarks","Order No. / Remarks"]);
    columns.push(["orderScan","Order"], ["certScan",cat === "blo" ? "Relieving" : "Certificate"]);
  }
  if (!printing) columns.push(["actions","ફેરફાર"]);

  function cell(item, index, key) {
    const value = item[key];
    switch (key) {
      case "serial": return index + 1;
      case "fromDate": return dutyEsc(dutyFmtDate(value)) || "–";
      case "toDate": return cat === "blo" && item.ongoing ? "ચાલુ છે" : dutyEsc(dutyFmtDate(value)) || "–";
      case "orderScan":
      case "certScan":
        if (!value?.dataUrl) return "–";
        return printing ? "✓" : `<button type="button" data-duty="${key}">જુઓ</button>`;
      case "actions":
        return '<button type="button" data-duty="edit">સુધારો</button> <button type="button" data-duty="delete">કાઢો</button>';
      default: return dutyEsc(value) || "–";
    }
  }
  const rows = items.map((item,i) => `<tr>${columns.map(([key]) =>
    `<td class="dc-${key}">${cell(item,i,key)}</td>`).join("")}</tr>`).join("");
  return `<table><thead><tr>${columns.map(([,title]) => `<th scope="col">${title}</th>`).join("")}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${columns.length}">આ વિભાગમાં હજી કોઈ નોંધ નથી.</td></tr>`}</tbody></table>`;
}

function printGovtDutyTab() {
  const cat = activeDutySubTab;
  const tabMeta = DUTY_TABS.find(t => t.key === cat) || DUTY_TABS[0];
  const items = getSortedDutyItems(cat);
  const t = appData.teacher || {};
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
      td { overflow-wrap:anywhere; }
      .dc-fromDate,.dc-toDate { white-space:nowrap; }
      .dc-subject,.dc-venue,.dc-remarks { text-align:left; }
      .sign-bar { break-inside:avoid; }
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
      <p>Teacher: ${dutyEsc(t.name || "")} • Year: ${dutyEsc(cat==="leave" ? leavePeriod().label : t.year || "2026-27")}</p>
    </div>
    ${cat==="leave" ? leaveSummary(items,true) : ""}
    ${buildDutyTable(cat, items, true)}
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
  const editing = editingDutyId ? items.find(x => x.id === editingDutyId) : null;

  const tabCounts = {};
  DUTY_TABS.forEach(t => { tabCounts[t.key] = t.key==="leave" ? getSortedDutyItems("leave").length : store.filter(x => x.category === t.key).length; });

  const isLeave = activeDutySubTab === "leave";
  const formHtml = !dutyFormOpen ? "" : isLeave ? leaveForm(editing) : buildDutyFormHTML(activeDutySubTab, editing);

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
          </div>
        </div>
        ${isLeave ? leaveSummary(items) : ""}
        ${dutyFormOpen ? formHtml : `
          ${items.length ? '<p class="dutyHint">બાકીની વિગતો અને સુધારો જોવા ટેબલને ડાબી તરફ સરકાવો.</p>' : ''}
          <div class="dutyScroll" tabindex="0" role="region" aria-label="ફરજની નોંધ">
            ${buildDutyTable(activeDutySubTab, items)}
          </div>
          <button type="button" onclick="toggleDutyForm()" class="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-extrabold min-h-[40px]">
            + નવી ${isLeave ? "રજા" : "નોંધ"}
          </button>`}
      </div>
    </div>
  `;
  host.querySelectorAll(".dutyScroll tbody tr").forEach((row,i) => {
    row.onclick = event => {
      const action = event.target.closest("button")?.dataset.duty;
      if (!action) return;
      const id = items[i].id;
      if (action === "edit") toggleDutyForm(id);
      else if (action === "delete") deleteGovtDutyRecord(id);
      else openScanPreview(id, action);
    };
  });
}
