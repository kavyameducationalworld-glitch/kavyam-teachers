// resources.js — Role Access, Class Register Table, 50+ Student Search, Split Marksheet/Result & Textbooks/Board Papers

const RESOURCE_SHEET_ID = "1R5e2-WbYx9SrkzOPRzWVbgYmDXWeI2tCncHGEdDQd2k";

let resTextbooks = [];
let resBoardPapers = [];
let resLoaded = false;

// =========================================================
// 1. ROLE-BASED TAB VISIBILITY (Class Teacher vs Subject Teacher)
// =========================================================
function applyRoleVisibility(preview) {
  const isSubject = (preview || appData?.teacher?.role || "Class Teacher").trim() === "Subject Teacher";

  document.querySelectorAll(".class-only-nav").forEach(el => {
    el.classList.toggle("hidden", isSubject);
  });

  // Subject Teacher sees "માર્કશીટ"; Class Teacher sees "અન્ય માર્કશીટ"
  const sideAnya = document.getElementById("sideAnyaLabel");
  const navAnya = document.getElementById("navAnyaLabel");
  if (sideAnya) sideAnya.textContent = isSubject ? "માર્કશીટ" : "અન્ય માર્કશીટ";
  if (navAnya) navAnya.textContent = isSubject ? "માર્કશીટ" : "અન્ય માર્ક";

  // Mobile bottom nav layout (5 buttons fit in 1 row for Subject Teacher, 9 buttons in 2 rows for Class Teacher)
  const mobGrid = document.getElementById("mobileBottomNavGrid");
  if (mobGrid) {
    mobGrid.className = "grid grid-cols-5 gap-1";
  }
}

// =========================================================
// 2. SPLIT MARKSHEET (વર્ગ માર્કશીટ vs અન્ય માર્કશીટ) & RESULT TAB
// =========================================================
function openSplitMarksheet(mode) {
  if (typeof mkMainMode !== "undefined") {
    mkMainMode = mode; // "class" | "subject"
  }
  if (typeof loadMarksheetView === "function") {
    loadMarksheetView();
  }
  // Hide the old 2-tab top switcher inside #view-marksheet since both now have separate main tabs
  setTimeout(() => {
    const root = document.getElementById("view-marksheet");
    if (!root) return;
    const firstChild = root.firstElementChild;
    if (firstChild && firstChild.querySelector('button[onclick*="switchMarksMainMode"]')) {
      firstChild.classList.add("hidden");
    }
  }, 30);
}

function openDedicatedResultTab() {
  const host = document.getElementById("resultTabHost");
  if (!host) return;

  // Detect any results.js entry function automatically
  const fnNames = ["loadResultsView", "renderResultsView", "renderResultView", "renderResultsUI", "openResultsTab", "renderClassResults"];
  for (const fn of fnNames) {
    if (typeof window[fn] === "function") {
      try {
        window[fn](host);
        return;
      } catch (e) {}
    }
  }

  // Fallback: if results.js injects a "પરિણામ" button into #view-marksheet, trigger it inside #view-result
  host.innerHTML = `
    <div class="space-y-3">
      <p class="text-sm font-extrabold text-indigo-950">🏆 પરિણામ (Result)</p>
      <p class="text-xs text-slate-500">જો રીઝલ્ટ અહીં આપમેળે ન દેખાય તો નીચેના બટન પર ક્લિક કરો.</p>
      <button type="button" onclick="triggerLegacyResultView()" class="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold">
        🏆 પરિણામ ખોલો
      </button>
    </div>`;
}

function triggerLegacyResultView() {
  if (typeof loadMarksheetView === "function") {
    document.getElementById("view-marksheet")?.classList.remove("hidden");
    loadMarksheetView();
    setTimeout(() => {
      const btn = [...document.querySelectorAll("#view-marksheet button")].find(b => /પરિણામ|result/i.test(b.textContent || ""));
      if (btn) btn.click();
    }, 100);
  }
}

// =========================================================
// 3. SUBJECT TEACHERS SUMMARY CARD (વિષય શિક્ષકો Tab)
// =========================================================
function renderSubjectTeachersSummary() {
  const box = document.getElementById("subjectTeachersSummaryBox");
  if (!box) return;
  const map = appData?.classSettings?.subjectTeachers || {};
  const entries = Object.entries(map).filter(([, v]) => v && String(v).trim());
  const seatPrefix = appData?.classSettings?.seatPrefix || "";

  let html = "";
  if (seatPrefix) {
    html += `<div class="sm:col-span-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-extrabold">
      🏆 બોર્ડ સીટ નંબર પ્રિફિક્સ: ${seatPrefix}
    </div>`;
  }
  if (!entries.length) {
    html += `<div class="sm:col-span-2 p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-slate-500">
      હજી કોઈ વિષય શિક્ષક સેટ કરેલ નથી. ઉપર <b>⚙️ સેટિંગ ખોલો</b> બટન પર ક્લિક કરો.
    </div>`;
  } else {
    html += entries.map(([sub, teacher]) => `
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
        <span class="font-extrabold text-indigo-900">${sub}</span>
        <span class="font-bold text-slate-700">${teacher}</span>
      </div>`).join("");
  }
  box.innerHTML = html;
}

