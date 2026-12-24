// resources.js — Home Hub (Paper Generators + Textbooks + Board Papers + Role Access)

const RESOURCE_SHEET_ID = "1R5e2-WbYx9SrkzOPRzWVbgYmDXWeI2tCncHGEdDQd2k";

// અહીં તમારા બંને પેપર જનરેટરની લિંક મૂકો (ખાલી રાખશો તો પોર્ટલનું ઇનબિલ્ટ પેપર જનરેટર ખુલશે)
const PAPER_GEN_URL = "";
const UNIT_TEST_GEN_URL = "";

let resTextbooks = [];
let resBoardPapers = [];
let resLoaded = false;

// --- Role-Based Navigation & Marksheet Access ---
function applyRoleVisibility() {
  const role = (appData?.teacher?.role || "Class Teacher").trim();
  const isSubjectTeacher = role === "Subject Teacher";

  // 1. Desktop Sidebar & Mobile Bottom Nav
  const sideReg = document.getElementById("sideBtn-register");
  const navReg = document.getElementById("navBtn-register");
  const mobGrid = document.getElementById("mobileBottomNavGrid");

  if (sideReg) sideReg.classList.toggle("hidden", isSubjectTeacher);
  if (navReg) navReg.classList.toggle("hidden", isSubjectTeacher);
  if (mobGrid) {
    mobGrid.classList.toggle("grid-cols-3", isSubjectTeacher);
    mobGrid.classList.toggle("grid-cols-4", !isSubjectTeacher);
  }

  // 2. If Subject Teacher is currently on register tab, move to home
  const regView = document.getElementById("view-register");
  if (isSubjectTeacher && regView && !regView.classList.contains("hidden")) {
    switchMainTab("home");
  }

  // 3. Inside Marksheet: Subject Teacher sees ONLY "મારું ગુણપત્રક"
  if (isSubjectTeacher && typeof mkMainMode !== "undefined") {
    mkMainMode = "subject";
  }
  enforceMarksheetRoleUI();
}

function enforceMarksheetRoleUI() {
  const isSubjectTeacher = (appData?.teacher?.role || "Class Teacher") === "Subject Teacher";
  if (!isSubjectTeacher) return;

  const root = document.getElementById("view-marksheet");
  if (!root) return;
  root.querySelectorAll("button").forEach(btn => {
    const txt = (btn.textContent || "").trim();
    if (txt.includes("વર્ગ ગુણપત્રક") || txt.includes("પરિણામ")) {
      btn.classList.add("hidden");
    }
  });
}

// --- Open Paper Generators from Home ---
function openPaperGenerator(kind) {
  const url = kind === "unit" ? UNIT_TEST_GEN_URL : PAPER_GEN_URL;
  if (url) {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    switchMainTab("paper");
  }
}

// --- Extract Drive File ID from any Drive URL ---
function extractDriveFileId(url) {
  if (!url) return "";
  const s = String(url).trim();
  const m1 = s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m1) return m1[1];
  const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m2) return m2[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  return "";
}

function openInPdfViewer(driveUrl, title) {
  const id = extractDriveFileId(driveUrl);
  if (!id || id === "YOUR_FILE_ID") {
    showToast("આ ફાઇલની Google Drive લિંક Sheet માં અપડેટ કરવાની બાકી છે.", "⚠️");
    return;
  }
  const viewerUrl = `./pdf-viewer.html?id=${encodeURIComponent(id)}&title=${encodeURIComponent(title || "PDF Document")}`;
  window.open(viewerUrl, "_blank", "noopener,noreferrer");
}

// --- CSV Parser for Google Sheet gviz ---
function parseGvizCSV(text) {
  const rows = [];
  let row = [], cell = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") { row.push(cell.trim()); cell = ""; }
      else if (ch === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
      else if (ch !== "\r") cell += ch;
    }
  }
  if (cell.length || row.length) { row.push(cell.trim()); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows[0].map(h => h.trim());
  return rows.slice(1)
    .filter(r => r.some(c => c !== ""))
    .map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = (r[idx] || "").trim(); });
      return obj;
    });
}

async function fetchSheetTab(tabName) {
  const url = `https://docs.google.com/spreadsheets/d/${RESOURCE_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${tabName} લોડ થઈ શક્યું નહીં`);
  const csv = await res.text();
  return parseGvizCSV(csv);
}

