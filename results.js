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
// =========================================================
// UPGRADED INTERNAL MARKSHEET (MASTER LANDSCAPE + SUBJECT PORTRAIT)
// =========================================================
let intViewMode = "master"; // "master" | "subject"
let intSelectedSubKey = "Guj";
let intAutoHwAct = true; // Default 5 + 5 for H.W. & Activity when exam marks exist

const INT_MASTER_COLS = [
  { key: "Guj", label: "Guj", full: "Gujarati", aliases: ["guj", "gujarati", "ગુજરાતી"] },
  { key: "Eng", label: "Eng", full: "English", aliases: ["eng", "english", "અંગ્રેજી"] },
  { key: "Hin", label: "Hin", full: "Hindi", aliases: ["hin", "hindi", "હિન્દી"] },
  { key: "SK", label: "SK", full: "Sanskrit", aliases: ["sk", "sanskrit", "સંસ્કૃત"] },
  { key: "SS", label: "SS", full: "Social Science", aliases: ["ss", "social", "social science", "soc. science", "સામાજિક વિજ્ઞાન", "સા.વિ."] },
  { key: "Sci", label: "Sci", full: "Science", aliases: ["sci", "science", "વિજ્ઞાન"] },
  { key: "Maths", label: "Maths", full: "Maths", aliases: ["math", "maths", "mathematics", "ગણિત"] },
  { key: "PT", label: "PT", full: "P.T.", aliases: ["pt", "p.t.", "p.t", "શારીરિક શિક્ષણ"], opt: true },
  { key: "Draw", label: "Draw", full: "Drawing", aliases: ["draw", "drawing", "ચિત્ર"], opt: true },
  { key: "Comp", label: "Comp", full: "Computer", aliases: ["comp", "computer", "કોમ્પ્યુટર"], opt: true },
  { key: "Music", label: "Music", full: "Music", aliases: ["music", "સંગીત"], opt: true }
];

const INT_OPT_THPR = [
  { key: "PT", th: "PT Th", pr: "PT Pr" },
  { key: "Draw", th: "Dr Th", pr: "Dr Pr" },
  { key: "Comp", th: "Com Th", pr: "Com Pr" },
  { key: "Music", th: "Music Th", pr: "Music Pr" }
];

function matchSubDef(sub, def) {
  const sId = String(sub.id || "").toLowerCase().trim();
  const sName = String(sub.name || "").toLowerCase().trim();
  return def.aliases.some(a => sId === a || sName === a || sId.includes(a) || sName.includes(a));
}

function getStudentSubByKey(student, allSubs, key) {
  const def = INT_MASTER_COLS.find(c => c.key === key);
  if (!def) return null;
  return allSubs.find(sub => sub.match(student) && matchSubDef(sub, def)) || null;
}

function getSubjectExaminerName(def) {
  const map = appData?.classSettings?.subjectTeachers || {};
  for (const [k, v] of Object.entries(map)) {
    const low = k.toLowerCase().trim();
    if (v && (low === def.full.toLowerCase() || def.aliases.some(a => low === a || low.includes(a)))) {
      return v;
    }
  }
  return "";
}

function formatInternalStudentName(s) {
  const sur = (s.surname || "").trim().toUpperCase();
  const fn = (s.firstName || "").trim().toUpperCase();
  const fInit = (s.fatherName || "").trim() ? (s.fatherName.trim()[0].toUpperCase() + ".") : "";
  if (sur || fn) return `${sur} ${fn} ${fInit}`.trim();
  return String(s.name || "").toUpperCase();
}

