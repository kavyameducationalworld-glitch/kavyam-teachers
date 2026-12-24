// marks.js — Kavyam Educational World (Phase 3: Class Marks Entry + Subject Teacher Marksheet & A4 PDF)

const MK_GRADES = ["A1", "A2", "B1", "B2", "C1", "C2", "D", "E1", "E2", "AB"];
const MK_SUBJECT_LIST = [
  "Maths", "Science", "Social Science", "Gujarati", "English", "Hindi", "Sanskrit",
  "Computer", "P.T.", "Drawing", "Music", "Trade"
];

let mkMainMode = "class";      // "class" | "subject"
let mkClassTab = "regular";    // "regular" | "internal" | "board"
let mkExam = "First";          // "First" | "Second" | "Annual"
let mkSubjectId = "";
let mkBoardStudentId = "";

// Subject Book State
let sbBookId = "";
let sbTab = "entry";           // "entry" | "internal" | "pdf"
let sbExam = "First";

function ensureMarksStore() {
  if (!appData.marks || typeof appData.marks !== "object") appData.marks = {};
  if (!appData.marks.classMarks || typeof appData.marks.classMarks !== "object") appData.marks.classMarks = {};
  if (!Array.isArray(appData.marks.subjectBooks)) appData.marks.subjectBooks = [];
  return appData.marks;
}

function mkCalcGrade(val, max) {
  if (val === "" || val == null || val === "AB" || !max) return "";
  const p = (100 * Number(val)) / max;
  if (p > 90) return "A1";
  if (p > 80) return "A2";
  if (p > 70) return "B1";
  if (p > 60) return "B2";
  if (p > 50) return "C1";
  if (p > 40) return "C2";
  if (p >= 33) return "D";
  if (p > 20) return "E1";
  return "E2";
}

function mkIsFail(val, max) {
  if (val === "" || val == null || val === "AB") return false;
  return Number(val) * 100 < 33 * max;
}

function mkPad(v) {
  if (v === "" || v == null) return "";
  if (v === "AB") return "AB";
  return /^\d+$/.test(String(v)) ? String(Number(v)).padStart(2, "0") : String(v);
}

// --- Get Class Subjects based on Std 9/10 & General/Vocational ---
function getClassSubjects() {
  const isTen = String(appData.teacher.std) === "10";
  const isVoc = appData.teacher.stream === "Vocational";
  const students = getActiveStudents();
  const cs = appData.classSettings?.subjectTeachers || {};

  const subs = [
    { id: "GUJARATI", name: "ગુજરાતી", kind: "core", match: () => true },
    { id: "ENGLISH", name: "અંગ્રેજી", kind: "core", match: () => true },
    { id: "MATHS", name: "ગણિત", kind: "core", match: () => true },
    { id: "SCIENCE", name: "વિજ્ઞાન", kind: "core", match: () => true },
    { id: "SOCIAL_SCIENCE", name: "સામાજિક વિજ્ઞાન", kind: "core", match: () => true },
    { id: "HINDI", name: "હિન્દી", kind: "core", match: s => (s.thirdLang || "હિન્દી") === "હિન્દી" },
    { id: "SANSKRIT", name: "સંસ્કૃત", kind: "core", match: s => s.thirdLang === "સંસ્કૃત" },
    { id: "P_T", name: "P.T.", kind: "opt", match: s => (s.optionalSub || "P.T.") === "P.T." },
    { id: "COMPUTER", name: "Computer", kind: "opt", match: s => s.optionalSub === "Computer" },
    { id: "DRAWING", name: "Drawing", kind: "opt", match: s => s.optionalSub === "Drawing" },
    { id: "MUSIC", name: "Music", kind: "opt", match: s => s.optionalSub === "Music" }
  ];

  if (isVoc) {
    const trades = [...new Set(students.map(s => s.vocationalTrade).filter(Boolean))];
    trades.forEach(tr => {
      const tid = "TRADE_" + tr.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
      subs.push({ id: tid, name: tr, kind: "trade", match: s => s.vocationalTrade === tr });
    });
  }

  return subs
    .map(sub => ({
      ...sub,
      teacher: cs[sub.name] || "",
      students: students.filter(sub.match),
      maxFor: exam => {
        if (exam === "Internal" || exam === "Revised") return 20;
        if (exam === "Annual") return 80;
        if (exam === "Board") return sub.kind === "opt" ? 0 : 80;
        if (isTen) return sub.kind === "opt" ? 100 : 80;
        return 50;
      }
    }))
    .filter(sub => sub.students.length > 0 || sub.kind === "core");
}

function getStudentMarkVal(studentId, key) {
  const store = ensureMarksStore();
  return store.classMarks[studentId]?.[key] ?? "";
}

function setStudentMarkVal(studentId, key, val) {
  const store = ensureMarksStore();
  if (!store.classMarks[studentId]) store.classMarks[studentId] = {};
  if (val === "" || val == null) delete store.classMarks[studentId][key];
  else store.classMarks[studentId][key] = String(val);
}

function calcFiveFromExam(studentId, sub, exam) {
  const raw = getStudentMarkVal(studentId, `${exam} / ${sub.id}`);
  if (raw === "AB") return "AB";
  if (raw === "") return "";
  const max = sub.maxFor(exam);
  return max ? ((5 * Number(raw)) / max).toFixed(2) : "";
}

// =========================================================
// ENTRY POINT (Overrides index.html loadMarksheetView)
// =========================================================
function loadMarksheetView() {
  ensureMarksStore();
  const root = document.getElementById("view-marksheet");
  if (!root) return;

  root.innerHTML = `
    <div class="max-w-xl grid grid-cols-2 bg-slate-200/80 p-1 rounded-2xl gap-1">
      <button onclick="switchMarksMainMode('class')" class="py-2.5 px-2 rounded-xl text-xs font-extrabold transition min-h-[42px] ${mkMainMode === "class" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">
        📋 વર્ગ ગુણપત્રક (ધો. ${appData.teacher.std || "10"})
      </button>
      <button onclick="switchMarksMainMode('subject')" class="py-2.5 px-2 rounded-xl text-xs font-extrabold transition min-h-[42px] ${mkMainMode === "subject" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">
        📑 મારું ગુણપત્રક (A4 PDF)
      </button>
    </div>
    <div id="marksModuleBody" class="space-y-4"></div>
  `;

  if (mkMainMode === "class") renderClassMarksUI();
  else renderSubjectBookUI();
}

function switchMarksMainMode(m) {
  mkMainMode = m;
  loadMarksheetView();
}

