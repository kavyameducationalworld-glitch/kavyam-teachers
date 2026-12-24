// results.js — Kavyam Educational World (Phase 4: Std 9-10 Result Engine, Achievement, Grace, Rank & Print)

let resExam = "";
let resSelectedStudentId = "";

function ensureResultStore() {
  if (!appData.results || typeof appData.results !== "object") appData.results = {};
  if (!appData.results.overrides || typeof appData.results.overrides !== "object") appData.results.overrides = {};
  if (!appData.results.boardGrace || typeof appData.results.boardGrace !== "object") appData.results.boardGrace = {};
  return appData.results;
}

// Hook into Marksheet tab to add "🏆 પરિણામ (Result)" as 3rd sub-tab without editing marks.js
(function attachResultTab() {
  window.loadMarksheetView = function () {
    ensureMarksStore();
    ensureResultStore();
    const root = document.getElementById("view-marksheet");
    if (!root) return;

    root.innerHTML = `
      <div class="max-w-2xl grid grid-cols-3 bg-slate-200/80 p-1 rounded-2xl gap-1 no-print">
        <button onclick="switchMarksMainMode('class')" class="py-2.5 px-2 rounded-xl text-xs font-extrabold transition min-h-[42px] ${mkMainMode === "class" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">
          📋 વર્ગ ગુણપત્રક
        </button>
        <button onclick="switchMarksMainMode('subject')" class="py-2.5 px-2 rounded-xl text-xs font-extrabold transition min-h-[42px] ${mkMainMode === "subject" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">
          📑 મારું ગુણપત્રક
        </button>
        <button onclick="switchMarksMainMode('result')" class="py-2.5 px-2 rounded-xl text-xs font-extrabold transition min-h-[42px] ${mkMainMode === "result" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">
          🏆 પરિણામ
        </button>
      </div>
      <div id="marksModuleBody" class="space-y-4"></div>
    `;

    if (mkMainMode === "class") renderClassMarksUI();
    else if (mkMainMode === "subject") renderSubjectBookUI();
    else renderResultModuleUI();
  };
})();

function resGrade(v, c2Min = 40) {
  if (v > 90) return "A1";
  if (v > 80) return "A2";
  if (v > 70) return "B1";
  if (v > 60) return "B2";
  if (v > 50) return "C1";
  if (v > c2Min) return "C2";
  if (v >= 33) return "D";
  if (v > 20) return "E1";
  return "E2";
}

function getStudentAttendanceSummary(student) {
  const keys = Object.keys(appData.attendance || {}).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k));
  const today = todayISO();
  let working = 0, present = 0;
  for (const d of keys) {
    if (d > today) continue;
    const rec = appData.attendance[d];
    const type = rec?.type || "W";
    if (type !== "W") continue;
    working++;
    if (Array.isArray(rec.absentRolls)) {
      if (!rec.absentRolls.map(Number).includes(Number(student.roll))) present++;
    } else if (rec[student.id] === "P") {
      present++;
    }
  }
  return { working, present };
}