function calcSubjectInternalRow(student, sub) {
  if (!sub) return null;
  const std = String(appData?.teacher?.std || "10");
  const maxF = typeof sub.maxFor === "function" ? sub.maxFor("First") : (std === "9" ? 50 : 80);
  const maxS = typeof sub.maxFor === "function" ? sub.maxFor("Second") : (std === "9" ? 50 : 80);

  const rawF = getStudentMarkVal(student.id, `First / ${sub.id}`);
  const rawS = getStudentMarkVal(student.id, `Second / ${sub.id}`);
  const i1 = getStudentMarkVal(student.id, `Internal 1 / ${sub.id}`);
  const i2 = getStudentMarkVal(student.id, `Internal 2 / ${sub.id}`);
  const i3 = getStudentMarkVal(student.id, `Internal 3 / ${sub.id}`);
  const i4 = getStudentMarkVal(student.id, `Internal 4 / ${sub.id}`);
  const savedTot = getStudentMarkVal(student.id, `Internal / ${sub.id}`);

  let f5 = null;
  if (i1 !== "" && i1 != null) f5 = i1 === "AB" ? 0 : Number(i1);
  else if (rawF !== "" && rawF != null) f5 = rawF === "AB" ? 0 : (Number(rawF) * 5) / (maxF || 80);

  let s5 = null;
  if (i2 !== "" && i2 != null) s5 = i2 === "AB" ? 0 : Number(i2);
  else if (rawS !== "" && rawS != null) s5 = rawS === "AB" ? 0 : (Number(rawS) * 5) / (maxS || 80);

  const hasAnyExam = f5 !== null || s5 !== null;
  let hw = (i3 !== "" && i3 != null) ? (i3 === "AB" ? 0 : Number(i3)) : (hasAnyExam && intAutoHwAct ? 5 : null);
  let act = (i4 !== "" && i4 != null) ? (i4 === "AB" ? 0 : Number(i4)) : (hasAnyExam && intAutoHwAct ? 5 : null);

  let total = "";
  if (savedTot !== "" && savedTot != null) {
    total = savedTot;
  } else if (hasAnyExam || hw !== null || act !== null) {
    total = Math.round((f5 || 0) + (s5 || 0) + (hw || 0) + (act || 0));
  }

  return {
    f5: f5 !== null && !isNaN(f5) ? f5.toFixed(2) : "",
    s5: s5 !== null && !isNaN(s5) ? s5.toFixed(2) : "",
    hw: hw !== null && !isNaN(hw) ? hw : "",
    act: act !== null && !isNaN(act) ? act : "",
    total
  };
}

