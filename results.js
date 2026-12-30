// results.js — Kavyam Educational World (Dedicated Result Tab + Consolidated Summary First Page + Students Sheet + Clean Print)

let resExam = "";
let revised9=false;
function revisedExam9(){
  return String(appData.teacher.std)==="9" && ["First","Second"].includes(resExam) && revised9;
}
let resSelectedStudentId = "";

function ensureResultStore() {
  if (!appData.results || typeof appData.results !== "object") appData.results = {};
  if (!appData.results.overrides || typeof appData.results.overrides !== "object") appData.results.overrides = {};
  if (!appData.results.boardGrace || typeof appData.results.boardGrace !== "object") appData.results.boardGrace = {};
  return appData.results;
}

(function attachCleanMarksheetLoader() {
  window.loadMarksheetView = function () {
    ensureMarksStore();
    ensureResultStore();
    const root = document.getElementById("view-marksheet");
    if (!root) return;

    root.innerHTML = `<div id="marksModuleBody" class="space-y-4"></div>`;

    if (mkMainMode === "class") renderClassMarksUI();
    else renderSubjectBookUI();
  };
})();

function loadResultsView() {
  ensureMarksStore();
  ensureResultStore();
  window.renderResultModuleUI();
}

function getResultContainerEl() {
  const host = document.getElementById("resultTabHost");
  if (host) {
    host.className = "space-y-4";
    return host;
  }
  return document.getElementById("marksModuleBody");
}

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

function subjectSlot(s,sub) {
  const eng = s.firstLang==="English";
  return ({GUJARATI:eng?2:1,ENGLISH:eng?1:2,HINDI:3,SANSKRIT:3,MATHS:4,SCIENCE:5,SOCIAL_SCIENCE:6})[sub.id] || (sub.kind==="trade"?8:7);
}
function studentSubjectLabel(s,sub) {
  const eng = s.firstLang==="English";
  return ({GUJARATI:eng?"ગુજરાતી SL (13)":"ગુજરાતી (01)", ENGLISH:eng?"English (04)":"English SL (16)",
    SANSKRIT:"સંસ્કૃત (17)",MATHS:s.mathsType==="Standard"?"ગણિત Standard (12)":"ગણિત Basic (18)",
    SCIENCE:"વિજ્ઞાન (11)", SOCIAL_SCIENCE:"સામાજિક વિજ્ઞાન (10)", P_T:"PT (40)",COMPUTER:"Computer (24)",MUSIC:"Music (38)",DRAWING:"Drawing (37)"})[sub.id] || sub.name;
}
function computeStudentResult(student, allSubs, exam, previewOverrides) {
  const std = String(appData.teacher.std || "10");
  const nine = std === "9";
  const annual = nine && exam === "Annual";
  const board = !nine && exam === "Board";
  const isFinal = annual || board;

  const store = ensureResultStore();
  const overrides = previewOverrides ?? store.overrides[student.id] ?? {};
  const boardGraceList = store.boardGrace[student.id] || [];

  const blank = v => v == null || v === "";
  const num = v => (v === "AB" ? 0 : Number(v));
  const sum = arr => arr.reduce((a, b) => a + b, 0);

  const studentSubs = allSubs.filter(s => s.match(student));
  if (!nine) studentSubs.sort((a,b)=>subjectSlot(student,a)-subjectSlot(student,b));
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

  let incomplete = appData.teacher.stream==="Vocational" && (!nine || annual) && !studentSubs.some(x=>x.kind==="trade"), absCount = 0, entries = 0;

  for (const sub of studentSubs) {
    const getVal = ex => {
      const k = `${ex} / ${sub.id}`;
      if ((annual || (nine && previewOverrides && ["First","Second"].includes(exam))) && Object.prototype.hasOwnProperty.call(overrides, k)) return overrides[k];
      return getStudentMarkVal(student.id, k);
    };

    const o = { id: sub.id, name: nine ? sub.name : studentSubjectLabel(student,sub), kind: sub.kind };
    if (sub.kind==="trade" && (!nine || annual)) {
      const th = getStudentMarkVal(student.id,exam+" Theory / "+sub.id);
      const pr = getStudentMarkVal(student.id,exam+" Practical / "+sub.id);
      if (annual && (Object.hasOwn(overrides,"Annual / "+sub.id) || mainCorrection9(student.id,"Annual / "+sub.id))) o.name += " · સુધારેલ કુલ";
      else if (th!=="" || pr!=="") o.name += " · Th "+(th||"–")+"/"+(nine?40:50)+" + Pr "+(pr||"–")+"/"+(nine?40:30);
    }

    if (!isFinal) {
      if (nine && sub.kind !== "core") continue;
      let v = getVal(exam);
      if (blank(v) && !nine && sub.kind === "opt") {
        const th = getStudentMarkVal(student.id, `${exam} Theory / ${sub.id}`);
        const pr = getStudentMarkVal(student.id, `${exam} Practical / ${sub.id}`);
        if (th === "AB" || pr === "AB") v = "AB";
        else if (!blank(th) && !blank(pr)) v = String(Number(th) + Number(pr));
      }
      // Attendance is independent of whether the whole result is ready.
      if (exam === "First") {
        const recorded = x => !blank(x) && String(x).trim() !== "" && Number.isFinite(Number(x));
        o.attended = recorded(v) || (sub.kind !== "core" && ["Theory", "Practical"].some(part =>
          recorded(getStudentMarkVal(student.id, exam+" "+part+" / "+sub.id))));
      }
      if (blank(v)) incomplete = true;
      o.max = sub.maxFor(exam);
      o.mark = blank(v) ? null : (v === "AB" ? "AB" : Number(v));
      const passMin = sub.kind === "opt" ? 33 : (nine ? 17 : 26);
      o.fail = o.mark === "AB" || (o.mark !== null && o.mark < passMin);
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
        o.fail = !o.grace && ((sub.kind !== "trade" && num(o.board) < 26) || o.mark < 33);
        o.grade = o.board === "AB" ? "AB" : o.grace ? "D" : o.fail ? (o.mark > 20 ? "E1" : "E2") : resGrade(o.mark);
      }
    }
    result.subjects.push(o);
  }

  const ss = result.subjects;
  const core = ss.filter(s => s.kind !== "opt");
  if (!ss.length) return result;
  if (exam === "First") result.appeared = ss.some(s => s.attended);
  if (nine && exam === "Second" && absCount > 0) return { ...result, status: "Absent" };
  if (incomplete) return result;
  if (entries && absCount === entries && !result.appeared) return { ...result, total: isFinal ? null : 0, status: "Absent" };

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
    result.average = pct;
    result.entitlement = a + g;
    passed = missing <= result.entitlement;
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