function computeStudentResult(student, allSubs, exam) {
  const std = String(appData.teacher.std || "10");
  const nine = std === "9";
  const annual = nine && exam === "Annual";
  const board = !nine && exam === "Board";
  const isFinal = annual || board;

  const store = ensureResultStore();
  const overrides = store.overrides[student.id] || {};
  const boardGraceList = store.boardGrace[student.id] || [];

  const blank = v => v == null || v === "";
  const num = v => (v === "AB" ? 0 : Number(v));
  const sum = arr => arr.reduce((a, b) => a + b, 0);

  const studentSubs = allSubs.filter(s => s.match(student));
  const result = {
    student,
    subjects: [],
    status: "PENDING",
    total: null,
    max: null,
    pct: null,
    grade: "",
    rank: "",
    promotion: "",
    missing: 0,
    allowed: 0,
    allowedGrace: 0,
    achievement: 0,
    grace: 0
  };

  let incomplete = false, absCount = 0, entries = 0;

  for (const sub of studentSubs) {
    const getVal = ex => {
      const k = `${ex} / ${sub.id}`;
      if (annual && Object.prototype.hasOwnProperty.call(overrides, k)) return overrides[k];
      return getStudentMarkVal(student.id, k);
    };

    const o = { id: sub.id, name: sub.name, kind: sub.kind };

    if (!isFinal) {
      if (nine && sub.kind !== "core") continue;
      const v = getVal(exam);
      if (blank(v)) incomplete = true;
      o.max = sub.maxFor(exam);
      o.mark = blank(v) ? null : (v === "AB" ? "AB" : Number(v));
      o.fail = o.mark === "AB" || (o.mark !== null && o.mark < (nine ? 17 : 26));
      if (o.mark === "AB") absCount++;
      entries++;
      o.grade = typeof o.mark === "number" ? resGrade(Math.round((100 * o.mark) / o.max)) : (o.mark === "AB" ? "AB" : "");
    } else if (annual) {
      const tests = sub.kind === "core" ? ["First", "Second", "Annual", "Internal"] : ["Annual", "Internal"];
      const vals = tests.map(getVal);
      o.tests = tests;
      o.values = vals.map(x => x ?? "");
      entries += vals.length;
      absCount += vals.filter(x => x === "AB").length;
      if (vals.some(blank)) {
        incomplete = true;
      } else {
        o.raw = sum(vals.map(num));
        o.mark = Math.round(o.raw / (sub.kind === "core" ? 2 : 1));
        o.grade = resGrade(o.mark);
        o.need = Math.max(0, 33 - o.mark);
        o.fail = o.need > 0;
      }
    } else if (sub.kind === "opt") {
      o.th = getStudentMarkVal(student.id, `Board Theory / ${sub.id}`);
      o.pr = getStudentMarkVal(student.id, `Board Practical / ${sub.id}`);
      if (!o.th || !o.pr) incomplete = true;
      o.fail = [o.th, o.pr].some(v => ["AB", "E1", "E2"].includes(v));
    } else {
      o.board = getVal("Board");
      o.internal = getVal("Internal");
      o.rev = getVal("Revised");
      o.finalInt = blank(o.rev) ? o.internal : o.rev;
      o.grace = boardGraceList.includes(sub.id);
      entries++;
      if (o.board === "AB") absCount++;
      if (blank(o.board) || blank(o.finalInt)) {
        incomplete = true;
      } else {
        o.mark = num(o.board) + num(o.finalInt);
        o.fail = !o.grace && (num(o.board) < 26 || o.mark < 33);
        o.grade = o.board === "AB" ? "AB" : o.grace ? "D" : o.fail ? (o.mark > 20 ? "E1" : "E2") : resGrade(o.mark);
      }
    }
    result.subjects.push(o);
  }

  const ss = result.subjects;
  const core = ss.filter(s => s.kind === "core");
  if (!ss.length) return result;
  if (nine && !annual && absCount > 0) return { ...result, status: "Absent" };
  if (incomplete) return result;
  if (entries && absCount === entries) return { ...result, total: isFinal ? null : 0, status: "Absent" };

  const scored = core;
  result.total = sum(scored.map(s => num(s.mark)));
  result.max = scored.length * (isFinal ? 100 : (nine ? 50 : 80));
  const pct = result.max ? (result.total * 100) / result.max : 0;

  let passed = !ss.some(s => s.fail);

  if (annual) {
    const missing = sum(ss.map(s => s.need || 0));
    const eligible = ss.every(s => (s.mark ?? 0) >= 25);
    const a = eligible ? Math.min(15, Math.max(0, Math.round(pct - 33))) : 0;
    const g = eligible ? 10 : 0;
    passed = missing <= a + g;
    let left = a;
    for (const s of ss) {
      s.ach = passed ? Math.min(left, s.need || 0) : 0;
      left -= s.ach;
      s.grace = passed ? (s.need || 0) - s.ach : 0;
    }
    result.missing = missing;
    result.allowed = a;
    result.allowedGrace = g;
    result.achievement = a - left;
    result.grace = sum(ss.map(s => s.grace || 0));
    result.promotion = passed ? "Y" : "N";
    result.status = !passed ? "FAIL" : result.grace ? "GRACE" : result.achievement ? "ACHIV" : "PASS";
  } else {
    result.status = passed ? "PASS" : "FAIL";
  }

  result.grade = !passed ? (Math.round(pct) > 20 ? "E1" : "E2") : result.status === "GRACE" ? "D" : resGrade(Math.round(pct), annual ? 41 : 40);
  if (!nine || (passed && !result.grace)) result.pct = pct;
  return result;
}