// =========================================================
// PART 1: CLASS MARKS ENTRY (Regular, Internal 20, Board)
// =========================================================
function renderClassMarksUI() {
  const body = document.getElementById("marksModuleBody");
  const isTen = String(appData.teacher.std) === "10";
  const allSubs = getClassSubjects();
  const activeStudents = getActiveStudents();

  if (!activeStudents.length) {
    body.innerHTML = `<div class="bg-white rounded-2xl p-6 text-center border border-dashed border-slate-300 text-xs text-slate-500">
      પહેલા <b>વર્ગ રજીસ્ટર → વિદ્યાર્થી યાદી</b> માં વિદ્યાર્થીઓ ઉમેરો.
    </div>`;
    return;
  }

  if (!isTen && mkClassTab === "board") mkClassTab = "regular";
  if (isTen && mkExam === "Annual") mkExam = "First";

  const visibleSubs = allSubs.filter(s => {
    if (mkClassTab === "regular" && !isTen && s.kind === "opt" && (mkExam === "First" || mkExam === "Second")) return false;
    return s.students.length > 0;
  });

  if (!visibleSubs.some(s => s.id === mkSubjectId)) mkSubjectId = visibleSubs[0]?.id || "";
  if (!activeStudents.some(s => s.id === mkBoardStudentId)) mkBoardStudentId = activeStudents[0]?.id || "";

  body.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
      <!-- Sub-Tabs -->
      <div class="grid ${isTen ? "grid-cols-3" : "grid-cols-2"} gap-1.5">
        <button onclick="mkClassTab='regular';renderClassMarksUI()" class="py-2 rounded-xl text-xs font-extrabold transition min-h-[40px] ${mkClassTab === "regular" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}">
          📝 ગુણ એન્ટ્રી
        </button>
        <button onclick="mkClassTab='internal';renderClassMarksUI()" class="py-2 rounded-xl text-xs font-extrabold transition min-h-[40px] ${mkClassTab === "internal" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"}">
          🧮 આંતરિક (20)
        </button>
        ${isTen ? `
          <button onclick="mkClassTab='board';renderClassMarksUI()" class="py-2 rounded-xl text-xs font-extrabold transition min-h-[40px] ${mkClassTab === "board" ? "bg-gradient-to-r from-amber-400 to-pink-500 text-slate-900 shadow-xs" : "bg-amber-50 text-amber-900 border border-amber-200"}">
            🏆 બોર્ડ પરીક્ષા
          </button>` : ""}
      </div>

      <!-- Selectors -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        ${mkClassTab === "regular" ? `
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">પરીક્ષા</label>
            <select onchange="mkExam=this.value;renderClassMarksUI()" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[42px]">
              <option value="First" ${mkExam === "First" ? "selected" : ""}>પ્રથમ પરીક્ષા (First Exam)</option>
              <option value="Second" ${mkExam === "Second" ? "selected" : ""}>બીજી પરીક્ષા (Second Exam)</option>
              ${!isTen ? `<option value="Annual" ${mkExam === "Annual" ? "selected" : ""}>વાર્ષિક પરીક્ષા (Annual Exam)</option>` : ""}
            </select>
          </div>` : ""}

        ${mkClassTab !== "board" ? `
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">વિષય</label>
            <select onchange="mkSubjectId=this.value;renderClassMarksUI()" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[42px]">
              ${visibleSubs.map(s => `<option value="${s.id}" ${s.id === mkSubjectId ? "selected" : ""}>${s.name} (${s.students.length} વિદ્યાર્થી)</option>`).join("")}
            </select>
          </div>` : `
          <div class="sm:col-span-2">
            <label class="block text-[11px] font-bold text-slate-500 mb-1">વિદ્યાર્થી પસંદ કરો (બોર્ડ ગુણ એન્ટ્રી)</label>
            <select onchange="mkBoardStudentId=this.value;renderClassMarksUI()" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[42px]">
              ${activeStudents.map(s => `<option value="${s.id}" ${s.id === mkBoardStudentId ? "selected" : ""}>રોલ ${s.roll} • ${s.name} (GR: ${s.grNo || "-"})</option>`).join("")}
            </select>
          </div>`}
      </div>
    </div>

    <div id="mkClassWorkspace" class="space-y-3"></div>
  `;

  if (mkClassTab === "regular") renderClassRegularEntry(visibleSubs.find(s => s.id === mkSubjectId));
  else if (mkClassTab === "internal") renderClassInternalEntry(visibleSubs.find(s => s.id === mkSubjectId));
  else renderClassBoardEntry(activeStudents.find(s => s.id === mkBoardStudentId), allSubs);
}

// --- 1A. Regular Marks Entry + Excel Paste ---
function renderClassRegularEntry(sub) {
  const ws = document.getElementById("mkClassWorkspace");
  if (!sub) return;
  const max = sub.maxFor(mkExam);
  const fieldKey = `${mkExam} / ${sub.id}`;

  ws.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 bg-indigo-950 text-white rounded-2xl px-4 py-2.5 text-xs font-bold sticky top-[62px] z-20 shadow-md">
      <span>${sub.name} • કુલ ગુણ: ${max} ${sub.teacher ? "• " + sub.teacher : ""}</span>
      <span id="mkLiveCounter">ગણતરી...</span>
    </div>

    <!-- Excel Paste Details -->
    <details id="mkExcelDetails" class="bg-white rounded-2xl p-3.5 border border-indigo-200 shadow-xs text-xs">
      <summary class="font-extrabold text-indigo-800 cursor-pointer">📋 Excel માંથી સીધા ગુણ પેસ્ટ કરો (${sub.students.length} પંક્તિ)</summary>
      <div class="mt-2.5 space-y-2">
        <p class="text-[11px] text-slate-500">માત્ર ગુણની ૧ કોલમ રોલ નંબરના ક્રમમાં પેસ્ટ કરો (0 થી ${max} અથવા AB). ખાલી લાઇન યથાવત્ રહેશે.</p>
        <textarea id="mkExcelText" rows="4" placeholder="45&#10;38&#10;AB&#10;29" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono"></textarea>
        <button type="button" onclick="applyClassExcelPaste('${sub.id}', ${max})" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
          ✅ ગુણ ભરો
        </button>
      </div>
    </details>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5" id="mkRegCards">
      ${sub.students.map((s, idx) => {
        const val = mkPad(getStudentMarkVal(s.id, fieldKey));
        const grade = mkCalcGrade(val, max);
        const fail = mkIsFail(val, max);
        return `
          <div class="bg-white rounded-2xl p-3 border ${fail ? "border-rose-300 bg-rose-50/40" : "border-slate-200"} flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <span class="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-extrabold text-xs flex items-center justify-center shrink-0">${s.roll}</span>
              <div class="min-w-0">
                <p class="text-xs font-bold text-slate-800 truncate">${s.name}</p>
                <p class="text-[10px] text-slate-400 font-bold">GR: ${s.grNo || "-"}</p>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <input type="text" inputmode="numeric" maxlength="${max === 100 ? 3 : 2}" value="${val}"
                data-sid="${s.id}" data-idx="${idx}" data-max="${max}" data-key="${fieldKey}"
                oninput="onClassMarkChange(this)" placeholder="/${max}"
                class="mk-reg-inp w-14 h-10 text-center rounded-xl border-2 border-slate-200 focus:border-indigo-500 font-extrabold text-sm outline-none">
              <button type="button" onclick="toggleClassMarkAB(this)" data-sid="${s.id}" data-key="${fieldKey}"
                class="px-2 h-10 rounded-xl text-[11px] font-extrabold border ${val === "AB" ? "bg-rose-600 text-white border-rose-600" : "bg-slate-100 text-slate-600 border-slate-200"}">
                AB
              </button>
              <span id="mkG-${s.id}" class="w-9 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold ${!grade ? "bg-slate-100 text-slate-400" : fail ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-800"}">
                ${grade || "–"}
              </span>
            </div>
          </div>`;
      }).join("")}
    </div>

    <div class="sticky bottom-16 lg:bottom-3 z-20">
      <button onclick="saveMarksToDrive()" class="w-full sm:w-auto sm:px-8 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm shadow-lg active:scale-[0.98] min-h-[48px]">
        💾 બધા ગુણ Drive માં સેવ કરો
      </button>
    </div>
  `;
  updateClassRegCounter(max);
}