function firstExamDetails(rows) {
  const rolls = list => list.map(r => Number(r.student.roll)).join(", ") || "—";
  const present = rows.filter(r => r.appeared);
  const pending = present.filter(r => r.status === "PENDING");
  const partial = present.filter(r => r.subjects.some(s => s.mark === "AB"));
  const absent = rows.filter(r => r.status === "Absent");
  const unknown = rows.filter(r => !r.appeared && r.status === "PENDING");
  return `<details class="text-xs leading-6 bg-slate-50 rounded-xl p-3">
    <summary class="cursor-pointer font-bold">APPEAR IN EXAM · ${present.length} / ${rows.length} · રોલ નંબર તપાસો</summary>
    <p>ઓછામાં ઓછા એક વિષયમાં ગુણ નોંધાયા છે (૦ સહિત) · ${rolls(present)}</p>
    <p>હાજરમાં ગણ્યા છે, અમુક વિષયમાં AB · ${rolls(partial)}</p>
    <p>હાજરમાં ગણ્યા છે, પરિણામ બાકી · ${rolls(pending)}</p>
    <p>બધા વિષયમાં AB · ${rolls(absent)}</p>
    <p>હાજરી નક્કી કરવા ગુણ બાકી · ${rolls(unknown)}</p>
  </details>`;
}