async function loadHomeResources(force = false) {
  if (resLoaded && !force) {
    renderResourceFiltersAndLists();
    return;
  }
  try {
    const [tb, bp] = await Promise.all([
      fetchSheetTab("Textbooks").catch(() => []),
      fetchSheetTab("BoardPapers").catch(() => [])
    ]);
    resTextbooks = tb;
    resBoardPapers = bp;
    resLoaded = true;
    renderResourceFiltersAndLists();
  } catch (e) {
    showToast("પાઠ્યપુસ્તક / બોર્ડ પેપર લોડ કરવામાં એરર આવી.", "⚠️");
  }
}

function populateSelectOptions(selId, values, allLabel) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  const prev = sel.value;
  const unique = [...new Set(values.filter(Boolean))];
  sel.innerHTML = `<option value="">${allLabel}</option>` +
    unique.map(v => `<option value="${v}">${v}</option>`).join("");
  if (unique.includes(prev)) sel.value = prev;
}

function renderResourceFiltersAndLists() {
  populateSelectOptions("tbStdFilter", resTextbooks.map(x => x.Std), "બધા ધોરણ");
  populateSelectOptions("tbSubFilter", resTextbooks.map(x => x.Subject), "બધા વિષયો");
  populateSelectOptions("bpStdFilter", resBoardPapers.map(x => x.Std), "બધા ધોરણ");
  populateSelectOptions("bpSubFilter", resBoardPapers.map(x => x.Subject), "બધા વિષયો");
  renderTextbooksList();
  renderBoardPapersList();
}

function renderTextbooksList() {
  const box = document.getElementById("textbooksListBox");
  if (!box) return;
  const std = document.getElementById("tbStdFilter")?.value || "";
  const sub = document.getElementById("tbSubFilter")?.value || "";

  const filtered = resTextbooks.filter(x =>
    (!std || x.Std === std) && (!sub || x.Subject === sub)
  );

  if (!filtered.length) {
    box.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">કોઈ પાઠ્યપુસ્તક મળ્યું નથી.</p>`;
    return;
  }

  box.innerHTML = filtered.map(item => `
    <div class="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50/50 transition">
      <div class="min-w-0">
        <p class="text-xs font-extrabold text-slate-800 truncate">${item.Title || `${item.Subject} પાઠ્યપુસ્તક`}</p>
        <p class="text-[11px] font-bold text-slate-500">ધોરણ ${item.Std || "-"} • ${item.Subject || "-"}</p>
      </div>
      <button type="button" onclick="openInPdfViewer('${(item.DriveLink || "").replace(/'/g, "\\'")}', '${(item.Title || item.Subject || "Textbook").replace(/'/g, "\\'")}')"
        class="shrink-0 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold">
        📖 PDF ખોલો
      </button>
    </div>`).join("");
}

function renderBoardPapersList() {
  const box = document.getElementById("boardPapersListBox");
  if (!box) return;
  const std = document.getElementById("bpStdFilter")?.value || "";
  const sub = document.getElementById("bpSubFilter")?.value || "";

  const filtered = resBoardPapers.filter(x =>
    (!std || x.Std === std) && (!sub || x.Subject === sub)
  );

  if (!filtered.length) {
    box.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">કોઈ બોર્ડ પ્રશ્નપત્ર મળ્યું નથી.</p>`;
    return;
  }

  box.innerHTML = filtered.map(item => `
    <div class="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/50 transition">
      <div class="min-w-0">
        <p class="text-xs font-extrabold text-slate-800 truncate">${item.Title || `${item.Subject} બોર્ડ પેપર`}</p>
        <p class="text-[11px] font-bold text-slate-500">ધોરણ ${item.Std || "-"} • ${item.Subject || "-"} ${item.Year ? `• ${item.Year}` : ""}</p>
      </div>
      <button type="button" onclick="openInPdfViewer('${(item.DriveLink || "").replace(/'/g, "\\'")}', '${(item.Title || item.Subject || "Board Paper").replace(/'/g, "\\'")}')"
        class="shrink-0 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
        📄 PDF ખોલો
      </button>
    </div>`).join("");
}