function onClassMarkChange(inp) {
  const max = Number(inp.dataset.max);
  let v = inp.value.trim().toUpperCase();
  if (v !== "" && v !== "AB") {
    if (!/^\d+$/.test(v) || Number(v) > max) {
      inp.classList.add("border-rose-500", "bg-rose-50");
      return;
    }
  }
  inp.classList.remove("border-rose-500", "bg-rose-50");
  setStudentMarkVal(inp.dataset.sid, inp.dataset.key, v);

  const gEl = document.getElementById("mkG-" + inp.dataset.sid);
  const grade = mkCalcGrade(v, max);
  const fail = mkIsFail(v, max);
  if (gEl) {
    gEl.textContent = grade || "–";
    gEl.className = `w-9 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold ${!grade ? "bg-slate-100 text-slate-400" : fail ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-800"}`;
  }
  updateClassRegCounter(max);

  // Auto-advance on 2 digits
  if (/^\d{2}$/.test(v) && !(max === 100 && v === "10")) {
    const all = Array.from(document.querySelectorAll(".mk-reg-inp"));
    const next = all[Number(inp.dataset.idx) + 1];
    if (next) { next.focus(); next.select(); }
  }
}

function toggleClassMarkAB(btn) {
  const sid = btn.dataset.sid;
  const key = btn.dataset.key;
  const inp = document.querySelector(`.mk-reg-inp[data-sid="${sid}"]`);
  if (!inp) return;
  inp.value = inp.value === "AB" ? "" : "AB";
  btn.className = `px-2 h-10 rounded-xl text-[11px] font-extrabold border ${inp.value === "AB" ? "bg-rose-600 text-white border-rose-600" : "bg-slate-100 text-slate-600 border-slate-200"}`;
  onClassMarkChange(inp);
}

function updateClassRegCounter(max) {
  const inputs = Array.from(document.querySelectorAll(".mk-reg-inp"));
  let filled = 0, ab = 0, pass = 0, fail = 0;
  inputs.forEach(i => {
    const v = i.value.trim().toUpperCase();
    if (v === "AB") ab++;
    else if (v !== "" && /^\d+$/.test(v)) {
      filled++;
      if (mkIsFail(v, max)) fail++; else pass++;
    }
  });
  const pending = inputs.length - filled - ab;
  const el = document.getElementById("mkLiveCounter");
  if (el) el.textContent = `કુલ ${inputs.length} • ભરેલ ${filled} • પાસ ${pass} • નાપાસ ${fail} • AB ${ab} • બાકી ${pending}`;
}

function applyClassExcelPaste(subId, max) {
  const txt = document.getElementById("mkExcelText").value.replace(/\r\n?/g, "\n");
  const lines = txt.split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  const inputs = Array.from(document.querySelectorAll(".mk-reg-inp"));
  if (!lines.length) { showToast("પહેલા ગુણ પેસ્ટ કરો", "⚠️"); return; }

  let applied = 0, skipped = 0;
  lines.forEach((raw, idx) => {
    const inp = inputs[idx];
    if (!inp) return;
    const v = raw.trim().toUpperCase();
    if (!v) return;
    if (v === "AB" || (/^\d{1,3}$/.test(v) && Number(v) <= max)) {
      inp.value = mkPad(v);
      onClassMarkChange(inp);
      applied++;
    } else {
      skipped++;
    }
  });
  document.getElementById("mkExcelText").value = "";
  document.getElementById("mkExcelDetails").open = false;
  showToast(`${applied} ગુણ ભરાયા${skipped ? ` (${skipped} અમાન્ય છોડ્યા)` : ""}. હવે Save દબાવો!`, "✅");
}