// =========================================================
// 4. CLASS REGISTER DEFAULT TABLE (વર્ગ રજીસ્ટર)
// =========================================================
function renderClassRegisterTable() {
  const tbody = document.getElementById("classRegisterTableBody");
  const cnt = document.getElementById("regTableCount");
  if (!tbody) return;
  const list = typeof getActiveStudents === "function" ? getActiveStudents() : [];
  if (cnt) cnt.textContent = list.length;

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="py-6 text-center text-slate-400">કોઈ વિદ્યાર્થી નોંધાયેલ નથી. <b>👨‍🎓 વિદ્યાર્થી યાદી</b> માંથી ઉમેરો.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(s => `
    <tr class="hover:bg-indigo-50/50 cursor-pointer" onclick="showStudentFullProfileById('${s.id}')">
      <td class="py-2 px-3 text-center font-extrabold text-indigo-900">${s.roll || "-"}</td>
      <td class="py-2 px-3">${s.grNo || "-"}</td>
      <td class="py-2 px-3 font-extrabold text-slate-900">${s.name || "-"}</td>
      <td class="py-2 px-3">${s.caste || s.subCaste || "-"}</td>
      <td class="py-2 px-3">${s.category || "-"}</td>
      <td class="py-2 px-3">${s.gender || "-"}</td>
      <td class="py-2 px-3">${s.whatsapp || "-"}</td>
      <td class="py-2 px-3">${s.fatherMobile || s.mobile || s.motherMobile || "-"}</td>
    </tr>`).join("");
}

// =========================================================
// 5. SEARCH STUDENT -> 50+ FULL INFORMATION ON SINGLE PAGE
// =========================================================
const STUDENT_FIELD_LABELS = {
  roll: "રોલ નંબર", grNo: "GR નંબર", name: "વિદ્યાર્થીનું પૂરું નામ", gender: "જાતિ (Gender)",
  dob: "જન્મ તારીખ", birthPlace: "જન્મ સ્થળ", religion: "ધર્મ", category: "કેટેગરી",
  caste: "જ્ઞાતિ (Cast)", subCaste: "પેટા જ્ઞાતિ", bloodGroup: "બ્લડ ગ્રુપ",
  uid: "Child UID (18 અંક)", diseNo: "DISE / PEN નંબર", apaarId: "APAAR ID",
  aadhaar: "આધાર નંબર", rationCard: "રેશનકાર્ડ નંબર", rationType: "રેશનકાર્ડ પ્રકાર",
  fatherName: "પિતાનું નામ", motherName: "માતાનું નામ", fatherOcc: "પિતાનો વ્યવસાય",
  motherOcc: "માતાનો વ્યવસાય", annualIncome: "વાર્ષિક આવક",
  whatsapp: "WhatsApp નંબર", fatherMobile: "પિતાનો મોબાઇલ", motherMobile: "માતાનો મોબાઇલ",
  mobile: "મોબાઇલ નંબર", email: "ઈમેલ", address: "સરનામું", village: "ગામ / શહેર",
  taluka: "તાલુકો", district: "જિલ્લો", pincode: "પિનકોડ",
  admissionDate: "પ્રવેશ તારીખ", prevSchool: "અગાઉની શાળા", medium: "માધ્યમ",
  thirdLang: "તૃતીય ભાષા", optionalSub: "વૈકલ્પિક વિષય", vocationalTrade: "વોકેશનલ ટ્રેડ",
  bankName: "બેંકનું નામ", bankAccount: "બેંક ખાતા નંબર", ifsc: "IFSC કોડ",
  branchName: "બેંક શાખા", bplNo: "BPL નંબર", disability: "દિવ્યાંગતા",
  scholarship: "શિષ્યવૃત્તિ", transport: "વાહન વ્યવસ્થા", status: "સ્થિતિ (Status)"
};