function renderResultModuleUI() {
  const body = getResultContainerEl();
  if (!body) return;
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
  while (INT_MASTER_COLS.at(-1)?.trade) INT_MASTER_COLS.pop();
  for (const sub of allSubs.filter(x=>x.kind==="trade")) INT_MASTER_COLS.push({key:sub.id,label:sub.name,full:sub.name,aliases:[],trade:true});
  const computed = resExam === "Internal" ? [] : assignRanks(students.map(s => computeStudentResult(s, allSubs, resExam, revisedExam9() ? ensureResultStore().overrides[s.id] : undefined)));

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
            <button onclick="revised9=false;resExam='${ex}';resSelectedStudentId='';renderResultModuleUI()"
              class="py-2 px-2.5 rounded-xl text-xs font-extrabold transition min-h-[40px] ${resExam === ex ? "bg-indigo-600 text-white shadow-xs" : "bg-slate-800 text-slate-200"}">
              ${examLabels[ex]}
            </button>`).join("")}
        </div>
        ${nine ? '<button onclick="openCorrection9(resSelectedStudentId)" class="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold min-h-[40px]">✎ Correction Window</button>' : ''}
        <button onclick="printResultRegister()" class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold min-h-[40px]">
          🖨️ પરિણામ Print / PDF
        </button>
      </div>

      ${nine && ["First","Second"].includes(resExam) ? `
        <div class="flex flex-wrap gap-2 text-xs font-bold">
          ${["Original","Revised"].map((name,i)=>`<button type="button" data-version="${name}" aria-pressed="${revised9===!!i}" class="rounded-lg px-3 py-2 ${revised9===!!i?'bg-teal-700 text-white':'bg-slate-100 text-slate-800'}" onclick="revised9=${!!i};renderResultModuleUI()">${name} Marksheet</button>`).join("")}
        </div>` : ""}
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
      ${resExam === "First" ? firstExamDetails(computed) : ""}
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
  else renderClassResultTable(computed, allSubs);
}

function resShortSubLabel(sub) {
  const map = {
    GUJARATI: "Guj", ENGLISH: "Eng", MATHS: "Maths", SCIENCE: "Sci",
    SOCIAL_SCIENCE: "SS", HINDI: "Hin", SANSKRIT: "SK",
    P_T: "PT", COMPUTER: "Comp", DRAWING: "Draw", MUSIC: "Music"
  };
  return map[sub.id] || String(sub.name || "").slice(0, 8);
}

function buildConsolidatedSummaryFirstPageHTML(computed, subsList, examTitle) {
  const t = appData.teacher || {};
  const totalInClass = (appData.students || []).length;
  const appeared = computed.filter(r => resExam === "First" ? r.appeared : r.status !== "Absent" && r.status !== "PENDING").length;
  const absent = computed.filter(r => r.status === "Absent").length;
  const passed = computed.filter(r => ["PASS", "ACHIV", "GRACE"].includes(r.status)).length;
  const failed = computed.filter(r => r.status === "FAIL").length;
  const passPct = appeared ? ((passed * 100) / appeared).toFixed(2) + "%" : "–";

  const gradesOrder = ["A1", "A2", "B1", "B2", "C1", "C2", "D", "E1", "E2"];
  const gradeCounts = {};
  gradesOrder.forEach(g => { gradeCounts[g] = 0; });
  computed.forEach(r => { if (gradeCounts[r.grade] !== undefined) gradeCounts[r.grade]++; });

  let f1 = 0, f2 = 0, f3 = 0, fMore = 0, fTotal = 0;
  computed.forEach(r => {
    if (r.status === "Absent" || r.status === "PENDING") return;
    const fc = r.subjects.filter(s => s.kind !== "opt" && s.fail).length;
    if (fc === 1) f1++;
    else if (fc === 2) f2++;
    else if (fc === 3) f3++;
    else if (fc > 3) fMore++;
    if (fc > 0) fTotal++;
  });

  const subStats = subsList.map(sub => {
    const elective = resExam === "Board" && sub.kind === "opt";
    const gradeCounts = () => Object.fromEntries(gradesOrder.map(g => [g, 0]));
    const gMap = gradeCounts(), practical = elective ? gradeCounts() : null;
    let p = 0, f = 0, absentCount = 0, pendingCount = 0;
    for (const r of computed) {
      const subject = r.subjects.find(x => x.id === sub.id);
      if (!subject) continue;
      if (elective) {
        // Board electives have two grades and no numeric mark. Count the
        // student once, keeping the two grade distributions independent.
        const { th, pr } = subject;
        if (th === "AB" || pr === "AB") { absentCount++; continue; }
        if (!gradesOrder.includes(th) || !gradesOrder.includes(pr)) { pendingCount++; continue; }
        gMap[th]++;
        practical[pr]++;
      } else {
        if (subject.mark === "AB" || subject.mark == null) continue;
        if (gradesOrder.includes(subject.grade)) gMap[subject.grade]++;
      }
      if (subject.fail) f++; else p++;
    }
    const tot = p + f;
    const pct = tot ? ((p * 100) / tot).toFixed(2) + "%" : "";
    const note = [absentCount && `AB ${absentCount}`, pendingCount && `બાકી ${pendingCount}`].filter(Boolean).join(" · ");
    return { sub, p, f, tot, pct, gMap, practical, note };
  });

  const top5 = [...computed]
    .filter(r => typeof r.rank === "number" && r.rank > 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 5);

  const finalExam = ["Annual","Board"].includes(resExam);
  const maxOutOf = computed.find(r => r.max)?.max || (6 + (t.stream==="Vocational" && (String(t.std)==="10" || finalExam) ? 1:0)) * (finalExam?100:String(t.std)==="9"?50:80);

  return `
    <div class="res-summary-page ${resExam === "Board" ? "res-board-summary" : ""} bg-white rounded-2xl border-2 border-slate-800 p-3 space-y-2.5 text-[11px]">
      <div class="res-sum-header text-center border-b-2 border-slate-800 pb-1.5">
        <h2 class="text-sm md:text-base font-extrabold uppercase text-slate-950">${t.school || "BAI AVABAI HIGH SCHOOL, VALSAD"}</h2>
        <p class="text-xs font-extrabold text-indigo-950">${examTitle} • Class Teacher: ${t.name || ""} • STD &amp; Div: ${t.std || "10"}-${t.div || ""}</p>
      </div>

      <div class="res-sum-top grid grid-cols-1 lg:grid-cols-12 gap-2">
        <div class="res-sum-left lg:col-span-6 overflow-x-auto">
          <table class="w-full h-full text-center border-collapse border border-slate-800">
            <thead>
              <tr class="bg-slate-900 text-white">
                <th class="border border-slate-800 px-1.5 py-1 text-left">Subject</th>
                <th class="border border-slate-800 px-1 py-1">Pass</th>
                <th class="border border-slate-800 px-1 py-1">Fail</th>
                <th class="border border-slate-800 px-1 py-1">TOTAL</th>
                <th class="border border-slate-800 px-1 py-1">%age</th>
                <th class="border border-slate-800 px-2 py-1">SIGN</th>
              </tr>
            </thead>
            <tbody>
              ${subStats.map(st => `
                <tr>
                  <td class="border border-slate-700 px-1.5 py-0.5 text-left font-bold">${resShortSubLabel(st.sub)}${st.note ? ` <small>(${st.note})</small>` : ""}</td>
                  <td class="border border-slate-700 px-1 py-0.5">${st.p}</td>
                  <td class="border border-slate-700 px-1 py-0.5">${st.f}</td>
                  <td class="border border-slate-700 px-1 py-0.5 font-bold">${st.tot}</td>
                  <td class="border border-slate-700 px-1 py-0.5">${st.pct}</td>
                  <td class="border border-slate-700 px-2 py-0.5"></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>

        <div class="res-sum-right lg:col-span-6 res-summary-stats-grid grid grid-cols-3 gap-1.5">
          <table class="w-full h-full border-collapse border border-slate-800 font-bold">
            <tbody>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">NO OF STUDENTS</td><td class="border border-slate-700 px-1.5 py-1 text-center font-extrabold">${totalInClass}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">APPEAR IN EXAM</td><td class="border border-slate-700 px-1.5 py-1 text-center font-extrabold">${appeared}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">PASS</td><td class="border border-slate-700 px-1.5 py-1 text-center font-extrabold text-emerald-700">${passed}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">FAIL</td><td class="border border-slate-700 px-1.5 py-1 text-center font-extrabold text-rose-700">${failed}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">ABSENT</td><td class="border border-slate-700 px-1.5 py-1 text-center font-extrabold">${absent}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left bg-indigo-50">PERCENTAGE</td><td class="border border-slate-700 px-1.5 py-1 text-center font-extrabold bg-indigo-50">${passPct}</td></tr>
            </tbody>
          </table>

          <table class="w-full h-full border-collapse border border-slate-800 font-bold">
            <thead><tr class="bg-slate-100"><th class="border border-slate-700 px-1.5 py-1 text-left">GRADE</th><th class="border border-slate-700 px-1 py-1 text-center">Count</th></tr></thead>
            <tbody>
              ${gradesOrder.map(g => `<tr><td class="border border-slate-700 px-1.5 py-0.5 text-left">${g}</td><td class="border border-slate-700 px-1 py-0.5 text-center">${gradeCounts[g]}</td></tr>`).join("")}
              <tr class="bg-slate-100 font-extrabold"><td class="border border-slate-700 px-1.5 py-0.5 text-left">Total</td><td class="border border-slate-700 px-1 py-0.5 text-center">${appeared}</td></tr>
            </tbody>
          </table>

          <table class="w-full h-full border-collapse border border-slate-800 font-bold">
            <thead><tr class="bg-rose-50"><th class="border border-slate-700 px-1.5 py-1 text-left">Fail Subjects</th><th class="border border-slate-700 px-1 py-1 text-center">Students</th></tr></thead>
            <tbody>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">1 Subject</td><td class="border border-slate-700 px-1 py-1 text-center">${f1}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">2 Subject</td><td class="border border-slate-700 px-1 py-1 text-center">${f2}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">3 Subject</td><td class="border border-slate-700 px-1 py-1 text-center">${f3}</td></tr>
              <tr><td class="border border-slate-700 px-1.5 py-1 text-left">More than 3</td><td class="border border-slate-700 px-1 py-1 text-center">${fMore}</td></tr>
              <tr class="bg-rose-50 font-extrabold"><td class="border border-slate-700 px-1.5 py-1 text-left">Total Fail</td><td class="border border-slate-700 px-1 py-1 text-center">${fTotal}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="res-sum-bottom grid grid-cols-1 lg:grid-cols-12 gap-2">
        <div class="res-sum-top5 lg:col-span-5 overflow-x-auto">
          <table class="w-full text-center border-collapse border border-slate-800">
            <thead>
              <tr class="bg-indigo-900 text-white">
                <th class="border border-slate-800 px-1 py-1">Rank</th>
                <th class="border border-slate-800 px-1 py-1">Roll</th>
                <th class="border border-slate-800 px-1.5 py-1 text-left">Name</th>
                <th class="border border-slate-800 px-1 py-1">/${maxOutOf}</th>
                <th class="border border-slate-800 px-1 py-1">%</th>
                <th class="border border-slate-800 px-1 py-1">Gr</th>
              </tr>
            </thead>
            <tbody>
              ${top5.length ? top5.map(r => `
                <tr>
                  <td class="border border-slate-700 px-1 py-0.5 font-extrabold">${r.rank}</td>
                  <td class="border border-slate-700 px-1 py-0.5 font-bold">${r.student.roll}</td>
                  <td class="res-wrap-name border border-slate-700 px-1.5 py-0.5 text-left font-bold">${r.student.name}</td>
                  <td class="border border-slate-700 px-1 py-0.5">${r.total ?? ""}</td>
                  <td class="border border-slate-700 px-1 py-0.5">${r.pct != null ? r.pct.toFixed(2) : ""}</td>
                  <td class="border border-slate-700 px-1 py-0.5 font-bold">${r.grade || ""}</td>
                </tr>`).join("") : `<tr><td colspan="6" class="border border-slate-700 py-2 text-slate-400">–</td></tr>`}
            </tbody>
          </table>
        </div>

        <div class="res-sum-gradesub lg:col-span-7 overflow-x-auto">
          <table class="w-full text-center border-collapse border border-slate-800">
            <thead>
              <tr class="bg-slate-100 font-extrabold">
                <th class="border border-slate-700 px-1 py-1">Grade</th>
                ${subStats.map(st => `<th class="border border-slate-700 px-1 py-1">${resShortSubLabel(st.sub)}${st.practical ? "<br>Th/Pr" : ""}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${gradesOrder.map(g => `
                <tr>
                  <td class="border border-slate-700 px-1 py-0.5 font-bold">${g}</td>
                  ${subStats.map(st => `<td class="border border-slate-700 px-1 py-0.5">${st.practical ? `${st.gMap[g]}/${st.practical[g]}` : st.gMap[g]}</td>`).join("")}
                </tr>`).join("")}
              <tr class="bg-slate-100 font-extrabold">
                <td class="border border-slate-700 px-1 py-0.5">Total</td>
                ${subStats.map(st => `<td class="border border-slate-700 px-1 py-0.5">${st.tot}</td>`).join("")}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderClassResultTable(computed, allSubs = []) {
  const ws = document.getElementById("resWorkspace");
  if (!ws) return;
  const t = appData.teacher;
  const subsList = (allSubs.length ? allSubs : getClassSubjects()).filter(sub =>
    computed.some(r => r.subjects.some(x => x.id === sub.id))
  );

  const examTitleMap = {
    First: "First Exam Result: " + (t.year || "2026-27"),
    Second: "Second Exam Result: " + (t.year || "2026-27"),
    Annual: "Annual Exam Result: " + (t.year || "2026-27"),
    Board: "Board Exam Result: " + (t.year || "2026-27")
  };
  const examTitle = (examTitleMap[resExam] || resExam) + (revisedExam9()?" · Revised":"");

  const summaryFirstPage = buildConsolidatedSummaryFirstPageHTML(computed, subsList, examTitle);

  ws.innerHTML = `
    <div id="resultPrintArea" class="space-y-4">
      ${summaryFirstPage}

      <div class="res-students-section bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto p-2 sm:p-3">
        <div class="res-print-title text-center border-b border-slate-200 pb-2 mb-2">
          <h3 class="text-sm font-extrabold text-indigo-950 uppercase">${t.school || "કાવ્યમ એજ્યુકેશનલ વર્લ્ડ"}</h3>
          <p class="text-[11px] font-bold text-slate-700">
            ધોરણ ${t.std}-${t.div} (${t.stream}) • ${examTitle}
          </p>
        </div>

        <table class="res-students-table w-full text-[11px] text-center border-collapse whitespace-nowrap">
          <thead class="bg-indigo-900 text-white">
            <tr>
              <th class="py-2 px-1.5 border border-indigo-800">રોલ</th>
              <th class="py-2 px-2 text-left border border-indigo-800">વિદ્યાર્થીનું નામ</th>
              ${subsList.map(sub => `<th class="py-2 px-1.5 border border-indigo-800">${resShortSubLabel(sub)}</th>`).join("")}
              <th class="py-2 px-1.5 border border-indigo-800">કુલ</th>
              <th class="py-2 px-1.5 border border-indigo-800">%</th>
              <th class="py-2 px-1.5 border border-indigo-800">ગ્રેડ</th>
              <th class="py-2 px-1.5 border border-indigo-800">રેન્ક</th>
              ${resExam === "Annual" ? `<th class="py-2 px-1.5 border border-indigo-800">સિ/કૃ</th><th class="py-2 px-1.5 border border-indigo-800">પ્રમો.</th>` : ""}
              <th class="py-2 px-1.5 border border-indigo-800">પરિણામ</th>
              <th class="py-2 px-1.5 border border-indigo-800 no-print">વિગત</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${computed.map(r => {
              const stCls = r.status === "PASS" ? "text-emerald-700 bg-emerald-50"
                : (r.status === "ACHIV" || r.status === "GRACE") ? "text-amber-800 bg-amber-50"
                : r.status === "FAIL" ? "text-rose-700 bg-rose-50"
                : "text-slate-500 bg-slate-50";

              const subCells = subsList.map(sub => {
                const sObj = r.subjects.find(x => x.id === sub.id);
                if (!sObj) return `<td class="py-1.5 px-1 border border-slate-200 text-slate-300">–</td>`;
                if (resExam === "Board" && sObj.kind === "opt") {
                  const txt = (sObj.th || sObj.pr) ? `${sObj.th || "-"}/${sObj.pr || "-"}` : "–";
                  return `<td class="py-1.5 px-1 border border-slate-200 ${sObj.fail ? "text-rose-600 bg-rose-50 font-extrabold" : "font-semibold"}">${txt}</td>`;
                }
                if (sObj.kind === "opt") {
                  const gr = sObj.grade || (sObj.mark === "AB" ? "AB" : "–");
                  return `<td class="py-1.5 px-1 border border-slate-200 ${sObj.fail ? "text-rose-600 bg-rose-50 font-extrabold" : "font-extrabold text-indigo-800"}">${gr}</td>`;
                }
                const val = sObj.mark != null ? sObj.mark : "–";
                const extra = resExam === "Annual" && (sObj.ach || sObj.grace)
                  ? `<span class="text-[9px] text-amber-700 font-bold">+${(sObj.ach || 0) + (sObj.grace || 0)}</span>`
                  : "";
                return `<td class="py-1.5 px-1 border border-slate-200 ${sObj.fail ? "text-rose-600 bg-rose-50 font-extrabold" : "font-bold text-slate-800"}">${val}${extra}</td>`;
              }).join("");

              return `
                <tr class="hover:bg-slate-50">
                  <td class="py-1.5 px-1.5 font-extrabold border border-slate-200">${r.student.roll}</td>
                  <td class="res-wrap-name py-1.5 px-2 text-left font-bold text-slate-800 border border-slate-200">${r.student.name}</td>
                  ${subCells}
                  <td class="py-1.5 px-1.5 font-extrabold border border-slate-200">${(r.total != null && r.max) ? `${r.total}/${r.max}` : (r.status === "Absent" ? "AB" : (r.total != null ? r.total : "–"))}</td>
                  <td class="py-1.5 px-1.5 font-bold border border-slate-200">${r.pct != null ? r.pct.toFixed(1) + "%" : "–"}</td>
                  <td class="py-1.5 px-1.5 font-extrabold border border-slate-200">${r.grade || "–"}</td>
                  <td class="py-1.5 px-1.5 font-extrabold text-indigo-700 border border-slate-200">${r.rank || "–"}</td>
                  ${resExam === "Annual" ? `
                    <td class="py-1.5 px-1 text-[10px] font-bold border border-slate-200">${r.achievement || r.grace ? `${r.achievement}/${r.grace}` : "–"}</td>
                    <td class="py-1.5 px-1 font-extrabold border border-slate-200">${r.promotion || "–"}</td>` : ""}
                  <td class="py-1.5 px-1.5 font-extrabold border border-slate-200 ${stCls}">${r.status}</td>
                  <td class="py-1.5 px-1.5 border border-slate-200 no-print">
                    <button onclick="resSelectedStudentId='${r.student.id}';renderResultModuleUI()" class="px-2 py-1 rounded-lg bg-slate-900 text-white font-extrabold text-[10px]">
                      🔍 કાર્ડ
                    </button>
                  </td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>

        <div class="res-sign-footer mt-3 pt-2 border-t border-dashed border-slate-300 flex justify-between text-[10px] font-bold text-slate-600">
          <span>${portalPrintCredit}</span>
          <span>વર્ગશિક્ષકની સહી: __________________ &nbsp;&nbsp;&nbsp; આચાર્યની સહી: __________________</span>
        </div>
      </div>
    </div>
  `;
}

function renderSingleStudentResult(student, r, allSubs) {
  const ws = document.getElementById("resWorkspace");
  const att = getStudentAttendanceSummary(student);
  const t = appData.teacher;
  const isAnnual = resExam === "Annual";
  const isBoard = resExam === "Board";
  const totalDisp = (r.total != null && r.max) ? `${r.total}/${r.max}` : (r.status === "Absent" ? "AB" : "–");

  ws.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 no-print">
      <button onclick="resSelectedStudentId='';renderResultModuleUI()" class="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-extrabold">
        ← આખા વર્ગનું પરિણામ
      </button>
      <button onclick="printResultRegister()" class="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-extrabold">
        🖨️ આ વિદ્યાર્થીનું પરિણામ કાર્ડ Print
      </button>
    </div>

    <div id="resultPrintArea" class="res-card-box bg-white rounded-2xl p-4 border-2 border-slate-300 shadow-xs space-y-3">
      <div class="res-card-header text-center border-b-2 border-indigo-900 pb-2">
        <h3 class="text-base font-extrabold text-indigo-950">${t.school || "કાવ્યમ એજ્યુકેશનલ વર્લ્ડ"}</h3>
        <p class="text-xs font-bold text-slate-600">પ્રગતિ પત્રક (${isBoard ? "વાર્ષિક / Board" : resExam}${revisedExam9()?" · Revised":""}) • શૈક્ષણિક વર્ષ: ${t.year} • ધોરણ ${t.std}-${t.div}</p>
      </div>

      <div class="res-card-meta grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
        <div><span class="text-slate-400 font-bold">રોલ નં.:</span> <b>${student.roll}</b>${boardNumber(student) ? " · Seat No. <b>"+escapeNoticeHtml(boardNumber(student))+"</b>" : ""}</div>
        <div><span class="text-slate-400 font-bold">GR નં.:</span> <b>${student.grNo || "-"}</b></div>
        <div class="col-span-2"><span class="text-slate-400 font-bold">નામ:</span> <b>${student.name}</b></div>
        <div><span class="text-slate-400 font-bold">જન્મતારીખ:</span> <b>${student.birthDate ? formatDDMMYYYY(student.birthDate) : "-"}</b></div>
        <div><span class="text-slate-400 font-bold">હાજરી:</span> <b>${att.working ? `${att.present} / ${att.working}` : "–"}</b></div>
        <div class="col-span-2"><span class="text-slate-400 font-bold">પરિણામ:</span> <b class="${r.status === "FAIL" ? "text-rose-600" : "text-emerald-700"}">${r.status}</b> | કુલ: <b>${totalDisp}</b> | ગ્રેડ: <b>${r.grade || "–"}</b> | રેન્ક: <b>${r.rank || "–"}</b></div>
      </div>

      <div class="overflow-x-auto">
        <table class="res-card-table w-full text-xs text-center border-collapse">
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
              if (s.kind === "opt") {
                return `
                  <tr>
                    <td class="py-1.5 px-2 text-left font-bold border">${s.name}</td>
                    <td class="py-1.5 px-2 border text-slate-400">–</td>
                    <td class="py-1.5 px-2 border text-slate-400">–</td>
                    <td class="py-1.5 px-2 font-extrabold border ${s.fail ? "text-rose-600" : "text-indigo-800"}">${s.grade || (s.mark === "AB" ? "AB" : "–")}</td>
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
        <p class="res-card-note text-[11px] font-bold text-slate-600">
          ખૂટતા ગુણ: ${r.missing} • પાત્ર સિદ્ધિ: ${r.allowed} • પાત્ર કૃપા: ${r.allowedGrace} • પ્રમોશન: <b>${r.promotion || "–"}</b>
        </p>` : ""}

      <div class="res-card-sign pt-6 grid grid-cols-3 text-center text-[11px] font-bold text-slate-700">
        <div>વર્ગશિક્ષકની સહી</div>
        <div>વાલીની સહી</div>
        <div>આચાર્યની સહી</div>
      </div>
      <div class="res-card-footer pt-2 border-t border-dashed border-slate-300 text-center text-[10px] font-extrabold text-indigo-800">
        ${portalPrintCredit}
      </div>
    </div>

    ${isAnnual ? renderStd9CorrectionPanel(student, r) : ""}
  `;
}

function renderStd9CorrectionPanel() {
  return '<button class="no-print bg-teal-700 rounded-xl text-white p-3 font-bold" onclick="openCorrection9(resSelectedStudentId)">✎ ગુણ સુધારણા · Correction Window</button>';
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

// =========================================================
// UPGRADED INTERNAL MARKSHEET (MASTER LANDSCAPE + SUBJECT PORTRAIT)
// =========================================================
let intViewMode = "master";
let intSelectedSubKey = "Guj";
let intAutoHwAct = true;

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
  if (sub.kind==="trade" || def.trade) return sub.id===def.key;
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
  const tc = v => (typeof toTitleCaseName === "function" ? toTitleCaseName(v) : String(v || "").trim());
  const fn = tc(s.firstName);
  const fInit = (s.fatherName || "").trim() ? (s.fatherName.trim()[0].toUpperCase() + ".") : "";
  const sur = tc(s.surname);
  if (fn || sur) return `${fn} ${fInit} ${sur}`.trim();
  return tc(s.name);
}

function calcSubjectInternalRow(student, sub) {
  if (!sub) return null;
  const std = String(appData?.teacher?.std || "10");
  const maxF = typeof sub.maxFor === "function" ? sub.maxFor("First") : (std === "9" ? 50 : 80);
  const maxS = typeof sub.maxFor === "function" ? sub.maxFor("Second") : (std === "9" ? 50 : 80);

  if(mainCorrection9(student.id,"Internal / "+sub.id)){
    return {f5:"–",s5:"–",hw:"–",act:"–",total:getStudentMarkVal(student.id,"Internal / "+sub.id),corrected:true};
  }
  const rawF = !maxF ? "" : getStudentMarkVal(student.id, `First / ${sub.id}`);
  const rawS = !maxS ? "" : getStudentMarkVal(student.id, `Second / ${sub.id}`);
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
  let hw = (i3 !== "" && i3 != null) ? (i3 === "AB" ? 0 : Number(i3)) : (hasAnyExam && window.intAutoHwAct ? 5 : null);
  let act = (i4 !== "" && i4 != null) ? (i4 === "AB" ? 0 : Number(i4)) : (hasAnyExam && window.intAutoHwAct ? 5 : null);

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
      <div class="int-title-block text-center mb-2">
        <h2 class="text-base font-extrabold uppercase tracking-wide text-slate-900">${t.school || "BAI AVABAI HIGH SCHOOL, VALSAD"}</h2>
        <p class="text-xs font-extrabold uppercase text-indigo-950">INTERNAL MARKSHEET</p>
        <div class="int-meta-bar flex justify-between items-center text-xs font-extrabold text-slate-700 mt-1 px-1">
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
      <div class="int-sub-header text-center border-b-2 border-slate-800 pb-2 mb-2">
        <h2 class="text-base font-extrabold uppercase text-slate-900">${t.school || "BAI AVABAI HIGH SCHOOL, VALSAD"}</h2>
        <p class="text-xs font-extrabold uppercase text-indigo-950">INTERNAL MARKSHEET</p>
        <div class="int-sub-meta grid grid-cols-2 text-xs font-extrabold text-slate-800 mt-1.5 text-left gap-y-0.5">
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
                ${row?.corrected ? '<td colspan="4" class="border border-slate-700">સુધારેલ કુલ</td>' : `
                <td class="border border-slate-700 py-1 px-2">${row ? row.f5 : ""}</td>
                <td class="border border-slate-700 py-1 px-2">${row ? row.s5 : ""}</td>
                <td class="border border-slate-700 py-1 px-2">${row ? row.hw : ""}</td>
                <td class="border border-slate-700 py-1 px-2">${row ? row.act : ""}</td>`}
                <td class="border border-slate-700 py-1 px-2 font-extrabold bg-indigo-50/40">${row ? row.total : ""}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>

      <div class="int-sub-sign mt-4 pt-2 flex justify-between items-center text-xs font-extrabold text-slate-800">
        <span>Examiner's Name: <span class="underline decoration-dotted">${examiner || "______________________"}</span></span>
        <span>Signature: __________________</span>
      </div>
    </div>
  `;
}

function printInternalHTML(htmlContent, orientation = "landscape", title = "Internal Marksheet") {
  let finalHtml = htmlContent;
  if (orientation === "landscape") {
    const temp = document.createElement("div");
    temp.innerHTML = htmlContent;
    const titleBlock = temp.querySelector(".int-title-block");
    const table = temp.querySelector("table");
    if (titleBlock && table) {
      let thead = table.querySelector("thead");
      if (!thead) {
        thead = document.createElement("thead");
        table.prepend(thead);
      }
      const repeatRow = document.createElement("tr");
      const th = document.createElement("th");
      th.colSpan = 100;
      th.className = "int-repeat-head";
      th.innerHTML = titleBlock.innerHTML;
      repeatRow.appendChild(th);
      thead.prepend(repeatRow);
      titleBlock.remove();
    }
    finalHtml = temp.innerHTML;
  }

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<!DOCTYPE html><html lang="gu"><head><meta charset="UTF-8"><title>${title}</title>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700;800&display=swap" rel="stylesheet">
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: 'Times New Roman', 'Cambria Math', 'Cambria', 'Noto Sans Gujarati', Georgia, serif;
        margin: 0;
        padding: 4px;
        color: #0f172a;
        background: #fff;
      }
      h2 { margin: 0 0 2px; font-size: 15px; font-weight: 700; text-transform: uppercase; }
      p { margin: 0 0 4px; font-size: 12px; font-weight: 700; }
      .text-center { text-align: center; }
      .text-left { text-align: left; }
      .text-right { text-align: right; }
      .int-meta-bar, .int-sub-sign { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; font-weight: 700; margin-top: 6px; }
      .int-sub-header { text-align: center; border-bottom: 1.5px solid #1e293b; padding-bottom: 6px; margin-bottom: 8px; }
      .int-sub-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 10px; font-size: 11.5px; font-weight: 700; margin-top: 6px; text-align: left; }
      .int-repeat-head { background: #fff !important; color: #0f172a !important; padding: 6px 8px !important; text-align: center !important; }
      table { width: 100% !important; border-collapse: collapse !important; font-size: ${orientation === "landscape" ? "10px" : "11.5px"}; page-break-inside: auto; }
      th, td { border: 1px solid #1e293b !important; padding: ${orientation === "landscape" ? "3.5px 4px" : "4px 6px"} !important; line-height: 1.35; vertical-align: middle; }
      thead { display: table-header-group; }
      tr { page-break-inside: avoid !important; break-inside: avoid !important; }
      .bg-slate-100 { background: #f1f5f9 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .bg-indigo-50 { background: #eef2ff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .sub-int-page { page-break-after: always; break-after: page; padding: 4px; }
      .sub-int-page:last-child { page-break-after: auto; break-after: auto; }
      @media print {
        @page { size: A4 ${orientation}; margin: 7mm; }
          ${portalPrintFooterCSS}
        body { padding: 0; }
      }
    </style>
  </head><body>${portalBrandHTML}${finalHtml}<script>
    (function () {
      function go() { document.querySelector(".portalBrand img").decode().catch(()=>{}).then(()=>window.print()); }
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => setTimeout(go, 250));
      } else {
        setTimeout(go, 500);
      }
    })();
  <\/script></body></html>`);
  win.document.close();
}

function printAllSubjectsInternal() {
  const students = getActiveStudents();
  const allSubs = getClassSubjects();
  const activeDefs = INT_MASTER_COLS.filter(c => students.some(s => getStudentSubByKey(s, allSubs, c.key)));
  const html = activeDefs.map(c => buildSubjectInternalSheetHTML(students, allSubs, c.key)).join("");
  printInternalHTML(html, "portrait", "All Subjects Internal Marksheets");
}

(function kavyamFinalResultAndInternalFix() {
  window.intViewMode = intViewMode;
  window.intSelectedSubKey = intSelectedSubKey;
  window.intAutoHwAct = intAutoHwAct;

  function safeStudents() {
    return typeof getActiveStudents === "function" ? getActiveStudents() : (appData?.students || []);
  }

  function safeSubs() {
    return typeof getClassSubjects === "function" ? getClassSubjects() : [];
  }

  function getInternalWorkspaceEl() {
    return (
      document.getElementById("resWorkspace") ||
      document.getElementById("resultTabHost") ||
      document.getElementById("view-result")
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

    const masterHtml = buildMasterInternalHTML(students, allSubs);
    const subjectHtml = buildSubjectInternalSheetHTML(students, allSubs, window.intSelectedSubKey);

    ws.innerHTML = `
      <div class="no-print bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3 mb-3">
        <div class="grid grid-cols-2 bg-slate-800 p-1 rounded-xl gap-1 max-w-lg">
          <button type="button" onclick="window.intViewMode='master';window.renderInternalBothModes()"
            class="py-2 px-2 rounded-lg text-xs font-extrabold ${window.intViewMode === "master" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-300"}">
            📊 આખા વર્ગની (A4 Landscape)
          </button>
          <button type="button" onclick="window.intViewMode='subject';window.renderInternalBothModes()"
            class="py-2 px-2 rounded-lg text-xs font-extrabold ${window.intViewMode === "subject" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-300"}">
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
              <button type="button" onclick="printAllSubjectsInternal()"
                class="px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-extrabold min-h-[40px]">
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
      printInternalHTML(
        buildSubjectInternalSheetHTML(students, allSubs, window.intSelectedSubKey),
        "portrait",
        `Internal Marksheet - ${window.intSelectedSubKey}`
      );
    } else {
      printInternalHTML(buildMasterInternalHTML(students, allSubs), "landscape", "Master Internal Marksheet");
    }
  };

  const origRenderResultUI = window.renderResultModuleUI;
  window.renderResultModuleUI = function (...args) {
    const ret = origRenderResultUI.apply(this, args);
    if (typeof resExam !== "undefined" && resExam === "Internal") {
      renderInternalBothModes();
    }
    return ret;
  };

  window.printResultRegister = function () {
    if (typeof resExam !== "undefined" && resExam === "Internal") {
      return window.kavyamPrintInternalNow();
    }

    const area =
      document.getElementById("resultPrintArea") ||
      document.getElementById("resWorkspace") ||
      document.getElementById("resultTabHost");
    if (!area) return;

    const isSingleCard = Boolean(typeof resSelectedStudentId !== "undefined" && resSelectedStudentId);
    const orientation = isSingleCard ? "portrait" : "landscape";

    const clone = area.cloneNode(true);
    {
      clone.querySelectorAll(".res-sign-footer span:first-child, .res-card-footer").forEach(el => el.remove());
    }
    clone.querySelectorAll(".no-print, .res-page-break").forEach(el => el.remove());

    // Students Result Table ma j School + Class header repeat karavu (Summary table par nahi)
    if (!isSingleCard) {
      const studentsTable = clone.querySelector(".res-students-table");
      const titleBlock = clone.querySelector(".res-print-title");
      if (studentsTable && titleBlock) {
        let thead = studentsTable.querySelector("thead");
        if (!thead) {
          thead = document.createElement("thead");
          studentsTable.prepend(thead);
        }
        const repeatRow = document.createElement("tr");
        const th = document.createElement("th");
        th.colSpan = 100;
        th.className = "res-repeat-banner";
        th.innerHTML = titleBlock.innerHTML;
        repeatRow.appendChild(th);
        thead.prepend(repeatRow);
        titleBlock.remove();
      }
    }

    const win = window.open("", "_blank");
    if (!win) return;

    win.document.write(`<!DOCTYPE html><html lang="gu"><head><meta charset="UTF-8"><title>Result Sheet</title>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700;800&display=swap" rel="stylesheet">
      <style>
        * { box-sizing: border-box; }
        body {
          font-family: 'Times New Roman', 'Cambria Math', 'Cambria', 'Noto Sans Gujarati', Georgia, serif;
          margin: 0;
          padding: 4px;
          color: #0f172a;
          background: #fff;
        }
        h2, h3 { margin: 0 0 2px; font-weight: 700; }
        p { margin: 0; }
        .overflow-x-auto { overflow: visible !important; }
        .text-center { text-align: center !important; }
        .text-left { text-align: left !important; }
        .text-right { text-align: right !important; }
        .uppercase { text-transform: uppercase; }
        .font-bold, .font-semibold { font-weight: 700; }
        .font-extrabold { font-weight: 700; }

        /* ===== PAGE 1: CONSOLIDATED SUMMARY ===== */
        .res-summary-page {
          border: 1.5px solid #1e293b;
          border-radius: 6px;
          padding: 10px 12px;
          background: #fff;
          page-break-inside: avoid;
          break-inside: avoid;
          page-break-after: always;
          break-after: page;
        }
        .res-sum-header {
          text-align: center;
          border-bottom: 1.5px solid #1e293b;
          padding-bottom: 6px;
          margin-bottom: 10px;
        }
        .res-sum-header h2 { font-size: 16px; letter-spacing: 0.3px; }
        .res-sum-header p { font-size: 12px; font-weight: 700; color: #1e1b4b; }

        .res-sum-top {
          display: grid;
          grid-template-columns: 43% 56%;
          gap: 1%;
          align-items: stretch;
          margin-bottom: 10px;
        }
        .res-sum-left, .res-sum-right { min-width: 0; }
        .res-summary-stats-grid {
          display: grid;
          grid-template-columns: 1.38fr 0.80fr 1.07fr;
          gap: 6px;
          align-items: stretch;
          height: 100%;
        }
        .res-sum-bottom {
          display: grid;
          grid-template-columns: 40% 59%;
          gap: 1%;
          align-items: start;
        }
        .res-sum-top5, .res-sum-gradesub { min-width: 0; }

        .res-summary-page table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10.2px;
          table-layout: auto;
        }
        .res-sum-top table { height: 100%; }
        .res-summary-page th,
        .res-summary-page td {
  border: 1px solid #1e293b;
  padding: 6px 5px;      /* પહેલાં 4px 5px હતું */
  line-height: 1.45;
  vertical-align: middle;
  text-align: center;
}
        .res-board-summary :is(th,td) { padding: 3px; line-height: 1.35; }
        .res-summary-page .res-wrap-name {
          text-align: left !important;
          white-space: normal !important;
          word-break: break-word;
        }

        /* ===== PAGE 2+: STUDENTS RESULT SHEET ===== */
        .res-students-section {
          padding: 0;
          border: none;
          background: #fff;
        }
        .res-students-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10.2px;
          page-break-inside: auto;
        }
       .res-students-table th,
.res-students-table td {
  border: 1px solid #1e293b;
  padding: 7px 5px;     
  height: 26px;        
  line-height: 1.45;
  vertical-align: middle;
  text-align: center;
  white-space: nowrap;
}
        .res-students-table .res-wrap-name {
          text-align: left !important;
          white-space: normal !important;
          word-break: break-word;
          min-width: 155px;
        }
        .res-repeat-banner {
          background: #fff !important;
          color: #0f172a !important;
          text-align: center !important;
          padding: 6px 8px !important;
          border: 1px solid #1e293b !important;
        }
        .res-repeat-banner h3 { font-size: 14px; text-transform: uppercase; color: #0f172a; }
        .res-repeat-banner p { font-size: 11px; color: #1e293b; font-weight: 700; }

        thead { display: table-header-group; }
        tr { page-break-inside: avoid !important; break-inside: avoid !important; }

        .res-sign-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-top: 16px;
          padding-top: 8px;
          border-top: 1px dashed #64748b;
          font-size: 11px;
          font-weight: 700;
          color: #1e293b;
          page-break-inside: avoid;
          break-inside: avoid;
        }

        /* ===== SINGLE STUDENT RESULT CARD (PORTRAIT) ===== */
        .res-card-box {
          border: 1.5px solid #1e293b;
          border-radius: 6px;
          padding: 14px;
          background: #fff;
        }
        .res-card-header {
          text-align: center;
          border-bottom: 2px solid #1e1b4b;
          padding-bottom: 8px;
          margin-bottom: 10px;
        }
        .res-card-header h3 { font-size: 16px; color: #1e1b4b; }
        .res-card-header p { font-size: 12px; font-weight: 700; color: #334155; }
        .res-card-meta {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 6px 10px;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 8px 10px;
          margin-bottom: 10px;
          font-size: 12px;
        }
        .res-card-meta .col-span-2 { grid-column: span 2 / span 2; }
        .res-card-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }
        .res-card-table th,
        .res-card-table td {
          border: 1px solid #1e293b;
          padding: 5px 7px;
          line-height: 1.4;
          text-align: center;
        }
        .res-card-note { margin-top: 8px; font-size: 11.5px; font-weight: 700; color: #334155; }
        .res-card-sign {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          text-align: center;
          margin-top: 34px;
          font-size: 12px;
          font-weight: 700;
        }
        .res-card-footer {
          margin-top: 14px;
          padding-top: 6px;
          border-top: 1px dashed #64748b;
          text-align: center;
          font-size: 10.5px;
          font-weight: 700;
          color: #312e81;
        }

        /* ===== PRINT COLORS ===== */
        .bg-slate-900, .bg-indigo-900 {
          background: #1e1b4b !important;
          color: #fff !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .bg-slate-100 { background: #f1f5f9 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .bg-indigo-50 { background: #eef2ff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .bg-rose-50 { background: #fff1f2 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .bg-emerald-50 { background: #ecfdf5 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .bg-amber-50 { background: #fffbeb !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .text-emerald-700 { color: #047857 !important; }
        .text-rose-600, .text-rose-700 { color: #be123c !important; }
        .text-indigo-700 { color: #4338ca !important; }
        .text-amber-800 { color: #92400e !important; }

        @media print {
          @page { size: A4 ${orientation}; margin: 6mm; }
          ${portalPrintFooterCSS}
          body { padding: 0; }
        }
      </style>
    </head><body>${portalBrandHTML}${clone.outerHTML}<script>
      (function () {
        function trigger() { document.querySelector(".portalBrand img").decode().catch(()=>{}).then(()=>window.print()); }
        if (document.fonts && document.fonts.ready) {
          document.fonts.ready.then(() => setTimeout(trigger, 250));
        } else {
          setTimeout(trigger, 500);
        }
      })();
    <\/script></body></html>`);
    win.document.close();
  };
})();