// --- 1B. Internal 20 Marks Entry (5 + 5 + 5 + 5) ---
function renderClassInternalEntry(sub) {
  const ws = document.getElementById("mkClassWorkspace");
  if (!sub) return;
  const isTen = String(appData.teacher.std) === "10";
  const autoFromExams = isTen || sub.kind === "core";

  ws.innerHTML = `
    <div class="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 text-xs text-indigo-900 font-semibold">
      ${autoFromExams
        ? "🧮 પ્રથમ (5) અને બીજી (5) પરીક્ષામાંથી આપમેળે ગણતરી થાય છે. કોઈ પરીક્ષામાં AB હોય તો ત્યાં 0–5 લખી શકાશે. ભાગ 3 અને 4 (5–5 ગુણ) અહીં ભરો."
        : "🧮 આ વિષય માટે ચારેય ભાગમાં (0 થી 5) ગુણ ભરો. કુલ 20 માંથી આપમેળે ગણાશે."}
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
      <table class="w-full text-xs text-center whitespace-nowrap">
        <thead class="bg-indigo-900 text-white">
          <tr>
            <th class="py-2.5 px-3 text-left">રોલ · નામ</th>
            <th class="py-2.5 px-2">ભાગ 1 (/5)</th>
            <th class="py-2.5 px-2">ભાગ 2 (/5)</th>
            <th class="py-2.5 px-2">ભાગ 3 (/5)</th>
            <th class="py-2.5 px-2">ભાગ 4 (/5)</th>
            <th class="py-2.5 px-3 bg-emerald-800">કુલ (/20)</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${sub.students.map(s => {
            const p1Auto = autoFromExams ? calcFiveFromExam(s.id, sub, "First") : null;
            const p2Auto = autoFromExams ? calcFiveFromExam(s.id, sub, "Second") : null;
            const p1Saved = getStudentMarkVal(s.id, `Internal 1 / ${sub.id}`);
            const p2Saved = getStudentMarkVal(s.id, `Internal 2 / ${sub.id}`);
            const p3 = getStudentMarkVal(s.id, `Internal 3 / ${sub.id}`) || "5";
            const p4 = getStudentMarkVal(s.id, `Internal 4 / ${sub.id}`) || "5";

            const v1 = p1Auto && p1Auto !== "AB" ? p1Auto : p1Saved;
            const v2 = p2Auto && p2Auto !== "AB" ? p2Auto : p2Saved;
            const tot = (v1 !== "" && v2 !== "" && p3 !== "" && p4 !== "")
              ? String(Math.round(Number(v1) + Number(v2) + Number(p3) + Number(p4)))
              : "–";

            const cellPart = (partNo, autoVal, curVal) => {
              if (autoVal && autoVal !== "AB") {
                return `<span class="font-bold text-indigo-800">${autoVal}</span>`;
              }
              return `<input type="number" step="0.5" min="0" max="5" value="${curVal}" placeholder="${autoVal === "AB" ? "AB→0-5" : "0-5"}"
                data-sid="${s.id}" data-sub="${sub.id}" data-part="${partNo}" oninput="onInternalPartChange(this)"
                class="w-16 text-center rounded-lg border border-slate-300 py-1 font-bold text-xs">`;
            };

            return `
              <tr>
                <td class="py-2 px-3 text-left font-bold text-slate-800">${s.roll}. ${s.name}</td>
                <td class="py-2 px-2">${cellPart(1, p1Auto, p1Saved)}</td>
                <td class="py-2 px-2">${cellPart(2, p2Auto, p2Saved)}</td>
                <td class="py-2 px-2">${cellPart(3, null, p3)}</td>
                <td class="py-2 px-2">${cellPart(4, null, p4)}</td>
                <td id="intTot-${s.id}" class="py-2 px-3 font-extrabold text-emerald-800 bg-emerald-50/70">${tot}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>

    <button onclick="saveInternalTotalsAndSync('${sub.id}')" class="w-full sm:w-auto sm:px-8 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm shadow-md min-h-[48px]">
      💾 આંતરિક ગુણ Drive માં સેવ કરો
    </button>
  `;
}

function onInternalPartChange(inp) {
  const v = inp.value.trim();
  if (v !== "" && (isNaN(v) || Number(v) < 0 || Number(v) > 5)) {
    inp.classList.add("border-rose-500", "bg-rose-50");
    return;
  }
  inp.classList.remove("border-rose-500", "bg-rose-50");
  const sid = inp.dataset.sid, subId = inp.dataset.sub, part = inp.dataset.part;
  setStudentMarkVal(sid, `Internal ${part} / ${subId}`, v);

  const sub = getClassSubjects().find(s => s.id === subId);
  const isTen = String(appData.teacher.std) === "10";
  const auto = isTen || sub?.kind === "core";
  const p1A = auto ? calcFiveFromExam(sid, sub, "First") : null;
  const p2A = auto ? calcFiveFromExam(sid, sub, "Second") : null;
  const v1 = p1A && p1A !== "AB" ? p1A : getStudentMarkVal(sid, `Internal 1 / ${subId}`);
  const v2 = p2A && p2A !== "AB" ? p2A : getStudentMarkVal(sid, `Internal 2 / ${subId}`);
  const v3 = getStudentMarkVal(sid, `Internal 3 / ${subId}`) || "5";
  const v4 = getStudentMarkVal(sid, `Internal 4 / ${subId}`) || "5";
  const tot = (v1 !== "" && v2 !== "" && v3 !== "" && v4 !== "")
    ? String(Math.round(Number(v1) + Number(v2) + Number(v3) + Number(v4))) : "";
  setStudentMarkVal(sid, `Internal / ${subId}`, tot);
  const tEl = document.getElementById("intTot-" + sid);
  if (tEl) tEl.textContent = tot || "–";
}

async function saveInternalTotalsAndSync(subId) {
  const sub = getClassSubjects().find(s => s.id === subId);
  const isTen = String(appData.teacher.std) === "10";
  if (sub) {
    const auto = isTen || sub.kind === "core";
    sub.students.forEach(s => {
      const p1A = auto ? calcFiveFromExam(s.id, sub, "First") : null;
      const p2A = auto ? calcFiveFromExam(s.id, sub, "Second") : null;
      const v1 = p1A && p1A !== "AB" ? p1A : getStudentMarkVal(s.id, `Internal 1 / ${subId}`);
      const v2 = p2A && p2A !== "AB" ? p2A : getStudentMarkVal(s.id, `Internal 2 / ${subId}`);
      const v3 = getStudentMarkVal(s.id, `Internal 3 / ${subId}`) || "5";
      const v4 = getStudentMarkVal(s.id, `Internal 4 / ${subId}`) || "5";
      setStudentMarkVal(s.id, `Internal 3 / ${subId}`, v3);
      setStudentMarkVal(s.id, `Internal 4 / ${subId}`, v4);
      if (v1 !== "" && v2 !== "") {
        setStudentMarkVal(s.id, `Internal / ${subId}`, String(Math.round(Number(v1) + Number(v2) + Number(v3) + Number(v4))));
      }
    });
  }
  await syncWithDrive(true);
}

// --- 1C. Std 10 Board Exam Entry ---
function renderClassBoardEntry(student, allSubs) {
  const ws = document.getElementById("mkClassWorkspace");
  if (!student) return;
  const studentSubs = allSubs.filter(s => s.match(student));
  const seatPrefix = appData.classSettings?.seatPrefix || "";
  const seatNo = appData.classSettings?.seatNos?.[student.id] || "";

  let grandTotal = 0, grandMax = 0;

  const rowsHtml = studentSubs.map(sub => {
    if (sub.kind === "opt") {
      const th = getStudentMarkVal(student.id, `Board Theory / ${sub.id}`);
      const pr = getStudentMarkVal(student.id, `Board Practical / ${sub.id}`);
      const gOpt = cur => `<option value="">–</option>` + MK_GRADES.map(g => `<option value="${g}" ${g === cur ? "selected" : ""}>${g}</option>`).join("");
      return `
        <tr>
          <td class="py-2 px-3 text-left font-bold text-slate-800">${sub.name} (વૈકલ્પિક)</td>
          <td colspan="2" class="py-2 px-2">
            <select onchange="setStudentMarkVal('${student.id}','Board Theory / ${sub.id}',this.value)" class="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold">${gOpt(th)}</select>
            <span class="text-[10px] text-slate-500 ml-1">Th</span>
          </td>
          <td colspan="2" class="py-2 px-2">
            <select onchange="setStudentMarkVal('${student.id}','Board Practical / ${sub.id}',this.value)" class="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold">${gOpt(pr)}</select>
            <span class="text-[10px] text-slate-500 ml-1">Pr</span>
          </td>
          <td class="py-2 px-2 text-slate-400">–</td>
        </tr>`;
    }

    const bd = getStudentMarkVal(student.id, `Board / ${sub.id}`);
    const intr = getStudentMarkVal(student.id, `Internal / ${sub.id}`);
    const rev = getStudentMarkVal(student.id, `Revised / ${sub.id}`);
    const effInt = rev !== "" ? rev : intr;
    let tot = "–", grade = "–";
    if (bd === "AB") { tot = "AB"; grade = "AB"; }
    else if (bd !== "" && effInt !== "") {
      const sum = Number(bd) + Number(effInt);
      tot = String(sum);
      grade = Number(bd) < 26 && sum > 20 ? "E1" : mkCalcGrade(sum, 100);
      grandTotal += sum;
      grandMax += 100;
    }

    return `
      <tr>
        <td class="py-2 px-3 text-left font-bold text-slate-800">${sub.name}</td>
        <td class="py-2 px-1.5">
          <input type="text" maxlength="2" value="${bd}" placeholder="/80"
            onchange="setStudentMarkVal('${student.id}','Board / ${sub.id}',this.value.trim().toUpperCase());renderClassMarksUI()"
            class="w-14 text-center rounded-lg border border-slate-300 py-1 font-extrabold text-xs">
        </td>
        <td class="py-2 px-1.5 font-bold text-slate-600">${intr || "–"}</td>
        <td class="py-2 px-1.5">
          <input type="number" min="0" max="20" value="${rev}" placeholder="Rev"
            onchange="setStudentMarkVal('${student.id}','Revised / ${sub.id}',this.value.trim());renderClassMarksUI()"
            class="w-14 text-center rounded-lg border border-amber-300 bg-amber-50/40 py-1 font-bold text-xs">
        </td>
        <td class="py-2 px-2 font-extrabold text-indigo-800">${tot}</td>
        <td class="py-2 px-2 font-extrabold ${["E1", "E2", "AB"].includes(grade) ? "text-rose-600" : "text-emerald-700"}">${grade}</td>
      </tr>`;
  }).join("");

  ws.innerHTML = `
    <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-amber-950">
      <span>🏆 રોલ ${student.roll} • ${student.name} ${seatNo ? `• Seat: ${seatPrefix}${seatNo}` : ""}</span>
      <span>કુલ: ${grandMax ? `${grandTotal} / ${grandMax} (${((grandTotal * 100) / grandMax).toFixed(2)}%)` : "–"}</span>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
      <table class="w-full text-xs text-center whitespace-nowrap">
        <thead class="bg-indigo-900 text-white">
          <tr>
            <th class="py-2.5 px-3 text-left">વિષય</th>
            <th class="py-2.5 px-2">Board /80</th>
            <th class="py-2.5 px-2">Int. /20</th>
            <th class="py-2.5 px-2">Revised</th>
            <th class="py-2.5 px-2">કુલ /100</th>
            <th class="py-2.5 px-2">ગ્રેડ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
      </table>
    </div>

    <button onclick="saveMarksToDrive()" class="w-full sm:w-auto sm:px-8 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm shadow-md min-h-[48px]">
      💾 બોર્ડ ગુણ Drive માં સેવ કરો
    </button>
  `;
}

async function saveMarksToDrive() {
  await syncWithDrive(true);
}

// =========================================================
// PART 2: SUBJECT TEACHER MARKSHEET + A4 PDF DOWNLOAD
// =========================================================
function renderSubjectBookUI() {
  const body = document.getElementById("marksModuleBody");
  const books = ensureMarksStore().subjectBooks;
  let book = books.find(b => b.id === sbBookId) || books[0] || null;
  if (book) sbBookId = book.id;

  const bookOptions = books.map(b => `<option value="${b.id}" ${b.id === sbBookId ? "selected" : ""}>ધો. ${b.std}-${b.div} • ${b.subject} (${b.n})</option>`).join("");

  body.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="grid grid-cols-3 bg-slate-100 p-1 rounded-xl gap-1 w-full sm:w-auto sm:min-w-[300px]">
          <button onclick="sbTab='entry';renderSubjectBookUI()" class="py-2 px-2 rounded-lg text-xs font-extrabold ${sbTab === "entry" ? "bg-indigo-600 text-white" : "text-slate-600"}">📝 ગુણ એન્ટ્રી</button>
          <button onclick="sbTab='pdf';renderSubjectBookUI()" class="py-2 px-2 rounded-lg text-xs font-extrabold ${sbTab === "pdf" ? "bg-indigo-600 text-white" : "text-slate-600"}">🖨️ A4 PDF</button>
          <button onclick="sbTab='new';renderSubjectBookUI()" class="py-2 px-2 rounded-lg text-xs font-extrabold ${sbTab === "new" ? "bg-indigo-600 text-white" : "text-slate-600"}">➕ નવો વર્ગ</button>
        </div>

        ${books.length && sbTab !== "new" ? `
          <select onchange="sbBookId=this.value;renderSubjectBookUI()" class="flex-1 sm:max-w-xs rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[40px]">
            ${bookOptions}
          </select>` : ""}
      </div>
    </div>

    <div id="sbWorkspace" class="space-y-3"></div>
  `;

  if (sbTab === "new" || !book) renderNewSubjectBookForm();
  else if (sbTab === "pdf") renderSubjectBookPDFList(books);
  else renderSubjectBookEntry(book);
}