function assignRanks(results) {
  for (const x of results) {
    if (["PASS", "ACHIV"].includes(x.status) && x.pct != null) {
      x.rank = 1 + results.filter(y =>
        (y.status === x.status && y.pct > x.pct) ||
        (x.status === "ACHIV" && y.status === "PASS")
      ).length;
    } else {
      x.rank = "";
    }
  }
  return results;
}

// =========================================================
// RENDER RESULT MODULE UI
// =========================================================
function renderResultModuleUI() {
  const body = document.getElementById("marksModuleBody");
  const students = getActiveStudents();
  const std = String(appData.teacher.std || "10");
  const nine = std === "9";

  if (!students.length) {
    body.innerHTML = `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300">પહેલા વિદ્યાર્થી યાદીમાં વિદ્યાર્થી ઉમેરો.</div>`;
    return;
  }

  const exams = nine ? ["Annual", "First", "Second", "Internal"] : ["Board", "First", "Second", "Internal"];
  if (!exams.includes(resExam)) resExam = exams[0];

  const allSubs = getClassSubjects();
  const computed = resExam === "Internal" ? [] : assignRanks(students.map(s => computeStudentResult(s, allSubs, resExam)));

  const statusCounts = {};
  computed.forEach(r => { statusCounts[r.status] = (statusCounts[r.status] || 0) + 1; });

  const examLabels = {
    Annual: "🏆 વાર્ષિક (અંતિમ)",
    Board: "🏆 બોર્ડ (અંતિમ)",
    First: "પ્રથમ પરીક્ષા",
    Second: "બીજી પરીક્ષા",
    Internal: "આંતરિક (20)"
  };

  body.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3 no-print">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full sm:w-auto flex-1">
          ${exams.map(ex => `
            <button onclick="resExam='${ex}';resSelectedStudentId='';renderResultModuleUI()"
              class="py-2 px-2.5 rounded-xl text-xs font-extrabold transition min-h-[40px] ${resExam === ex ? "bg-indigo-600 text-white shadow-xs" : "bg-slate-100 text-slate-700"}">
              ${examLabels[ex]}
            </button>`).join("")}
        </div>
        <button onclick="printResultRegister()" class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold min-h-[40px]">
          🖨️ પરિણામ Print / PDF
        </button>
      </div>

      ${resExam !== "Internal" ? `
        <div class="flex flex-wrap gap-2 text-[11px] font-extrabold">
          ${Object.entries(statusCounts).map(([st, cnt]) => {
            const cls = st === "PASS" ? "bg-emerald-100 text-emerald-800"
              : (st === "ACHIV" || st === "GRACE") ? "bg-amber-100 text-amber-900"
              : st === "FAIL" ? "bg-rose-100 text-rose-700"
              : "bg-slate-100 text-slate-600";
            return `<span class="px-2.5 py-1 rounded-full ${cls}">${st}: ${cnt}</span>`;
          }).join("")}
        </div>` : ""}
    </div>

    <div id="resWorkspace" class="space-y-3"></div>
  `;

  if (resSelectedStudentId) {
    const idx = students.findIndex(s => s.id === resSelectedStudentId);
    if (idx >= 0) {
      renderSingleStudentResult(students[idx], computed[idx], allSubs);
      return;
    }
  }

  if (resExam === "Internal") renderInternalResultView(students, allSubs);
  else renderClassResultTable(computed);
}

function renderInternalResultView(students, allSubs) {
  const ws = document.getElementById("resWorkspace");
  ws.innerHTML = `
    <div id="resultPrintArea" class="grid grid-cols-1 md:grid-cols-2 gap-3">
      ${students.map(s => {
        const subs = allSubs.filter(sub => sub.match(s));
        return `
          <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-2">
            <p class="text-xs font-extrabold text-indigo-900">રોલ ${s.roll} • ${s.name} (GR: ${s.grNo || "-"})</p>
            <table class="w-full text-[11px] text-center border-collapse">
              <thead class="bg-slate-100 font-bold">
                <tr><th class="py-1.5 px-2 text-left border">વિષય</th><th class="py-1.5 px-1 border">1</th><th class="py-1.5 px-1 border">2</th><th class="py-1.5 px-1 border">3</th><th class="py-1.5 px-1 border">4</th><th class="py-1.5 px-2 border bg-indigo-50">કુલ /20</th></tr>
              </thead>
              <tbody>
                ${subs.map(sub => `
                  <tr>
                    <td class="py-1 px-2 text-left font-bold border">${sub.name}</td>
                    <td class="py-1 px-1 border">${getStudentMarkVal(s.id, `Internal 1 / ${sub.id}`) || "–"}</td>
                    <td class="py-1 px-1 border">${getStudentMarkVal(s.id, `Internal 2 / ${sub.id}`) || "–"}</td>
                    <td class="py-1 px-1 border">${getStudentMarkVal(s.id, `Internal 3 / ${sub.id}`) || "–"}</td>
                    <td class="py-1 px-1 border">${getStudentMarkVal(s.id, `Internal 4 / ${sub.id}`) || "–"}</td>
                    <td class="py-1 px-2 font-extrabold border bg-indigo-50/50">${getStudentMarkVal(s.id, `Internal / ${sub.id}`) || "–"}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>`;
      }).join("")}
    </div>`;
}

function renderClassResultTable(computed) {
  const ws = document.getElementById("resWorkspace");
  const t = appData.teacher;

  ws.innerHTML = `
    <div id="resultPrintArea" class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto p-2 sm:p-3">
      <div class="text-center border-b border-slate-200 pb-2 mb-2">
        <h3 class="text-sm font-extrabold text-indigo-950">${t.school || "કાવ્યમ એજ્યુકેશનલ વર્લ્ડ"}</h3>
        <p class="text-[11px] font-bold text-slate-600">ધોરણ ${t.std}-${t.div} (${t.stream}) • ${resExam} પરિણામ પત્રક • ${t.year}</p>
      </div>

      <table class="w-full text-xs text-center border-collapse whitespace-nowrap">
        <thead class="bg-indigo-900 text-white">
          <tr>
            <th class="py-2 px-2 border border-indigo-800">રોલ</th>
            <th class="py-2 px-3 text-left border border-indigo-800">વિદ્યાર્થીનું નામ</th>
            <th class="py-2 px-2 border border-indigo-800">કુલ ગુણ</th>
            <th class="py-2 px-2 border border-indigo-800">ટકા (%)</th>
            <th class="py-2 px-2 border border-indigo-800">ગ્રેડ</th>
            <th class="py-2 px-2 border border-indigo-800">રેન્ક</th>
            ${resExam === "Annual" ? `<th class="py-2 px-2 border border-indigo-800">સિદ્ધિ/કૃપા</th><th class="py-2 px-2 border border-indigo-800">પ્રમોશન</th>` : ""}
            <th class="py-2 px-2 border border-indigo-800">પરિણામ</th>
            <th class="py-2 px-2 border border-indigo-800 no-print">વિગત</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${computed.map(r => {
            const stCls = r.status === "PASS" ? "text-emerald-700 bg-emerald-50"
              : (r.status === "ACHIV" || r.status === "GRACE") ? "text-amber-800 bg-amber-50"
              : r.status === "FAIL" ? "text-rose-700 bg-rose-50"
              : "text-slate-500 bg-slate-50";
            return `
              <tr class="hover:bg-slate-50">
                <td class="py-2 px-2 font-extrabold border border-slate-200">${r.student.roll}</td>
                <td class="py-2 px-3 text-left font-bold text-slate-800 border border-slate-200">${r.student.name}</td>
                <td class="py-2 px-2 font-bold border border-slate-200">${r.total != null ? `${r.total} / ${r.max}` : "–"}</td>
                <td class="py-2 px-2 font-bold border border-slate-200">${r.pct != null ? r.pct.toFixed(2) + "%" : "–"}</td>
                <td class="py-2 px-2 font-extrabold border border-slate-200">${r.grade || "–"}</td>
                <td class="py-2 px-2 font-extrabold text-indigo-700 border border-slate-200">${r.rank || "–"}</td>
                ${resExam === "Annual" ? `
                  <td class="py-2 px-2 text-[11px] font-bold border border-slate-200">${r.achievement || r.grace ? `સિ:${r.achievement} કૃ:${r.grace}` : "–"}</td>
                  <td class="py-2 px-2 font-extrabold border border-slate-200">${r.promotion || "–"}</td>` : ""}
                <td class="py-2 px-2 font-extrabold border border-slate-200 ${stCls}">${r.status}</td>
                <td class="py-2 px-2 border border-slate-200 no-print">
                  <button onclick="resSelectedStudentId='${r.student.id}';renderResultModuleUI()" class="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-extrabold text-[11px]">
                    🔍 કાર્ડ / સુધારો
                  </button>
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>

      <div class="mt-3 pt-2 border-t border-dashed border-slate-300 flex justify-between text-[10px] font-bold text-slate-500">
        <span>By: Manish Sir | Kavyam Educational World</span>
        <span>વર્ગશિક્ષક: ${t.name || ""}</span>
      </div>
    </div>
  `;
}

// --- Single Student Result Card + Std 9 Correction / Std 10 Board Grace ---
function renderSingleStudentResult(student, r, allSubs) {
  const ws = document.getElementById("resWorkspace");
  const att = getStudentAttendanceSummary(student);
  const t = appData.teacher;
  const isAnnual = resExam === "Annual";
  const isBoard = resExam === "Board";

  ws.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 no-print">
      <button onclick="resSelectedStudentId='';renderResultModuleUI()" class="px-3.5 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-extrabold">
        ← આખા વર્ગનું પરિણામ
      </button>
      <button onclick="printResultRegister()" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
        🖨️ આ વિદ્યાર્થીનું પરિણામ કાર્ડ Print
      </button>
    </div>

    <div id="resultPrintArea" class="bg-white rounded-2xl p-4 border-2 border-slate-300 shadow-xs space-y-3">
      <div class="text-center border-b-2 border-indigo-900 pb-2">
        <h3 class="text-base font-extrabold text-indigo-950">${t.school || "કાવ્યમ એજ્યુકેશનલ વર્લ્ડ"}</h3>
        <p class="text-xs font-bold text-slate-600">પ્રગતિ પત્રક (${resExam}) • શૈક્ષણિક વર્ષ: ${t.year} • ધોરણ ${t.std}-${t.div}</p>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
        <div><span class="text-slate-400 font-bold">રોલ નં.:</span> <b>${student.roll}</b></div>
        <div><span class="text-slate-400 font-bold">GR નં.:</span> <b>${student.grNo || "-"}</b></div>
        <div class="col-span-2"><span class="text-slate-400 font-bold">નામ:</span> <b>${student.name}</b></div>
        <div><span class="text-slate-400 font-bold">જન્મતારીખ:</span> <b>${student.birthDate ? formatDDMMYYYY(student.birthDate) : "-"}</b></div>
        <div><span class="text-slate-400 font-bold">હાજરી:</span> <b>${att.working ? `${att.present} / ${att.working}` : "–"}</b></div>
        <div class="col-span-2"><span class="text-slate-400 font-bold">પરિણામ:</span> <b class="${r.status === "FAIL" ? "text-rose-600" : "text-emerald-700"}">${r.status}</b> | કુલ: <b>${r.total ?? "–"}/${r.max ?? "–"}</b> | ગ્રેડ: <b>${r.grade || "–"}</b> | રેન્ક: <b>${r.rank || "–"}</b></div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-xs text-center border-collapse">
          <thead class="bg-indigo-900 text-white">
            ${isAnnual ? `
              <tr>
                <th class="py-2 px-2 text-left border">વિષય</th>
                <th class="py-2 px-1.5 border">પ્રથમ /50</th>
                <th class="py-2 px-1.5 border">બીજી /50</th>
                <th class="py-2 px-1.5 border">વાર્ષિક /80</th>
                <th class="py-2 px-1.5 border">આંતરિક /20</th>
                <th class="py-2 px-1.5 border">ગુણ /100</th>
                <th class="py-2 px-1.5 border">સિદ્ધિ</th>
                <th class="py-2 px-1.5 border">કૃપા</th>
                <th class="py-2 px-1.5 border">ગ્રેડ</th>
              </tr>`
            : isBoard ? `
              <tr>
                <th class="py-2 px-2 text-left border">વિષય</th>
                <th class="py-2 px-1.5 border">Board /80</th>
                <th class="py-2 px-1.5 border">અંતિમ Int.</th>
                <th class="py-2 px-1.5 border">કુલ /100</th>
                <th class="py-2 px-1.5 border">ગ્રેડ</th>
                <th class="py-2 px-1.5 border no-print">બોર્ડ કૃપા</th>
              </tr>`
            : `
              <tr>
                <th class="py-2 px-2 text-left border">વિષય</th>
                <th class="py-2 px-2 border">મેળવેલ ગુણ</th>
                <th class="py-2 px-2 border">કુલ ગુણ</th>
                <th class="py-2 px-2 border">ગ્રેડ</th>
              </tr>`}
          </thead>
          <tbody>
            ${r.subjects.map(s => {
              if (isAnnual) {
                const v = s.values || [];
                const [f, sc, an, it] = s.kind === "core" ? v : ["–", "–", v[0] || "–", v[1] || "–"];
                return `
                  <tr>
                    <td class="py-1.5 px-2 text-left font-bold border">${s.name}</td>
                    <td class="py-1.5 px-1.5 border">${f || "–"}</td>
                    <td class="py-1.5 px-1.5 border">${sc || "–"}</td>
                    <td class="py-1.5 px-1.5 border">${an || "–"}</td>
                    <td class="py-1.5 px-1.5 border">${it || "–"}</td>
                    <td class="py-1.5 px-1.5 font-extrabold border ${s.fail ? "text-rose-600 bg-rose-50" : ""}">${s.mark ?? "–"}</td>
                    <td class="py-1.5 px-1.5 font-bold text-amber-700 border">${s.ach || "–"}</td>
                    <td class="py-1.5 px-1.5 font-bold text-indigo-700 border">${s.grace || "–"}</td>
                    <td class="py-1.5 px-1.5 font-extrabold border">${s.grade || "–"}</td>
                  </tr>`;
              }
              if (isBoard) {
                if (s.kind === "opt") {
                  return `<tr><td class="py-1.5 px-2 text-left font-bold border">${s.name}</td><td colspan="4" class="py-1.5 border">Theory: <b>${s.th || "–"}</b> | Practical: <b>${s.pr || "–"}</b></td><td class="border no-print">–</td></tr>`;
                }
                return `
                  <tr>
                    <td class="py-1.5 px-2 text-left font-bold border">${s.name}</td>
                    <td class="py-1.5 px-1.5 border">${s.board || "–"}</td>
                    <td class="py-1.5 px-1.5 border">${s.finalInt || "–"}</td>
                    <td class="py-1.5 px-1.5 font-extrabold border ${s.fail ? "text-rose-600" : ""}">${s.mark ?? "–"}</td>
                    <td class="py-1.5 px-1.5 font-extrabold border">${s.grade || "–"}</td>
                    <td class="py-1.5 px-1.5 border no-print">
                      <select onchange="toggleBoardGrace('${student.id}','${s.id}',this.value)" class="rounded border border-slate-300 px-1.5 py-0.5 text-xs font-bold">
                        <option value="N" ${!s.grace ? "selected" : ""}>N</option>
                        <option value="Y" ${s.grace ? "selected" : ""}>Y</option>
                      </select>
                    </td>
                  </tr>`;
              }
              return `
                <tr>
                  <td class="py-1.5 px-2 text-left font-bold border">${s.name}</td>
                  <td class="py-1.5 px-2 font-extrabold border ${s.fail ? "text-rose-600" : ""}">${s.mark ?? "–"}</td>
                  <td class="py-1.5 px-2 border">${s.max}</td>
                  <td class="py-1.5 px-2 font-extrabold border">${s.grade || "–"}</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>

      ${isAnnual ? `
        <p class="text-[11px] font-bold text-slate-600">
          ખૂટતા ગુણ: ${r.missing} • પાત્ર સિદ્ધિ: ${r.allowed} • પાત્ર કૃપા: ${r.allowedGrace} • પ્રમોશન: <b>${r.promotion || "–"}</b>
        </p>` : ""}

      <div class="pt-6 grid grid-cols-3 text-center text-[11px] font-bold text-slate-700">
        <div>વર્ગશિક્ષકની સહી</div>
        <div>વાલીની સહી</div>
        <div>આચાર્યની સહી</div>
      </div>
      <div class="pt-2 border-t border-dashed border-slate-300 text-center text-[10px] font-extrabold text-indigo-800">
        By: Manish Sir | PDF created with Kavyam Educational World
      </div>
    </div>

    ${isAnnual ? renderStd9CorrectionPanel(student, r) : ""}
  `;
}

function renderStd9CorrectionPanel(student, r) {
  const ov = ensureResultStore().overrides[student.id] || {};
  return `
    <details class="bg-amber-50/70 rounded-2xl p-3.5 border border-amber-200 text-xs no-print">
      <summary class="font-extrabold text-amber-950 cursor-pointer">✏️ ધો. ૯ ગુણ સુધારણા (અંતિમ પરિણામ માટે)</summary>
      <p class="text-[11px] text-amber-800 mt-1 mb-2">માત્ર જે ગુણ બદલવા હોય તે જ લખો; ખાલી રાખશો તો મૂળ ગુણ ગણાશે.</p>
      <div class="overflow-x-auto">
        <table class="w-full text-[11px] text-center bg-white rounded-xl overflow-hidden border">
          <thead class="bg-amber-100 font-bold">
            <tr><th class="py-1.5 px-2 text-left">વિષય</th><th>પ્રથમ /50</th><th>બીજી /50</th><th>વાર્ષિક /80</th><th>આંતરિક /20</th></tr>
          </thead>
          <tbody>
            ${r.subjects.map(s => `
              <tr class="border-t">
                <td class="py-1 px-2 text-left font-bold">${s.name}</td>
                ${["First", "Second", "Annual", "Internal"].map(ex => {
                  if (s.kind !== "core" && (ex === "First" || ex === "Second")) return `<td>–</td>`;
                  const k = `${ex} / ${s.id}`;
                  const orig = getStudentMarkVal(student.id, k);
                  const cur = Object.prototype.hasOwnProperty.call(ov, k) ? ov[k] : "";
                  return `<td class="p-1"><input data-k="${k}" value="${cur}" placeholder="${orig || "–"}" maxlength="2" class="res-ov-inp w-12 text-center rounded border border-amber-300 py-0.5 font-bold"></td>`;
                }).join("")}
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap gap-2 mt-3">
        <button onclick="saveStd9Corrections('${student.id}')" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-extrabold">💾 સુધારો Drive માં સેવ કરો</button>
        <button onclick="resetStd9Corrections('${student.id}')" class="px-4 py-2 rounded-xl bg-rose-100 text-rose-700 font-extrabold">↺ મૂળ ગુણ પાછા લાવો</button>
      </div>
    </details>
  `;
}

async function saveStd9Corrections(studentId) {
  const map = {};
  document.querySelectorAll(".res-ov-inp").forEach(inp => {
    const v = inp.value.trim().toUpperCase();
    if (v !== "") map[inp.dataset.k] = v;
  });
  ensureResultStore().overrides[studentId] = map;
  renderResultModuleUI();
  await syncWithDrive(true);
}

async function resetStd9Corrections(studentId) {
  if (!confirm("બધા સુધારા કાઢીને મૂળ ગુણ પાછા લાવવા છે?")) return;
  delete ensureResultStore().overrides[studentId];
  renderResultModuleUI();
  await syncWithDrive(true);
}

async function toggleBoardGrace(studentId, subId, val) {
  const store = ensureResultStore();
  let list = store.boardGrace[studentId] || [];
  if (val === "Y" && !list.includes(subId)) list.push(subId);
  if (val !== "Y") list = list.filter(x => x !== subId);
  store.boardGrace[studentId] = list;
  renderResultModuleUI();
  await syncWithDrive(true);
}

function printResultRegister() {
  const area = document.getElementById("resultPrintArea");
  if (!area) return;
  const win = window.open("", "_blank");
  win.document.write(`<!DOCTYPE html><html lang="gu"><head><meta charset="UTF-8"><title>પરિણામ પત્રક</title>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700;800&display=swap" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"><\/script>
    <style>body{font-family:'Noto Sans Gujarati',sans-serif;padding:12px}.no-print{display:none!important}@media print{@page{size:A4;margin:10mm}}</style>
    </head><body>${area.outerHTML}<script>setTimeout(()=>{window.print()},600)<\/script></body></html>`);
  win.document.close();
}