function buildMasterInternalHTML(students, allSubs) {
  const t = appData.teacher || {};
  return `
    <div id="internalPrintArea" class="bg-white rounded-2xl border border-slate-300 p-3 overflow-x-auto">
      <div class="text-center mb-2">
        <h2 class="text-base font-extrabold uppercase tracking-wide text-slate-900">${t.school || "BAI AVABAI HIGH SCHOOL, VALSAD"}</h2>
        <p class="text-xs font-extrabold uppercase text-indigo-950">INTERNAL MARKSHEET</p>
        <div class="flex justify-between items-center text-xs font-extrabold text-slate-700 mt-1 px-1">
          <span>YEAR: ${t.year || "2026-27"}</span>
          <span>STD &amp; DIV: ${t.std || "10"}-${t.div || ""}</span>
        </div>
      </div>

      <table class="w-full text-[11px] text-center border-collapse border border-slate-800 whitespace-nowrap">
        <thead>
          <tr class="bg-slate-100 font-extrabold text-slate-900">
            <th class="border border-slate-800 px-1 py-1.5">Roll No</th>
            <th class="border border-slate-800 px-1 py-1.5">G.R. No</th>
            <th class="border border-slate-800 px-2 py-1.5 text-left">Name</th>
            ${INT_MASTER_COLS.map(c => `<th class="border border-slate-800 px-1 py-1.5">${c.label}</th>`).join("")}
            ${INT_OPT_THPR.map(o => `<th class="border border-slate-800 px-1 py-1.5">${o.th}</th><th class="border border-slate-800 px-1 py-1.5">${o.pr}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${students.map(s => `
            <tr>
              <td class="border border-slate-700 px-1 py-1 font-bold">${s.roll}</td>
              <td class="border border-slate-700 px-1 py-1">${s.grNo || ""}</td>
              <td class="border border-slate-700 px-1.5 py-1 text-left font-semibold">${formatInternalStudentName(s)}</td>
              ${INT_MASTER_COLS.map(c => {
                const sub = getStudentSubByKey(s, allSubs, c.key);
                const row = calcSubjectInternalRow(s, sub);
                return `<td class="border border-slate-700 px-1 py-1 font-bold">${row ? row.total : ""}</td>`;
              }).join("")}
              ${INT_OPT_THPR.map(o => {
                const sub = getStudentSubByKey(s, allSubs, o.key);
                const th = sub ? (getStudentMarkVal(s.id, `Board Theory / ${sub.id}`) || "") : "";
                const pr = sub ? (getStudentMarkVal(s.id, `Board Practical / ${sub.id}`) || "") : "";
                return `<td class="border border-slate-700 px-1 py-1">${th}</td><td class="border border-slate-700 px-1 py-1">${pr}</td>`;
              }).join("")}
            </tr>`).join("")}
          <tr class="font-extrabold">
            <td colspan="3" class="border border-slate-800 px-2 py-3 text-right">Signature</td>
            ${INT_MASTER_COLS.map(() => `<td class="border border-slate-800"></td>`).join("")}
            ${INT_OPT_THPR.map(() => `<td class="border border-slate-800"></td><td class="border border-slate-800"></td>`).join("")}
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function buildSubjectInternalSheetHTML(students, allSubs, subKey) {
  const t = appData.teacher || {};
  const def = INT_MASTER_COLS.find(c => c.key === subKey) || INT_MASTER_COLS[0];
  const examiner = getSubjectExaminerName(def);

  return `
    <div class="sub-int-page bg-white rounded-2xl border border-slate-300 p-4 max-w-2xl mx-auto">
      <div class="text-center border-b-2 border-slate-800 pb-2 mb-2">
        <h2 class="text-base font-extrabold uppercase text-slate-900">${t.school || "BAI AVABAI HIGH SCHOOL, VALSAD"}</h2>
        <p class="text-xs font-extrabold uppercase text-indigo-950">INTERNAL MARKSHEET</p>
        <div class="grid grid-cols-2 text-xs font-extrabold text-slate-800 mt-1.5 text-left gap-y-0.5">
          <div>STD &amp; DIV: <span class="font-bold">${t.std || "10"}-${t.div || ""}</span></div>
          <div class="text-right">YEAR: <span class="font-bold">${t.year || "2026-27"}</span></div>
          <div>Subject: <span class="text-indigo-900">${def.full}</span></div>
          <div class="text-right">Total Marks: <span>20</span></div>
        </div>
      </div>

      <table class="w-full text-xs text-center border-collapse border border-slate-800">
        <thead>
          <tr class="bg-slate-100 font-extrabold text-slate-900">
            <th class="border border-slate-800 py-1.5 px-2">Roll No</th>
            <th class="border border-slate-800 py-1.5 px-2">FIRST (5)</th>
            <th class="border border-slate-800 py-1.5 px-2">SECOND (5)</th>
            <th class="border border-slate-800 py-1.5 px-2">H.W. (5)</th>
            <th class="border border-slate-800 py-1.5 px-2">ACT. (5)</th>
            <th class="border border-slate-800 py-1.5 px-2 bg-indigo-50">TOTAL (20)</th>
          </tr>
        </thead>
        <tbody>
          ${students.map(s => {
            const sub = getStudentSubByKey(s, allSubs, def.key);
            const row = calcSubjectInternalRow(s, sub);
            return `
              <tr>
                <td class="border border-slate-700 py-1 px-2 font-bold">${s.roll}</td>
                <td class="border border-slate-700 py-1 px-2">${row ? row.f5 : ""}</td>
                <td class="border border-slate-700 py-1 px-2">${row ? row.s5 : ""}</td>
                <td class="border border-slate-700 py-1 px-2">${row ? row.hw : ""}</td>
                <td class="border border-slate-700 py-1 px-2">${row ? row.act : ""}</td>
                <td class="border border-slate-700 py-1 px-2 font-extrabold bg-indigo-50/40">${row ? row.total : ""}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>

      <div class="mt-4 pt-2 flex justify-between items-center text-xs font-extrabold text-slate-800">
        <span>Examiner's Name: <span class="underline decoration-dotted">${examiner || "______________________"}</span></span>
        <span>Signature: __________________</span>
      </div>
    </div>
  `;
}

function printInternalHTML(htmlContent, orientation = "landscape", title = "Internal Marksheet") {
  const win = window.open("", "_blank");
  win.document.write(`<!DOCTYPE html><html lang="gu"><head><meta charset="UTF-8"><title>${title}</title>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700;800&display=swap" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"><\/script>
    <style>
      body { font-family: 'Noto Sans Gujarati', sans-serif; padding: 6px; color: #0f172a; }
      table { page-break-inside: auto; }
      tr { page-break-inside: avoid; page-break-after: auto; }
      thead { display: table-header-group; }
      .sub-int-page { page-break-after: always; border: none !important; padding: 4px !important; max-width: 100% !important; }
      .sub-int-page:last-child { page-break-after: auto; }
      @media print { @page { size: A4 ${orientation}; margin: 7mm; } }
    </style>
  </head><body>${htmlContent}<script>setTimeout(()=>{window.print()},650)<\/script></body></html>`);
  win.document.close();
}

function printCurrentInternalView() {
  const students = getActiveStudents();
  const allSubs = getClassSubjects();
  if (intViewMode === "master") {
    printInternalHTML(buildMasterInternalHTML(students, allSubs), "landscape", "Master Internal Marksheet");
  } else {
    printInternalHTML(buildSubjectInternalSheetHTML(students, allSubs, intSelectedSubKey), "portrait", `Internal Marksheet - ${intSelectedSubKey}`);
  }
}

function printAllSubjectsInternal() {
  const students = getActiveStudents();
  const allSubs = getClassSubjects();
  const activeDefs = INT_MASTER_COLS.filter(c => students.some(s => getStudentSubByKey(s, allSubs, c.key)));
  const html = activeDefs.map(c => buildSubjectInternalSheetHTML(students, allSubs, c.key)).join("");
  printInternalHTML(html, "portrait", "All Subjects Internal Marksheets");
}

// Override default Internal Result view & print button for Internal tab
window.renderInternalResultView = function (students, allSubs) {
  const ws = document.getElementById("resWorkspace");
  if (!ws) return;

  const activeDefs = INT_MASTER_COLS.filter(c => students.some(s => getStudentSubByKey(s, allSubs, c.key)));
  if (!activeDefs.some(c => c.key === intSelectedSubKey) && activeDefs.length) {
    intSelectedSubKey = activeDefs[0].key;
  }

  ws.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3 no-print">
      <div class="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1 max-w-lg">
        <button type="button" onclick="intViewMode='master';renderResultModuleUI()"
          class="py-2 px-2 rounded-lg text-xs font-extrabold ${intViewMode === "master" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600"}">
          📊 આખા વર્ગની (Landscape)
        </button>
        <button type="button" onclick="intViewMode='subject';renderResultModuleUI()"
          class="py-2 px-2 rounded-lg text-xs font-extrabold ${intViewMode === "subject" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600"}">
          📄 વિષય મુજબ (Portrait)
        </button>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2">
        ${intViewMode === "subject" ? `
          <select onchange="intSelectedSubKey=this.value;renderResultModuleUI()"
            class="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[40px]">
            ${activeDefs.map(c => `<option value="${c.key}" ${c.key === intSelectedSubKey ? "selected" : ""}>${c.full}</option>`).join("")}
          </select>` : `<span></span>`}

        <label class="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
          <input type="checkbox" ${intAutoHwAct ? "checked" : ""} onchange="intAutoHwAct=this.checked;renderResultModuleUI()" class="w-4 h-4 accent-indigo-600">
          <span>H.W. (5) + ACT. (5) ઓટો ભરો</span>
        </label>

        <div class="flex flex-wrap gap-2">
          <button type="button" onclick="printCurrentInternalView()"
            class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold min-h-[40px]">
            🖨️ ${intViewMode === "master" ? "Master PDF / Print" : "આ વિષયની PDF / Print"}
          </button>
          ${intViewMode === "subject" ? `
            <button type="button" onclick="printAllSubjectsInternal()"
              class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold min-h-[40px]">
              🖨️ બધા વિષયોની PDF
            </button>` : ""}
        </div>
      </div>
    </div>

    ${intViewMode === "master"
      ? buildMasterInternalHTML(students, allSubs)
      : buildSubjectInternalSheetHTML(students, allSubs, intSelectedSubKey)}
  `;
};

(function hookInternalPrintBtn() {
  const origPrint = window.printResultRegister;
  window.printResultRegister = function () {
    if (typeof resExam !== "undefined" && resExam === "Internal") {
      printCurrentInternalView();
      return;
    }
    if (typeof origPrint === "function") origPrint();
  };
})();
// =========================================================
// FINAL FIX: INTERNAL MARKSHEET (MASTER LANDSCAPE + SUBJECT PORTRAIT)
// & RESULT SHEET LANDSCAPE PRINT WITH ALL SUBJECT MARKS
// =========================================================
(function kavyamFinalResultAndInternalFix() {
  if (typeof window.intViewMode === "undefined") window.intViewMode = "master";
  if (typeof window.intSelectedSubKey === "undefined") window.intSelectedSubKey = "Guj";
  if (typeof window.intAutoHwAct === "undefined") window.intAutoHwAct = true;

  function safeStudents() {
    return typeof getActiveStudents === "function" ? getActiveStudents() : (appData?.students || []);
  }

  function safeSubs() {
    return typeof getClassSubjects === "function" ? getClassSubjects() : [];
  }

  function getInternalWorkspaceEl() {
    return (
      document.getElementById("resWorkspace") ||
      document.getElementById("internalWorkspace") ||
      document.getElementById("view-result") ||
      document.getElementById("view-marksheet")
    );
  }

  function renderInternalBothModes() {
    const ws = getInternalWorkspaceEl();
    if (!ws) return;

    const students = safeStudents();
    const allSubs = safeSubs();
    const cols = typeof INT_MASTER_COLS !== "undefined" ? INT_MASTER_COLS : [];

    const activeDefs = cols.filter(c =>
      students.some(s => typeof getStudentSubByKey === "function" && getStudentSubByKey(s, allSubs, c.key))
    );
    const dropdownDefs = activeDefs.length ? activeDefs : cols;

    if (dropdownDefs.length && !dropdownDefs.some(c => c.key === window.intSelectedSubKey)) {
      window.intSelectedSubKey = dropdownDefs[0].key;
    }

    const masterHtml =
      typeof buildMasterInternalHTML === "function"
        ? buildMasterInternalHTML(students, allSubs)
        : `<div class="bg-white rounded-2xl p-4 border text-sm font-bold text-rose-700">buildMasterInternalHTML મળ્યું નથી.</div>`;

    const subjectHtml =
      typeof buildSubjectInternalSheetHTML === "function"
        ? buildSubjectInternalSheetHTML(students, allSubs, window.intSelectedSubKey)
        : `<div class="bg-white rounded-2xl p-4 border text-sm font-bold text-rose-700">buildSubjectInternalSheetHTML મળ્યું નથી.</div>`;

    ws.innerHTML = `
      <div class="no-print bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3 mb-3">
        <div class="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1 max-w-lg">
          <button type="button" onclick="window.intViewMode='master';window.renderInternalBothModes()"
            class="py-2 px-2 rounded-lg text-xs font-extrabold ${window.intViewMode === "master" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600"}">
            📊 આખા વર્ગની (A4 Landscape)
          </button>
          <button type="button" onclick="window.intViewMode='subject';window.renderInternalBothModes()"
            class="py-2 px-2 rounded-lg text-xs font-extrabold ${window.intViewMode === "subject" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600"}">
            📄 વિષય મુજબ (A4 Portrait)
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          ${window.intViewMode === "subject" ? `
            <select onchange="window.intSelectedSubKey=this.value;window.renderInternalBothModes()"
              class="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[40px]">
              ${dropdownDefs.map(c => `<option value="${c.key}" ${c.key === window.intSelectedSubKey ? "selected" : ""}>${c.full || c.label}</option>`).join("")}
            </select>` : `<span></span>`}

          <label class="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" ${window.intAutoHwAct ? "checked" : ""}
              onchange="window.intAutoHwAct=this.checked;window.renderInternalBothModes()"
              class="w-4 h-4 accent-indigo-600">
            <span>H.W. (5) + ACT. (5) ઓટો ભરો</span>
          </label>

          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="window.kavyamPrintInternalNow()"
              class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold min-h-[40px]">
              🖨️ ${window.intViewMode === "master" ? "Master PDF / Print" : "આ વિષયની PDF / Print"}
            </button>
            ${window.intViewMode === "subject" ? `
              <button type="button" onclick="if(typeof printAllSubjectsInternal==='function')printAllSubjectsInternal()"
                class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold min-h-[40px]">
                🖨️ બધા વિષયોની PDF
              </button>` : ""}
          </div>
        </div>
      </div>

      ${window.intViewMode === "master" ? masterHtml : subjectHtml}
    `;
  }

  window.renderInternalBothModes = renderInternalBothModes;
  window.renderInternalResultView = function () {
    renderInternalBothModes();
  };

  window.kavyamPrintInternalNow = function () {
    const students = safeStudents();
    const allSubs = safeSubs();
    if (window.intViewMode === "subject") {
      if (typeof printInternalHTML === "function" && typeof buildSubjectInternalSheetHTML === "function") {
        printInternalHTML(
          buildSubjectInternalSheetHTML(students, allSubs, window.intSelectedSubKey),
          "portrait",
          `Internal Marksheet - ${window.intSelectedSubKey}`
        );
        return;
      }
    } else {
      if (typeof printInternalHTML === "function" && typeof buildMasterInternalHTML === "function") {
        printInternalHTML(buildMasterInternalHTML(students, allSubs), "landscape", "Master Internal Marksheet");
        return;
      }
    }
    if (typeof printCurrentInternalView === "function") printCurrentInternalView();
  };

  // Hook Result UI render
  const origRenderResultUI = window.renderResultModuleUI;
  if (typeof origRenderResultUI === "function") {
    window.renderResultModuleUI = function (...args) {
      const ret = origRenderResultUI.apply(this, args);
      if (typeof resExam !== "undefined" && resExam === "Internal") {
        renderInternalBothModes();
      }
      return ret;
    };
  }

  window.printResultRegister = function () {
    if (typeof resExam !== "undefined" && resExam === "Internal") {
      return window.kavyamPrintInternalNow();
    }
    const area = document.getElementById("resWorkspace") || document.getElementById("view-result");
    if (!area) return;

    const win = window.open("", "_blank");
    win.document.write(`<!DOCTYPE html><html lang="gu"><head><meta charset="UTF-8"><title>Result Sheet</title>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700;800&display=swap" rel="stylesheet">
      <script src="https://cdn.tailwindcss.com"><\/script>
      <style>
        body { font-family: 'Noto Sans Gujarati', sans-serif; padding: 6px; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; font-size: 10px; }
        th, td { border: 1px solid #334155; padding: 3px 4px; text-align: center; white-space: nowrap; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; }
        .no-print { display: none !important; }
        @media print { @page { size: A4 landscape; margin: 6mm; } }
      </style>
    </head><body>${area.innerHTML}<script>setTimeout(()=>window.print(),600)<\/script></body></html>`);
    win.document.close();
  };
})();
// =========================================================
// REPEAT TITLE + HEADER ON EVERY LANDSCAPE PRINT PAGE
// =========================================================
(function kavyamRepeatLandscapePrintHeader() {
  const origPrintInternal = window.printInternalHTML;
  if (typeof origPrintInternal === "function") {
    window.printInternalHTML = function (htmlContent, orientation = "landscape", title = "Internal Marksheet") {
      if (orientation !== "landscape") {
        return origPrintInternal(htmlContent, orientation, title);
      }

      const temp = document.createElement("div");
      temp.innerHTML = htmlContent;

      const titleBlock = temp.querySelector(".text-center");
      const table = temp.querySelector("table");
      if (titleBlock && table) {
        let thead = table.querySelector("thead");
        if (!thead) {
          thead = document.createElement("thead");
          table.prepend(thead);
        }
        const repeatRow = document.createElement("tr");
        repeatRow.className = "kavyam-print-title-row";
        const th = document.createElement("th");
        th.colSpan = 100;
        th.className = "border border-slate-800 bg-white px-2 py-1.5 text-center font-extrabold";
        th.innerHTML = titleBlock.innerHTML;
        repeatRow.appendChild(th);
        thead.prepend(repeatRow);
        titleBlock.remove();
      }

      const win = window.open("", "_blank");
      win.document.write(`<!DOCTYPE html><html lang="gu"><head><meta charset="UTF-8"><title>${title}</title>
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700;800&display=swap" rel="stylesheet">
        <script src="https://cdn.tailwindcss.com"><\/script>
        <style>
          body { font-family: 'Noto Sans Gujarati', sans-serif; padding: 6px; color: #0f172a; }
          table { width: 100%; border-collapse: collapse; page-break-inside: auto; }
          thead { display: table-header-group; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          .kavyam-print-title-row th { text-align: center; }
          @media print { @page { size: A4 landscape; margin: 7mm; } }
        </style>
      </head><body>${temp.innerHTML}<script>setTimeout(()=>window.print(),650)<\/script></body></html>`);
      win.document.close();
    };
  }
})();
// =========================================================
// INTERNAL ENTRY MOBILE FIT: SHOW ONLY ROLL NO (NO SCROLL)
// =========================================================
(function kavyamInternalEntryRollOnly() {
  function applyRollOnlyToInternalEntry() {
    const scope =
      document.getElementById("marksInternalWorkspace") ||
      document.getElementById("internalMarksEntryBox") ||
      document.getElementById("view-marksheet");
    if (!scope) return;

    scope.querySelectorAll("table").forEach(tbl => {
      const headers = [...tbl.querySelectorAll("thead th")];
      if (!headers.length) return;

      const hasInternalCols = headers.some(th =>
        /ભાગ\s*1|FIRST|કુલ\s*\/?\s*20|TOTAL/i.test(th.textContent || "")
      );
      if (!hasInternalCols) return;

      const firstTh = headers[0];
      if (firstTh && /રોલ|roll/i.test(firstTh.textContent || "")) {
        firstTh.textContent = "રોલ";
        firstTh.style.width = "54px";
        firstTh.style.minWidth = "54px";
        firstTh.style.textAlign = "center";
      }

      tbl.querySelectorAll("tbody tr").forEach(tr => {
        const firstTd = tr.children[0];
        if (!firstTd) return;
        if (!firstTd.dataset.origHtml) firstTd.dataset.origHtml = firstTd.innerHTML;

        const txt = (firstTd.textContent || "").trim();
        const m = txt.match(/^\d+/);
        if (m) {
          firstTd.textContent = m[0];
          firstTd.style.textAlign = "center";
          firstTd.style.fontWeight = "800";
          firstTd.style.whiteSpace = "nowrap";
        }
      });

      const wrap = tbl.parentElement;
      if (wrap) {
        wrap.style.overflowX = "hidden";
      }
      tbl.style.width = "100%";
      tbl.style.tableLayout = "fixed";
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
  setInterval(applyRollOnlyToInternalEntry, 700);
})();