function renderNewSubjectBookForm() {
  const ws = document.getElementById("sbWorkspace");
  ws.innerHTML = `
    <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3 max-w-lg">
      <h3 class="text-sm font-extrabold text-indigo-900">➕ નવો વર્ગ / વિષય ગુણપત્રક ઉમેરો</h3>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">ધોરણ</label>
          <select id="sbNewStd" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
            <option value="9">ધોરણ 9</option>
            <option value="10" selected>ધોરણ 10</option>
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">વર્ગ (A, B, C...)</label>
          <input id="sbNewDiv" value="A" maxlength="5" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold uppercase min-h-[42px]">
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">વિષય</label>
          <select id="sbNewSub" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
            ${MK_SUBJECT_LIST.map(s => `<option value="${s}">${s}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">કુલ વિદ્યાર્થી (રોલ નં.)</label>
          <input id="sbNewCount" type="number" min="1" max="300" value="50" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
        </div>
      </div>
      <button onclick="createSubjectBook()" class="w-full py-3 rounded-xl bg-indigo-600 text-white text-xs font-extrabold min-h-[44px]">
        ✅ ગુણપત્રક બનાવો
      </button>
    </div>
  `;
}

async function createSubjectBook() {
  const std = document.getElementById("sbNewStd").value;
  const div = document.getElementById("sbNewDiv").value.trim().toUpperCase() || "A";
  const subject = document.getElementById("sbNewSub").value;
  const n = parseInt(document.getElementById("sbNewCount").value, 10) || 40;
  if (n < 1 || n > 300) { showToast("વિદ્યાર્થી સંખ્યા 1 થી 300 વચ્ચે રાખો", "⚠️"); return; }

  const book = {
    id: "sb_" + Date.now(),
    std, div, subject, n,
    tests: []
  };
  ensureMarksStore().subjectBooks.push(book);
  sbBookId = book.id;
  sbTab = "entry";
  sbExam = "First";
  renderSubjectBookUI();
  await syncWithDrive(true);
}

function getOrCreateTest(book, title) {
  let t = book.tests.find(x => x.title === title);
  if (!t) {
    const defMax = title.startsWith("Unit") ? 25 : (title === "Annual" || book.std === "10" ? 80 : 50);
    t = { title, max: defMax, split: "", left: [], rows: Array.from({ length: book.n }, () => [""]) };
    book.tests.push(t);
  }
  while (t.rows.length < book.n) t.rows.push(t.split ? ["", ""] : [""]);
  return t;
}

function sbRowTotal(t, row) {
  if (!row) return "";
  if (!t.split) return row[0] || "";
  if (row.includes("AB")) return "AB";
  if (row.includes("")) return "";
  return String(Number(row[0]) + Number(row[1]));
}

function renderSubjectBookEntry(book) {
  const ws = document.getElementById("sbWorkspace");
  const exams = ["First", "Second", book.std === "9" ? "Annual" : "Board", "Unit 1", "Unit 2", "Unit 3", "Unit 4"];
  if (!exams.includes(sbExam)) sbExam = "First";
  const t = getOrCreateTest(book, sbExam);
  const limits = t.split ? t.split.split("+").map(Number) : null;

  ws.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
      <div>
        <label class="block text-[11px] font-bold text-slate-500 mb-1">પરીક્ષા</label>
        <select onchange="sbExam=this.value;renderSubjectBookUI()" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[42px]">
          ${exams.map(e => `<option value="${e}" ${e === sbExam ? "selected" : ""}>${e.replace(/^Unit /, "Unit Test ")}</option>`).join("")}
        </select>
      </div>
      <div>
        <label class="block text-[11px] font-bold text-slate-500 mb-1">પેટર્ન (Theory + Practical)</label>
        <select onchange="changeSubjectBookSplit('${book.id}','${t.title}',this.value)" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
          <option value="" ${!t.split ? "selected" : ""}>એક જ કુલ ગુણ</option>
          <option value="50+50" ${t.split === "50+50" ? "selected" : ""}>50 + 50 (100)</option>
          <option value="30+50" ${t.split === "30+50" ? "selected" : ""}>30 + 50 (80)</option>
          <option value="40+40" ${t.split === "40+40" ? "selected" : ""}>40 + 40 (80)</option>
        </select>
      </div>
      <div>
        <label class="block text-[11px] font-bold text-slate-500 mb-1">કુલ ગુણ</label>
        <input type="number" min="1" max="100" value="${t.max}" ${limits ? "disabled" : ""}
          onchange="updateSubjectBookMax('${book.id}','${t.title}',this.value)"
          class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-extrabold min-h-[42px]">
      </div>
    </div>

    <!-- Excel Paste for Subject Book -->
    <details id="sbExcelDetails" class="bg-white rounded-2xl p-3 border border-indigo-200 text-xs">
      <summary class="font-extrabold text-indigo-800 cursor-pointer">📋 Excel માંથી ગુણ પેસ્ટ કરો (${book.n} રોલ નં.)</summary>
      <div class="mt-2 space-y-2">
        <textarea id="sbExcelText" rows="4" placeholder="45&#10;32&#10;AB" class="w-full rounded-xl border border-slate-300 p-2 text-xs font-mono"></textarea>
        <button type="button" onclick="applySubjectBookExcel('${book.id}','${t.title}')" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">✅ ગુણ ભરો</button>
      </div>
    </details>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
      <table class="w-full text-xs text-center whitespace-nowrap">
        <thead class="bg-indigo-900 text-white">
          <tr>
            <th class="py-2 px-2">Roll</th>
            ${limits ? `<th class="py-2 px-2">Th /${limits[0]}</th><th class="py-2 px-2">Pr /${limits[1]}</th><th class="py-2 px-2">Total</th>` : `<th class="py-2 px-2">ગુણ /${t.max}</th>`}
            <th class="py-2 px-2">Grade</th>
            <th class="py-2 px-2">AB / LEFT</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${Array.from({ length: book.n }, (_, i) => {
            const row = t.rows[i];
            const isLeft = (t.left || []).includes(i);
            const tot = sbRowTotal(t, row);
            const grade = isLeft ? "LEFT" : mkCalcGrade(tot, t.max);
            const fail = !isLeft && mkIsFail(tot, t.max);
            return `
              <tr class="${isLeft ? "bg-slate-100 text-slate-400" : fail ? "bg-rose-50/50" : ""}">
                <td class="py-1.5 px-2 font-extrabold">${i + 1}</td>
                ${limits ? `
                  <td class="py-1.5 px-1"><input ${isLeft ? "disabled" : ""} value="${row[0] || ""}" maxlength="2" onchange="setSbVal('${book.id}','${t.title}',${i},0,this.value)" class="w-12 text-center rounded-lg border border-slate-300 py-1 font-bold"></td>
                  <td class="py-1.5 px-1"><input ${isLeft ? "disabled" : ""} value="${row[1] || ""}" maxlength="2" onchange="setSbVal('${book.id}','${t.title}',${i},1,this.value)" class="w-12 text-center rounded-lg border border-slate-300 py-1 font-bold"></td>
                  <td class="py-1.5 px-2 font-extrabold">${isLeft ? "–" : (tot || "–")}</td>` : `
                  <td class="py-1.5 px-1"><input ${isLeft ? "disabled" : ""} value="${row[0] || ""}" maxlength="${t.max === 100 ? 3 : 2}" onchange="setSbVal('${book.id}','${t.title}',${i},0,this.value)" class="w-16 text-center rounded-lg border border-slate-300 py-1 font-extrabold"></td>`}
                <td class="py-1.5 px-2 font-extrabold ${fail ? "text-rose-600" : "text-emerald-700"}">${grade || "–"}</td>
                <td class="py-1.5 px-2 space-x-1">
                  <button type="button" ${isLeft ? "disabled" : ""} onclick="setSbVal('${book.id}','${t.title}',${i},0,'${row[0] === "AB" ? "" : "AB"}')" class="px-2 py-1 rounded-lg text-[10px] font-bold ${row[0] === "AB" ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-700"}">AB</button>
                  <button type="button" onclick="toggleSbLeft('${book.id}','${t.title}',${i})" class="px-2 py-1 rounded-lg text-[10px] font-bold ${isLeft ? "bg-slate-700 text-white" : "bg-slate-100 text-slate-600"}">LEFT</button>
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>

    <div class="flex flex-wrap gap-2">
      <button onclick="saveMarksToDrive()" class="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-xs shadow-md min-h-[46px]">
        💾 Drive માં સેવ કરો
      </button>
      <button onclick="downloadSubjectBookPDF('${book.id}','${t.title}')" class="px-6 py-3 rounded-2xl bg-slate-900 text-white font-extrabold text-xs shadow-md min-h-[46px]">
        🖨️ આ પરીક્ષાની A4 PDF ડાઉનલોડ
      </button>
    </div>
  `;
}

function changeSubjectBookSplit(bookId, title, split) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  if (!b) return;
  const t = getOrCreateTest(b, title);
  t.split = split;
  t.max = split ? split.split("+").reduce((a, v) => a + Number(v), 0) : t.max;
  t.rows = Array.from({ length: b.n }, () => split ? ["", ""] : [""]);
  renderSubjectBookUI();
}

function updateSubjectBookMax(bookId, title, val) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  const t = b?.tests.find(x => x.title === title);
  const n = parseInt(val, 10);
  if (t && n >= 1 && n <= 100) { t.max = n; renderSubjectBookUI(); }
}

function setSbVal(bookId, title, idx, part, val) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  const t = b?.tests.find(x => x.title === title);
  if (!t) return;
  const lim = t.split ? Number(t.split.split("+")[part]) : t.max;
  const v = String(val || "").trim().toUpperCase();
  if (v !== "" && v !== "AB" && (!/^\d{1,3}$/.test(v) || Number(v) > lim)) {
    showToast(`0 થી ${lim} અથવા AB લખો`, "⚠️");
    renderSubjectBookUI();
    return;
  }
  t.rows[idx][part] = v === "AB" ? "AB" : (v === "" ? "" : String(Number(v)));
  renderSubjectBookUI();
}

function toggleSbLeft(bookId, title, idx) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  const t = b?.tests.find(x => x.title === title);
  if (!t) return;
  t.left = t.left || [];
  t.left = t.left.includes(idx) ? t.left.filter(x => x !== idx) : t.left.concat(idx);
  renderSubjectBookUI();
}

function applySubjectBookExcel(bookId, title) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  const t = b?.tests.find(x => x.title === title);
  if (!t) return;
  const lines = document.getElementById("sbExcelText").value.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  const lim = t.split ? Number(t.split.split("+")[0]) : t.max;
  let ok = 0;
  lines.forEach((raw, i) => {
    if (i >= b.n) return;
    const v = raw.trim().toUpperCase();
    if (!v) return;
    if (v === "LEFT") { if (!(t.left || []).includes(i)) t.left.push(i); ok++; return; }
    if (v === "AB" || (/^\d{1,3}$/.test(v) && Number(v) <= lim)) { t.rows[i][0] = v; ok++; }
  });
  document.getElementById("sbExcelText").value = "";
  document.getElementById("sbExcelDetails").open = false;
  renderSubjectBookUI();
  showToast(`${ok} ગુણ ભરાયા! હવે Drive માં સેવ કરો.`, "✅");
}

function renderSubjectBookPDFList(books) {
  const ws = document.getElementById("sbWorkspace");
  const cards = [];
  books.forEach(b => {
    b.tests.forEach(t => {
      cards.push(`
        <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex items-center justify-between gap-2">
          <div>
            <p class="text-xs font-extrabold text-slate-800">ધો. ${b.std}-${b.div} • ${b.subject}</p>
            <p class="text-[11px] text-slate-500 font-bold">${t.title.replace(/^Unit /, "Unit Test ")} (કુલ ગુણ: ${t.max})</p>
          </div>
          <button onclick="downloadSubjectBookPDF('${b.id}','${t.title}')" class="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
            ⬇️ PDF
          </button>
        </div>`);
    });
  });
  ws.innerHTML = cards.length
    ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${cards.join("")}</div>`
    : `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300">ગુણ એન્ટ્રી કર્યા પછી અહીં PDF મળશે.</div>`;
}