function searchStudentFullProfile() {
  const q = (document.getElementById("studentSearchInput")?.value || "").trim().toLowerCase();
  const box = document.getElementById("studentFullProfileView");
  if (!box) return;

  if (!q) {
    box.classList.add("hidden");
    showToast("રોલ નંબર, GR, નામ અથવા UID લખીને Search દબાવો.", "🔍");
    return;
  }

  const all = appData.students || [];
  const matches = all.filter(s =>
    String(s.roll || "").toLowerCase() === q ||
    String(s.grNo || "").toLowerCase().includes(q) ||
    String(s.name || "").toLowerCase().includes(q) ||
    String(s.uid || "").toLowerCase().includes(q) ||
    String(s.whatsapp || "").includes(q) ||
    String(s.fatherMobile || "").includes(q)
  );

  if (!matches.length) {
    box.classList.remove("hidden");
    box.innerHTML = `<div class="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs font-bold text-rose-800 flex items-center justify-between">
      <span>"${q}" માટે કોઈ વિદ્યાર્થી મળ્યો નથી.</span>
      <button onclick="document.getElementById('studentFullProfileView').classList.add('hidden')" class="px-3 py-1 rounded-lg bg-rose-700 text-white">✕</button>
    </div>`;
    return;
  }

  renderFullProfileCards(matches);
}

function showStudentFullProfileById(studentId) {
  const s = (appData.students || []).find(x => x.id === studentId);
  if (!s) return;
  switchRegisterSub("students");
  renderFullProfileCards([s]);
  document.getElementById("studentFullProfileView")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderFullProfileCards(students) {
  const box = document.getElementById("studentFullProfileView");
  if (!box) return;
  box.classList.remove("hidden");

  box.innerHTML = students.map(s => {
    const keys = Object.keys(s).filter(k => k !== "id" && s[k] !== "" && s[k] != null);
    const itemsHtml = keys.map(k => {
      const label = STUDENT_FIELD_LABELS[k] || k;
      return `
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <p class="text-[10px] font-bold text-slate-500">${label}</p>
          <p class="text-xs font-extrabold text-slate-900 mt-0.5 break-words">${s[k]}</p>
        </div>`;
    }).join("");

    return `
      <div class="bg-white rounded-2xl p-4 border-2 border-indigo-300 shadow-md space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div>
            <h3 class="text-sm md:text-base font-extrabold text-indigo-950">રોલ ${s.roll || "-"} • ${s.name || ""}</h3>
            <p class="text-[11px] font-bold text-slate-500">GR: ${s.grNo || "-"} • કુલ ભરેલી વિગતો: ${keys.length}</p>
          </div>
          <div class="flex items-center gap-2">
            ${typeof openStudentFormModal === "function" ? `<button onclick="openStudentFormModal('${s.id}')" class="px-3 py-1.5 rounded-xl bg-indigo-700 text-white text-xs font-extrabold">✎ સુધારો</button>` : ""}
            <button onclick="document.getElementById('studentFullProfileView').classList.add('hidden')" class="px-3 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-extrabold">✕ બંધ કરો</button>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          ${itemsHtml}
        </div>
      </div>`;
  }).join("");
}

// =========================================================
// 6. TEXTBOOKS & BOARD QUESTION PAPERS (GOOGLE SHEET -> PDF VIEWER)
// =========================================================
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
    box.innerHTML = `<p class="text-xs text-slate-400 text-center py-6 md:col-span-2">કોઈ પાઠ્યપુસ્તક મળ્યું નથી.</p>`;
    return;
  }

  box.innerHTML = filtered.map(item => `
    <div class="flex items-center justify-between gap-2 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-indigo-50/60 transition">
      <div class="min-w-0">
        <p class="text-xs font-extrabold text-slate-900 truncate">${item.Title || `${item.Subject} પાઠ્યપુસ્તક`}</p>
        <p class="text-[11px] font-bold text-slate-500 mt-0.5">ધોરણ ${item.Std || "-"} • ${item.Subject || "-"}</p>
      </div>
      <button type="button" onclick="openInPdfViewer('${(item.DriveLink || "").replace(/'/g, "\\'")}', '${(item.Title || item.Subject || "Textbook").replace(/'/g, "\\'")}')"
        class="shrink-0 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-800 text-white text-xs font-extrabold">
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
    box.innerHTML = `<p class="text-xs text-slate-400 text-center py-6 md:col-span-2">કોઈ બોર્ડ પ્રશ્નપત્ર મળ્યું નથી.</p>`;
    return;
  }

  box.innerHTML = filtered.map(item => `
    <div class="flex items-center justify-between gap-2 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 transition">
      <div class="min-w-0">
        <p class="text-xs font-extrabold text-slate-900 truncate">${item.Title || `${item.Subject} બોર્ડ પેપર`}</p>
        <p class="text-[11px] font-bold text-slate-500 mt-0.5">ધોરણ ${item.Std || "-"} • ${item.Subject || "-"} ${item.Year ? `• ${item.Year}` : ""}</p>
      </div>
      <button type="button" onclick="openInPdfViewer('${(item.DriveLink || "").replace(/'/g, "\\'")}', '${(item.Title || item.Subject || "Board Paper").replace(/'/g, "\\'")}')"
        class="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold">
        📄 PDF ખોલો
      </button>
    </div>`).join("");
}