// --- A4 Portrait 2-Column Subject Marksheet PDF (70 Rolls/Page) ---
function downloadSubjectBookPDF(bookId, title) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  const t = b?.tests.find(x => x.title === title);
  if (!b || !t) return;

  showToast("A4 માર્કશીટ PDF તૈયાર થઈ રહ્યું છે...", "⏳");
  const present = t.rows.filter((r, i) => !(t.left || []).includes(i) && !["", "AB"].includes(sbRowTotal(t, r)));
  const passCount = present.filter(r => !mkIsFail(sbRowTotal(t, r), t.max)).length;
  const imgs = [];
  const red = "#cf1535", pink = "#e11d48";
  const pageTotal = Math.max(1, Math.ceil(b.n / 70));

  for (let start = 0; start < b.n; start += 70) {
    const c = document.createElement("canvas");
    c.width = 1800; c.height = 2546;
    const g = c.getContext("2d");
    g.scale(1.5, 1.5);
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1200, 1698);
    g.translate(48, 42);
    g.textAlign = "center"; g.textBaseline = "middle";

    const box = (x, y, w, h, v = "", size = 20, bold = true, color = "#000", bg = "", border = true) => {
      if (bg) { g.fillStyle = bg; g.fillRect(x, y, w, h); }
      if (border) { g.strokeStyle = "#334155"; g.strokeRect(x, y, w, h); }
      g.fillStyle = color;
      g.font = `${bold ? "bold " : ""}${size}px "Times New Roman", serif`;
      g.fillText(String(v), x + w / 2, y + h / 2 + 1, w - 8);
    };

    box(0, 0, 1104, 54, (appData.teacher.school || "KAVYAM EDUCATIONAL WORLD").toUpperCase(), 30);
    box(0, 54, 140, 44, "");
    box(140, 54, 280, 44, t.title.replace(/^Unit /, "Unit Test ").toUpperCase(), 24, true, "#fff", "#dc2626");
    box(420, 54, 684, 44, `EXAMINATION - ${appData.teacher.year || "2026-27"}`, 24, true, "#000", "#e2e8f0");
    box(0, 98, 180, 38, "STD & DIV:");
    box(180, 98, 160, 38, `${b.std}-${b.div}`, 22, true, pink);
    box(340, 98, 130, 38, "Subject:");
    box(470, 98, 352, 38, b.subject.toUpperCase(), 22, true, red);
    box(822, 98, 282, 38, `Total Marks: ${t.max}`);

    const head = t.split
      ? ["Roll No", "Th/" + t.split.split("+")[0], "Pr/" + t.split.split("+")[1], "Total", "Grade", "5-Mk"]
      : ["Roll No", "Marks", "GRADE", "Out of 5"];
    const w = 552 / head.length, h = 34;

    for (let k = 0; k < 2; k++) {
      head.forEach((lbl, j) => box(k * 552 + j * w, 136, w, 36, lbl, 19, true, "#000", "#f1f5f9"));
      for (let i = 0; i < 35; i++) {
        const ix = start + k * 35 + i;
        const r = t.rows[ix];
        const gone = (t.left || []).includes(ix);
        const v = sbRowTotal(t, r);
        const five = (v === "" || v === "AB" || gone) ? "" : ((5 * Number(v)) / t.max).toFixed(2);
        const cells = !r ? [ix + 1] : gone ? [ix + 1, "LEFT"] : [ix + 1, ...(t.split ? r : []), v, mkCalcGrade(v, t.max), five];
        const fail = !gone && !!r && mkIsFail(v, t.max);
        head.forEach((_, j) => box(k * 552 + j * w, 172 + i * h, w, h, cells[j] ?? "", 20, j === 0, fail ? red : "#000"));
      }
    }

    let y = 172 + 35 * h;
    const cell = (j, n, a) => box(j * 138, y, n * 138, 35, a, 20);
    cell(0, 1, "Appeared:"); cell(1, 1, present.length); cell(2, 1, "");
    cell(3, 1, "PASSED:"); cell(4, 1, passCount);
    cell(5, 2, "PERCENTAGE:"); cell(7, 1, present.length ? ((passCount * 100) / present.length).toFixed(2) + "%" : "—");

    const gradeGrid = [["A1", "B1", "C1", "D"], ["A2", "B2", "C2", "E1"], ["", "", "", "E2"]];
    for (let i = 0; i < 3; i++) {
      y += 35;
      gradeGrid[i].forEach((gr, j) => {
        if (gr) {
          cell(2 * j, 1, gr);
          cell(2 * j + 1, 1, present.filter(r => mkCalcGrade(sbRowTotal(t, r), t.max) === gr).length);
        }
      });
    }
    box(0, y, 690, 88, `Examiner's Name:   ${appData.teacher.name || ""}`, 20);
    box(690, y + 35, 414, 53, "Signature: ______________________", 19);

    // Branded Footer
    g.fillStyle = "#312e81"; g.fillRect(0, 1565, 1104, 3);
    g.textAlign = "left"; g.fillStyle = "#312e81"; g.font = "bold 18px Arial";
    g.fillText("By: Manish Sir | PDF created with Kavyam Educational World", 0, 1592);
    g.textAlign = "right"; g.fillStyle = "#475569";
    g.fillText(`Page ${1 + start / 70} / ${pageTotal}`, 1104, 1592);

    imgs.push(atob(c.toDataURL("image/jpeg", 0.95).split(",")[1]));
  }

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  const obj = (i, s) => { offsets[i] = pdf.length; pdf += `${i} 0 obj\n${s}\nendobj\n`; };
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Count ${imgs.length} /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`);
  imgs.forEach((img, i) => {
    const n = 3 + i * 3, cmd = "q 595.28 0 0 841.89 0 0 cm /Im Do Q";
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
    obj(n + 1, `<< /Type /XObject /Subtype /Image /Width 1800 /Height 2546 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n${img}\nendstream`);
    obj(n + 2, `<< /Length ${cmd.length} >>\nstream\n${cmd}\nendstream`);
  });
  const at = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n` + offsets.slice(1).map(n => String(n).padStart(10, "0") + " 00000 n \n").join("");
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([Uint8Array.from(pdf, ch => ch.charCodeAt(0))], { type: "application/pdf" }));
  a.download = `Marksheet-${b.std}-${b.div}-${b.subject}-${t.title}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  showToast("A4 PDF માર્કશીટ ડાઉનલોડ થઈ ગઈ!", "✅");
}
// Auto-rename "મારું ગુણપત્રક" -> "માર્કશીટ" & add Edit/Delete controls for Marksheet classes
(function enhanceMarksheetTab() {
  function renameMarksheetLabels() {
    const targets = [
      document.getElementById("sideBtn-marksheet"),
      document.querySelector('[onclick*="marksheet"]'),
      ...document.querySelectorAll("button, a, span, h1, h2, h3, label")
    ].filter(Boolean);

    targets.forEach(el => {
      if (el.children.length === 0 && /મારું\s*ગુણપત્રક/i.test(el.textContent || "")) {
        el.textContent = el.textContent.replace(/મારું\s*ગુણપત્રક/gi, "માર્કશીટ");
      }
    });
  }

  function findClassesStore() {
    if (typeof appData === "undefined" || !appData) return null;
    const keys = ["marksheetClasses", "marksClasses", "customClasses", "classes", "examClasses"];
    for (const k of keys) {
      if (Array.isArray(appData[k])) return { store: appData, key: k };
    }
    if (appData.marks && typeof appData.marks === "object") {
      for (const k of keys) {
        if (Array.isArray(appData.marks[k])) return { store: appData.marks, key: k };
      }
    }
    return null;
  }

  function ensureClassManageBar() {
    const view = document.getElementById("view-marksheet");
    if (!view || document.getElementById("kavyamClassManageBar")) return;

    const sel = view.querySelector("select");
    const bar = document.createElement("div");
    bar.id = "kavyamClassManageBar";
    bar.className = "no-print flex flex-wrap items-center gap-2 my-2";
    bar.innerHTML = `
      <button type="button" id="btnEditMarkClass" class="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-extrabold">✎ વર્ગ Edit</button>
      <button type="button" id="btnDelMarkClass" class="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold">🗑️ વર્ગ Delete</button>
    `;

    if (sel && sel.parentElement) sel.parentElement.after(bar);
    else view.prepend(bar);

    document.getElementById("btnEditMarkClass").onclick = async () => {
      const targetSel = view.querySelector("select");
      const curVal = targetSel ? targetSel.value : "";
      const curText = targetSel?.selectedOptions?.[0]?.textContent?.trim() || curVal;
      if (!curVal) return alert("પહેલા વર્ગ પસંદ કરો.");

      const nextName = prompt("નવું વર્ગ નામ લખો:", curText);
      if (!nextName || !nextName.trim()) return;
      const clean = nextName.trim();

      const found = findClassesStore();
      if (found) {
        found.store[found.key] = found.store[found.key].map(item => {
          if (typeof item === "string") return item === curVal ? clean : item;
          if (item && (item.id === curVal || item.name === curVal || item.label === curVal)) {
            return { ...item, name: clean, label: clean };
          }
          return item;
        });
      }
      if (targetSel?.selectedOptions?.[0]) {
        targetSel.selectedOptions[0].textContent = clean;
        targetSel.selectedOptions[0].value = clean;
      }
      if (typeof renderAllViews === "function") renderAllViews();
      if (typeof syncWithDrive === "function") await syncWithDrive(true);
    };

    document.getElementById("btnDelMarkClass").onclick = async () => {
      const targetSel = view.querySelector("select");
      const curVal = targetSel ? targetSel.value : "";
      const curText = targetSel?.selectedOptions?.[0]?.textContent?.trim() || curVal;
      if (!curVal) return alert("પહેલા વર્ગ પસંદ કરો.");
      if (!confirm(`"${curText}" વર્ગ કાઢી નાખવો છે?`)) return;

      const found = findClassesStore();
      if (found) {
        found.store[found.key] = found.store[found.key].filter(item => {
          if (typeof item === "string") return item !== curVal;
          return item?.id !== curVal && item?.name !== curVal && item?.label !== curVal;
        });
      }
      if (targetSel) {
        const opt = [...targetSel.options].find(o => o.value === curVal);
        if (opt) opt.remove();
      }
      if (typeof renderAllViews === "function") renderAllViews();
      if (typeof syncWithDrive === "function") await syncWithDrive(true);
    };
  }

  function run() {
    renameMarksheetLabels();
    ensureClassManageBar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
  setTimeout(run, 800);
  setTimeout(run, 2000);
})();
// =========================================================
// INTERNAL ENTRY MOBILE FIT: SHOW ONLY ROLL NO (NO ID NEEDED)
// =========================================================
(function kavyamInternalEntryRollOnly() {
  function applyRollOnlyToInternalEntry() {
    document.querySelectorAll("table").forEach(tbl => {
      const firstRow = tbl.querySelector("thead tr") || tbl.querySelector("tr");
      if (!firstRow) return;

      const headers = [...firstRow.querySelectorAll("th, td")];
      if (headers.length < 5) return;

      const headerTexts = headers.map(h => (h.textContent || "").trim());
      const isInternalEntryTable =
        headerTexts.some(t => /ભાગ\s*1/i.test(t)) &&
        headerTexts.some(t => /કુલ/i.test(t));
      if (!isInternalEntryTable) return;

      // 1. Header: "રોલ • નામ" -> "રોલ"
      const firstTh = headers[0];
      if (/રોલ/i.test(firstTh.textContent || "")) {
        firstTh.textContent = "રોલ";
        firstTh.style.width = "46px";
        firstTh.style.textAlign = "center";
        firstTh.style.padding = "8px 4px";
      }

      // 2. Rows: "1. NAYKA AAROHI..." -> "1"
      const rows = tbl.querySelectorAll("tbody tr");
      rows.forEach(tr => {
        if (tr === firstRow) return;
        const td = tr.children[0];
        if (!td) return;

        const txt = (td.textContent || "").trim();
        const m = txt.match(/^(\d+)/);
        if (m) {
          if (!td.title && txt.length > m[1].length) td.title = txt;
          if (td.textContent.trim() !== m[1]) td.textContent = m[1];
          td.style.textAlign = "center";
          td.style.fontWeight = "800";
          td.style.padding = "8px 4px";
          td.style.whiteSpace = "nowrap";
        }

        // Mobile fit: compact inputs inside this table
        tr.querySelectorAll("input").forEach(inp => {
          inp.style.width = "100%";
          inp.style.maxWidth = "56px";
          inp.style.minWidth = "0";
          inp.style.padding = "4px 2px";
          inp.style.textAlign = "center";
        });
      });

      // 3. Fit table inside mobile screen
      tbl.style.width = "100%";
      tbl.style.minWidth = "0";
      tbl.style.tableLayout = "fixed";
      if (tbl.parentElement) {
        tbl.parentElement.style.overflowX = "hidden";
      }
    });
  }

  const obs = new MutationObserver(() => applyRollOnlyToInternalEntry());
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener("DOMContentLoaded", () => {
      obs.observe(document.body, { childList: true, subtree: true });
    });
  }
  setInterval(applyRollOnlyToInternalEntry, 500);
})();
