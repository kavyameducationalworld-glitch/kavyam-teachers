// marks.js — Kavyam Educational World (Class Marks Entry + Subject Teacher Marksheet, Internal 20 & A4 PDF)

const MK_GRADES = ["A1", "A2", "B1", "B2", "C1", "C2", "D", "E1", "E2", "AB"];
const MK_SUBJECT_LIST = [
  "Maths", "Science", "Social Science", "Gujarati", "English", "Hindi", "Sanskrit",
  "Computer", "P.T.", "Drawing", "Music", "Trade", ...VOCATIONAL_TRADES
];
const SB_UNIT_TESTS = ["Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5"];

let mkMainMode = "class";      // "class" | "subject"
let mkClassTab = "regular";    // "regular" | "internal" | "board"
let mkExam = "First";          // "First" | "Second" | "Annual"
let mkSubjectId = "";
let mkBoardStudentId = "";

// Subject Book State
let sbBookId = "";
let sbTab = "entry";           // "entry" | "internal" | "pdf" | "new" | "edit"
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
  if (p >= 33 || (max===80 && Number(val)>=26)) return "D";
  if (p > 20) return "E1";
  return "E2";
}

function mkIsFail(val, max) {
  if (val === "" || val == null || val === "AB") return false;
  return max===80 ? Number(val)<26 : Number(val) * 100 < 33 * max;
}

function mkPad(v) {
  if (v === "" || v == null) return "";
  if (v === "AB") return "AB";
  return /^\d+$/.test(String(v)) ? String(Number(v)).padStart(2, "0") : String(v);
}

// --- Get Class Subjects based on Std 9/10 & General/Vocational ---
function getClassSubjects() {
  const isNine = String(appData.teacher.std) === "9";
  const isTen = String(appData.teacher.std) === "10";
  const isVoc = appData.teacher.stream === "Vocational";
  const students = getActiveStudents();
  const cs = appData.classSettings?.subjectTeachers || {};
  if(SeniorSubjects.active())return SeniorSubjects.subjects(students,cs);

  const subs = [
    { id: "GUJARATI", name: "ગુજરાતી", kind: "core", match: () => true },
    { id: "ENGLISH", name: "અંગ્રેજી", kind: "core", match: () => true },
    { id: "MATHS", name: "ગણિત", kind: "core", match: () => true },
    { id: "SCIENCE", name: "વિજ્ઞાન", kind: "core", match: () => true },
    { id: "SOCIAL_SCIENCE", name: "સામાજિક વિજ્ઞાન", kind: "core", match: () => true },
    { id: "HINDI", name: "હિન્દી", kind: "core", match: s => isNine || (s.thirdLang || "હિન્દી") === "હિન્દી" },
    { id: "SANSKRIT", name: "સંસ્કૃત", kind: "core", match: s => isNine || s.thirdLang === "સંસ્કૃત" },
    { id: "P_T", name: "P.T.", kind: "opt", match: s => (s.optionalSub || "P.T.") === "P.T." },
    { id: "COMPUTER", name: "Computer", kind: "opt", match: s => s.optionalSub === "Computer" },
    { id: "DRAWING", name: "Drawing", kind: "opt", match: s => s.optionalSub === "Drawing" },
    { id: "MUSIC", name: "Music", kind: "opt", match: s => s.optionalSub === "Music" }
  ];

  if (isNine) {
    const english=appData.teacher.medium==="English";
    const order=[...(english?["ENGLISH","GUJARATI"]:["GUJARATI","ENGLISH"]),
      "HINDI","SANSKRIT","MATHS","SCIENCE","SOCIAL_SCIENCE","DRAWING","P_T","COMPUTER"];
    const music=students.map(musicSlot).filter(Boolean);
    for(const sub of subs){
      if(sub.id==="MUSIC"){
        sub.slot=music.length?Math.min(...music):9;
        sub.match=s=>!!musicSlot(s);
        continue;
      }
      sub.slot=order.indexOf(sub.id)+1;
      if(sub.kind==="opt")sub.match=s=>ninthSlot(s)!==sub.slot && musicSlot(s)!==sub.slot;
    }
  }

  if (isVoc || isNine) {
    if (!isNine && !isTen) subs.splice(7);
    const trades = [...new Set(students.map(s => s.vocationalTrade).filter(Boolean))];
    trades.forEach(tr => {
      const tid = "TRADE_" + tr.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
      const slot=isNine ? Math.min(...students.filter(s=>s.vocationalTrade===tr).map(ninthSlot)) : undefined;
      subs.push({ slot, id: tid, name: tr, kind: "trade", match: s => s.vocationalTrade === tr });
    });
  }

  if(isTen)subs.sort((a,b)=>subjectSlot({},a)-subjectSlot({},b));
  if(isNine)subs.sort((a,b)=>a.slot-b.slot);
  return subs
    .map(sub => ({
      ...sub,
      name:isNine && sub.slot<=3 ? sub.name+(sub.slot===1?" (FL)":" (SL)") : sub.name,
      teacher: cs[sub.name] || "",
      students: students.filter(sub.match),
      maxFor: exam => {
        if (sub.kind !== "core" && ["First","Second"].includes(exam)) return 0;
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

// A direct edit in Main Entry supersedes a previous correction and its reset point.
function mainCorrection9(id,key) {
  if (String(appData.teacher.std)!=="9") return;
  const item=appData.results?.main9?.[id]?.[key];
  if(item && item.after===getStudentMarkVal(id,key))return item;
}

function setStudentMarkVal(studentId, key, val) {
  if(String(appData.teacher.std)==="9" && /^(Annual|Internal) \/ /.test(key)){
    const history=appData.results?.main9?.[studentId];
    if(history)delete history[key];
  }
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
    if (mkClassTab === "regular" && s.kind !== "core" && (mkExam === "First" || mkExam === "Second")) return false;
    return s.students.length > 0;
  });

  if (!visibleSubs.some(s => s.id === mkSubjectId)) mkSubjectId = visibleSubs[0]?.id || "";
  if (!activeStudents.some(s => s.id === mkBoardStudentId)) mkBoardStudentId = activeStudents[0]?.id || "";

  body.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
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
          <nav class="sm:col-span-2 grid grid-cols-2 gap-1 p-1 rounded-xl bg-indigo-50" aria-label="બોર્ડ પરીક્ષા">
            <button type="button" aria-controls="mkBoardEntry" data-board-tab="entry">માર્ક એન્ટ્રી</button>
            <button type="button" aria-controls="mkBoardOrder" data-board-tab="order">વિષય ક્રમ</button>
          </nav>
          <div class="sm:col-span-2" id="mkBoardPicker">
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

const MK_OPT_SUBJECT_NAMES = ["P.T.", "Computer", "Drawing", "Music"];

function isSplitExam(sub,exam){
  return sub.kind!=="core" && (exam==="Annual" || exam==="Board");
}
function splitLimits(sub,nine=String(appData.teacher.std)==="9"){
  return sub.kind==="trade"?[50,30]:nine?[40,40]:[50,50];
}
function electiveGrades(sid,sub){
  const read=part=>getStudentMarkVal(sid,part+" / "+sub.id);
  const internal=read("Internal"), theory=read("Board Theory"), practical=read("Board Practical");
  return gradePair(theory,internal,practical,splitLimits(sub,false)[1]);
}
function gradePair(theory,internal,practical,max){
  const valid=(x,max)=>x!=="" && Number.isFinite(Number(x)) && Number(x)>=0 && Number(x)<=max;
  // Keep direct grades from older registers until their individual marks are entered.
  const legacy=x=>/^[ABCE][12]$|^D$|^AB$/.test(x)?x:"";
  const th=legacy(theory)||(valid(theory,50)&&valid(internal,20)?mkCalcGrade(Number(theory)+Number(internal),70):"");

  const pr=legacy(practical)||(valid(practical,max)?mkCalcGrade(practical,max):"");
  return {th,pr,fail:[th,pr].some(g=>["AB","E1","E2"].includes(g))};
}

// --- 1A. Regular Marks Entry + Excel Paste (With Std 10 Opt 50 Th + 50 Pr) ---
function annualGrade(written,internal){
  if(written==="AB"||internal==="AB")return "AB";
  return written===""||internal===""?"":mkCalcGrade(Number(written)+Number(internal),100);
}
function failedGrade(grade){
  return grade.split("/").some(g=>["E1","E2","AB"].includes(g));
}
function renderClassRegularEntry(sub) {
  const ws = document.getElementById("mkClassWorkspace");
  if (!sub) return;
  const split50 = isSplitExam(sub, mkExam);
  const [thMax,prMax] = splitLimits(sub);
  const max = sub.maxFor(mkExam);
  const fieldKey = `${mkExam} / ${sub.id}`;
  const thKey = `${mkExam} Theory / ${sub.id}`;
  const prKey = `${mkExam} Practical / ${sub.id}`;

  ws.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 bg-indigo-950 text-white rounded-2xl px-4 py-2.5 text-xs font-bold sticky top-[62px] z-20 shadow-md">
      <span>${sub.name} • ${split50 ? `${thMax} Theory + ${prMax} Practical = ${max}` : `કુલ ગુણ: ${max}`} ${sub.teacher ? "• " + sub.teacher : ""}</span>
      <span id="mkLiveCounter">ગણતરી...</span>
    </div>

    <details id="mkExcelDetails" class="bg-white rounded-2xl p-3.5 border border-indigo-200 shadow-xs text-xs">
      <summary class="font-extrabold text-indigo-800 cursor-pointer">📋 Excel માંથી સીધા ગુણ પેસ્ટ કરો (${sub.students.length} પંક્તિ)</summary>
      <div class="mt-2.5 space-y-2">
        <p class="text-[11px] text-slate-500">
          ${split50
            ? ("Theory (0–"+thMax+") અને Practical (0–"+prMax+") ની ૨ કોલમ રોલ નંબરના ક્રમમાં પેસ્ટ કરો (અથવા AB). ખાલી લાઇન યથાવત્ રહેશે.")
            : `માત્ર ગુણની ૧ કોલમ રોલ નંબરના ક્રમમાં પેસ્ટ કરો (0 થી ${max} અથવા AB). ખાલી લાઇન યથાવત્ રહેશે.`}
        </p>
        <textarea id="mkExcelText" rows="4" placeholder="${split50 ? "32\t26\n38\t24\nAB" : "45\n38\nAB\n29"}" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono"></textarea>
        <button type="button" onclick="applyClassExcelPaste('${sub.id}', ${max}, ${split50})" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
          ✅ ગુણ ભરો
        </button>
      </div>
    </details>

    <div class="grid grid-cols-1 md:grid-cols-2 ${split50 ? "" : "xl:grid-cols-3"} gap-2.5" id="mkRegCards">
      ${sub.students.map((s, idx) => {
        if (split50) {
          const thVal = mkPad(getStudentMarkVal(s.id, thKey));
          const prVal = mkPad(getStudentMarkVal(s.id, prKey));
          let totVal = getStudentMarkVal(s.id, fieldKey);
          if (totVal === "" && thVal !== "" && prVal !== "") {
            totVal = (thVal === "AB" || prVal === "AB") ? "AB" : String(Number(thVal) + Number(prVal));
          }
          const corrected = mainCorrection9(s.id,fieldKey);
          const isAB = corrected ? totVal==="AB" : totVal === "AB" || thVal === "AB" || prVal === "AB";
          const grade = annualGrade(totVal,getStudentMarkVal(s.id,"Internal / "+sub.id));
          const fail = failedGrade(grade);
          return `
            <div class="mk-split-card bg-white rounded-2xl p-3 border ${fail ? "border-rose-300 bg-rose-50/40" : "border-slate-200"} flex flex-wrap items-center justify-between gap-2" data-sid="${s.id}" data-tot="${totVal}">
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <span class="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-extrabold text-xs flex items-center justify-center shrink-0">${s.roll}</span>
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-800 truncate">${s.name}</p>
                  <p class="text-[10px] text-slate-400 font-bold">GR: ${s.grNo || "-"}${corrected?" · મૂળ ભાગો / સુધારેલ કુલ":""}</p>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <input type="text" ${markEntryAttrs(thMax)} maxlength="2" value="${thVal}"
                  data-sid="${s.id}" data-part="th" data-idx="${idx * 2}" data-thkey="${thKey}" data-prkey="${prKey}" data-totkey="${fieldKey}"
                  oninput="onClassSplitChange(this,event)" data-limit="${thMax}" data-max="${max}" placeholder="Th/${thMax}"
                  class="mk-split-inp w-12 h-10 text-center rounded-xl border-2 border-slate-200 focus:border-indigo-500 font-extrabold text-xs outline-none">
                <span class="text-slate-400 font-bold">+</span>
                <input type="text" ${markEntryAttrs(prMax)} maxlength="2" value="${prVal}"
                  data-sid="${s.id}" data-part="pr" data-idx="${idx * 2 + 1}" data-thkey="${thKey}" data-prkey="${prKey}" data-totkey="${fieldKey}"
                  oninput="onClassSplitChange(this,event)" data-limit="${prMax}" data-max="${max}" placeholder="Pr/${prMax}"
                  class="mk-split-inp w-12 h-10 text-center rounded-xl border-2 border-slate-200 focus:border-indigo-500 font-extrabold text-xs outline-none">
                <span id="mkTot-${s.id}" class="w-9 h-10 rounded-xl bg-indigo-50 text-indigo-900 flex items-center justify-center text-xs font-extrabold">${totVal || "–"}</span>
                <button type="button" id="mkAbBtn-${s.id}" onclick="toggleClassSplitAB(this)" data-sid="${s.id}" data-thkey="${thKey}" data-prkey="${prKey}" data-totkey="${fieldKey}"
                  class="px-2 h-10 rounded-xl text-[11px] font-extrabold border ${isAB ? "bg-rose-600 text-white border-rose-600" : "bg-slate-100 text-slate-600 border-slate-200"}">
                  AB
                </button>
                <span id="mkG-${s.id}" class="w-9 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold ${!grade ? "bg-slate-100 text-slate-400" : fail ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-800"}">
                  ${grade || "–"}
                </span>
              </div>
            </div>`;
        }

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
              <input type="text" ${markEntryAttrs(max)} maxlength="${max === 100 ? 3 : 2}" value="${val}"
                data-sid="${s.id}" data-idx="${idx}" data-max="${max}" data-key="${fieldKey}"
                oninput="onClassMarkChange(this,event)" placeholder="/${max}"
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
  if (split50) updateClassSplitCounter();
  else updateClassRegCounter(max);
}

// Keep the same input nodes during entry so mobile keyboards stay open.
function markEntryAttrs(limit) {
  return `inputmode="numeric" enterkeyhint="next" autocomplete="off" data-mark-limit="${limit}"
    onfocus="this.select()" onkeydown="markEntryKey(event,this)"`;
}

function moveMarkCell(inp, direction = 1) {
  const grid = inp.closest("table, #mkClassWorkspace");
  if (!grid) return;
  const cells = Array.from(grid.querySelectorAll("input[data-mark-limit]:enabled"));
  const lane = inp.dataset.lane ? cells.filter(cell=>cell.dataset.lane===inp.dataset.lane) : cells;
  const next = lane[lane.indexOf(inp) + direction];
  if (next) { next.focus(); next.select(); }
  else if (direction > 0) inp.blur();
}

function markEntryValid(inp) {
  const v = inp.value.trim().toUpperCase();
  return !v || (v === "AB" && inp.dataset.lane!=="revised") || (/^\d{1,3}$/.test(v) && Number(v) <= Number(inp.dataset.markLimit));
}

function markEntryKey(event, inp) {
  if (event.isComposing || event.key !== "Enter") return;
  event.preventDefault();
  if (!markEntryValid(inp)) { inp.select(); return; }
  moveMarkCell(inp, event.shiftKey ? -1 : 1);
}

function advanceMarkEntry(inp, event) {
  if (!event || event.isComposing || event.inputType?.startsWith("delete") || document.activeElement !== inp) return;
  const v = inp.value.trim().toUpperCase(), limit = Number(inp.dataset.markLimit);
  if (!markEntryValid(inp)) {
    if (v !== "A") { inp.select(); showToast(`0 થી ${limit} અથવા AB લખો`, "⚠️"); }
    return;
  }
  // 10 is still a possible prefix of 100. Accept 07 for a single-digit score.
  if (v === "AB" || (v && (limit < 10 || v.length >= 2) && !(limit === 100 && v === "10"))) {
    moveMarkCell(inp);
  }
}

function onClassSplitChange(inp,event) {
  let v = inp.value.trim().toUpperCase();
  if (v !== "" && v !== "AB") {
    if (!/^\d+$/.test(v) || Number(v) > Number(inp.dataset.limit)) {
      inp.value = getStudentMarkVal(inp.dataset.sid, inp.dataset.part === "th" ? inp.dataset.thkey : inp.dataset.prkey);
      inp.classList.add("border-rose-500", "bg-rose-50");
      return;
    }
  }
  inp.classList.remove("border-rose-500", "bg-rose-50");

  const sid = inp.dataset.sid;
  const { thkey, prkey, totkey, part } = inp.dataset;
  setStudentMarkVal(sid, part === "th" ? thkey : prkey, v);

  const th = getStudentMarkVal(sid, thkey);
  const pr = getStudentMarkVal(sid, prkey);
  let tot = "";
  if (th === "AB" || pr === "AB") tot = "AB";
  else if (th !== "" && pr !== "") tot = String(Number(th) + Number(pr));

  setStudentMarkVal(sid, totkey, tot);

  const totEl = document.getElementById("mkTot-" + sid);
  if (totEl) totEl.textContent = tot || "–";

  const card = document.querySelector(`.mk-split-card[data-sid="${sid}"]`);
  if (card) card.dataset.tot = tot;

  const abBtn = document.getElementById("mkAbBtn-" + sid);
  if (abBtn) {
    const isAB = tot === "AB";
    abBtn.className = `px-2 h-10 rounded-xl text-[11px] font-extrabold border ${isAB ? "bg-rose-600 text-white border-rose-600" : "bg-slate-100 text-slate-600 border-slate-200"}`;
  }

  const gEl = document.getElementById("mkG-" + sid);
  const grade = annualGrade(tot,getStudentMarkVal(sid,totkey.replace("Annual / ","Internal / ")));
  const fail = failedGrade(grade);
  if (gEl) {
    gEl.textContent = grade || "–";
    gEl.className = `w-9 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold ${!grade ? "bg-slate-100 text-slate-400" : fail ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-800"}`;
  }
  updateClassSplitCounter();

  advanceMarkEntry(inp,event);
}

function toggleClassSplitAB(btn) {
  const sid = btn.dataset.sid;
  const thInp = document.querySelector(`.mk-split-inp[data-sid="${sid}"][data-part="th"]`);
  const prInp = document.querySelector(`.mk-split-inp[data-sid="${sid}"][data-part="pr"]`);
  if (!thInp || !prInp) return;
  const nextVal = (thInp.value === "AB" || prInp.value === "AB") ? "" : "AB";
  thInp.value = nextVal;
  prInp.value = nextVal;
  onClassSplitChange(thInp);
  onClassSplitChange(prInp);
}

function updateClassSplitCounter() {
  const cards = Array.from(document.querySelectorAll(".mk-split-card"));
  let filled = 0, ab = 0, pass = 0, fail = 0;
  cards.forEach(c => {
    const v = (c.dataset.tot || "").trim().toUpperCase();
    if (v === "AB") ab++;
    else if (v !== "" && /^\d+$/.test(v)) {
      filled++;
      const grade=document.getElementById("mkG-"+c.dataset.sid)?.textContent.trim();
      if(grade&&grade!=="–"){if(failedGrade(grade))fail++;else pass++;}
    }
  });
  const pending = cards.length - filled - ab;
  const el = document.getElementById("mkLiveCounter");
  if (el) el.textContent = `કુલ ${cards.length} • ભરેલ ${filled} • આંતરિક સહિત (સુધારા પહેલાં) પાસ ${pass} • નાપાસ ${fail} • AB ${ab} • બાકી ${pending}`;
}

function onClassMarkChange(inp,event) {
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

  advanceMarkEntry(inp,event);
}

function toggleClassMarkAB(btn) {
  const sid = btn.dataset.sid;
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

function applyClassExcelPaste(subId, max, isSplit = false) {
  const txt = document.getElementById("mkExcelText").value.replace(/\r\n?/g, "\n");
  const lines = txt.split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  if (!lines.length) { showToast("પહેલા ગુણ પેસ્ટ કરો", "⚠️"); return; }

  let applied = 0, skipped = 0;

  if (isSplit) {
    const cards = Array.from(document.querySelectorAll(".mk-split-card"));
    lines.forEach((raw, idx) => {
      const card = cards[idx];
      if (!card) return;
      const trimmed = raw.trim().toUpperCase();
      if (!trimmed) return;
      const sid = card.dataset.sid;
      const thInp = card.querySelector(`.mk-split-inp[data-sid="${sid}"][data-part="th"]`);
      const prInp = card.querySelector(`.mk-split-inp[data-sid="${sid}"][data-part="pr"]`);
      if (trimmed === "AB") {
        thInp.value = "AB"; prInp.value = "AB";
        onClassSplitChange(thInp); onClassSplitChange(prInp);
        applied++;
        return;
      }
      const parts = trimmed.split(/[\t,\s]+/);
      const v0 = parts[0] || "", v1 = parts[1] || "";
      const ok0 = v0 === "AB" || (/^\d{1,2}$/.test(v0) && Number(v0) <= Number(thInp.dataset.limit));
      const ok1 = parts.length === 2 && (v1 === "AB" || (/^\d{1,2}$/.test(v1) && Number(v1) <= Number(prInp.dataset.limit)));
      if (ok0 && ok1) {
        thInp.value = mkPad(v0);
        if (v1 !== "") prInp.value = mkPad(v1);
        onClassSplitChange(thInp);
        if (v1 !== "") onClassSplitChange(prInp);
        applied++;
      } else {
        skipped++;
      }
    });
  } else {
    const inputs = Array.from(document.querySelectorAll(".mk-reg-inp"));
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
  }

  document.getElementById("mkExcelText").value = "";
  document.getElementById("mkExcelDetails").open = false;
  showToast(`${applied} ગુણ ભરાયા${skipped ? ` (${skipped} અમાન્ય છોડ્યા)` : ""}. હવે Save દબાવો!`, "✅");
}
// --- 1B. Internal 20 Marks Entry (Responsive: Roll-only on Mobile, Roll+Name on Laptop) ---
function renderClassInternalEntry(sub) {
  const ws = document.getElementById("mkClassWorkspace");
  if (!sub) return;
  if(appData.classSettings.sheetRegister&&String(appData.teacher.std)==='9'){
    // Historical register supplies a single internal score, without the four components.
    ws.innerHTML='<div class="p-3 bg-white rounded-xl"><table class="w-full text-sm"><thead><tr><th>રોલ</th><th>નામ</th><th>આંતરિક /20</th></tr></thead><tbody></tbody></table></div><button class="p-3 bg-indigo-700 text-white rounded-xl" onclick="syncWithDrive(true)">Save Demo</button>';
    const body=ws.querySelector('tbody');
    for(const student of sub.students){
      const row=body.insertRow(),key='Internal / '+sub.id;
      row.insertCell().textContent=student.roll;
      row.insertCell().textContent=student.name;
      const input=document.createElement('input');
      input.className='border rounded p-2 w-16';input.inputMode='numeric';input.maxLength=2;
      input.value=getStudentMarkVal(student.id,key);
      input.oninput=()=>{
        if(!/^(?:[01]?\d|20|AB)?$/i.test(input.value)){
          input.value=getStudentMarkVal(student.id,key);return;
        }
        setStudentMarkVal(student.id,key,input.value.toUpperCase());saveLocalBackup();
      };
      row.insertCell().append(input);
    }
    return;
  }
  const autoFromExams = sub.kind === "core";

  ws.innerHTML = `
    <div class="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 text-xs text-indigo-900 font-semibold">
      ${autoFromExams
        ? "🧮 પ્રથમ (5) અને બીજી (5) પરીક્ષામાંથી આપમેળે ગણતરી થાય છે. કોઈ પરીક્ષામાં AB હોય તો ત્યાં 0–5 લખી શકાશે. ભાગ 3 અને 4 (5–5 ગુણ) અહીં ભરો."
        : "🧮 આ વિષય માટે ચારેય ભાગમાં (0 થી 5) ગુણ ભરો. કુલ 20 માંથી આપમેળે ગણાશે."}
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden md:overflow-x-auto shadow-xs">
      <table class="w-full table-fixed md:table-auto text-xs text-center border-collapse">
        <thead class="bg-indigo-900 text-white">
          <tr>
            <th class="w-11 md:w-auto py-2.5 px-1 md:px-3 text-center md:text-left">
              રોલ<span class="hidden md:inline"> · નામ</span>
            </th>
            <th class="py-2.5 px-1 md:px-2">ભાગ 1<span class="hidden sm:inline"> (/5)</span></th>
            <th class="py-2.5 px-1 md:px-2">ભાગ 2<span class="hidden sm:inline"> (/5)</span></th>
            <th class="py-2.5 px-1 md:px-2">ભાગ 3<span class="hidden sm:inline"> (/5)</span></th>
            <th class="py-2.5 px-1 md:px-2">ભાગ 4<span class="hidden sm:inline"> (/5)</span></th>
            <th class="w-12 md:w-auto py-2.5 px-1 md:px-3 bg-emerald-800">કુલ<span class="hidden sm:inline"> (/20)</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${sub.students.map(s => {
            const p1Auto = autoFromExams ? calcFiveFromExam(s.id, sub, "First") : null;
            const p2Auto = autoFromExams ? calcFiveFromExam(s.id, sub, "Second") : null;
            const p1Saved = getStudentMarkVal(s.id, `Internal 1 / ${sub.id}`);
            const p2Saved = getStudentMarkVal(s.id, `Internal 2 / ${sub.id}`);
            const p3 = getStudentMarkVal(s.id, `Internal 3 / ${sub.id}`) || (autoFromExams?"5":"");
            const p4 = getStudentMarkVal(s.id, `Internal 4 / ${sub.id}`) || (autoFromExams?"5":"");

            const v1 = p1Auto && p1Auto !== "AB" ? p1Auto : p1Saved;
            const v2 = p2Auto && p2Auto !== "AB" ? p2Auto : p2Saved;
            const corrected=mainCorrection9(s.id, "Internal / "+sub.id);
            const tot = corrected ? corrected.after : [v1,v2,p3,p4].includes("AB") ? "AB" : (v1 !== "" && v2 !== "" && p3 !== "" && p4 !== "")
              ? String(Math.round(Number(v1) + Number(v2) + Number(p3) + Number(p4)))
              : "–";

            const cellPart = (partNo, autoVal, curVal) => {
              if (autoVal && autoVal !== "AB") {
                return `<span class="font-bold text-indigo-800">${autoVal}</span>`;
              }
              return `<input type="number" step="0.5" min="0" max="5" value="${curVal}" placeholder="0-5"
                data-sid="${s.id}" data-sub="${sub.id}" data-part="${partNo}" oninput="onInternalPartChange(this)"
                class="w-full max-w-[46px] md:max-w-[68px] text-center rounded-lg border border-slate-300 py-1 px-0.5 font-bold text-xs">`;
            };

            return `
              <tr>
                <td class="py-2 px-1 md:px-3 text-center md:text-left font-bold text-slate-800" title="${s.roll}. ${s.name}">
                  <span>${s.roll}</span><span class="hidden md:inline">. ${s.name}</span>
                </td>
                <td class="py-2 px-0.5 md:px-2">${cellPart(1, p1Auto, p1Saved)}</td>
                <td class="py-2 px-0.5 md:px-2">${cellPart(2, p2Auto, p2Saved)}</td>
                <td class="py-2 px-0.5 md:px-2">${cellPart(3, null, p3)}</td>
                <td class="py-2 px-0.5 md:px-2">${cellPart(4, null, p4)}</td>
                <td id="intTot-${s.id}" class="py-2 px-1 md:px-3 font-extrabold text-emerald-800 bg-emerald-50/70">${tot}${corrected?"<small class=block>સુધારેલ</small>":""}</td>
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
  const auto = sub?.kind === "core";
  const p1A = auto ? calcFiveFromExam(sid, sub, "First") : null;
  const p2A = auto ? calcFiveFromExam(sid, sub, "Second") : null;
  const v1 = p1A && p1A !== "AB" ? p1A : getStudentMarkVal(sid, `Internal 1 / ${subId}`);
  const v2 = p2A && p2A !== "AB" ? p2A : getStudentMarkVal(sid, `Internal 2 / ${subId}`);
  const v3 = getStudentMarkVal(sid, `Internal 3 / ${subId}`) || (auto?"5":"");
  const v4 = getStudentMarkVal(sid, `Internal 4 / ${subId}`) || (auto?"5":"");
  const tot = [v1,v2,v3,v4].includes("AB") ? "AB" : (v1 !== "" && v2 !== "" && v3 !== "" && v4 !== "")
    ? String(Math.round(Number(v1) + Number(v2) + Number(v3) + Number(v4))) : "";
  setStudentMarkVal(sid, `Internal / ${subId}`, tot);
  const tEl = document.getElementById("intTot-" + sid);
  if (tEl) tEl.textContent = tot || "–";
}

async function saveInternalTotalsAndSync(subId) {
  const sub = getClassSubjects().find(s => s.id === subId);
  if (sub && sub.kind==="core") {
    sub.students.forEach(s => {
      if(mainCorrection9(s.id,"Internal / "+subId))return;
      const p1A = calcFiveFromExam(s.id, sub, "First");
      const p2A = calcFiveFromExam(s.id, sub, "Second");
      const v1 = p1A && p1A !== "AB" ? p1A : getStudentMarkVal(s.id, `Internal 1 / ${subId}`);
      const v2 = p2A && p2A !== "AB" ? p2A : getStudentMarkVal(s.id, `Internal 2 / ${subId}`);
      const v3 = getStudentMarkVal(s.id, `Internal 3 / ${subId}`) || "5";
      const v4 = getStudentMarkVal(s.id, `Internal 4 / ${subId}`) || "5";
      setStudentMarkVal(s.id, `Internal 3 / ${subId}`, v3);
      setStudentMarkVal(s.id, `Internal 4 / ${subId}`, v4);
      if ([v1,v2,v3,v4].every(v=>v!=="")) {
        setStudentMarkVal(s.id, `Internal / ${subId}`, String(Math.round(Number(v1) + Number(v2) + Number(v3) + Number(v4))));
      }
    });
  }
  await syncWithDrive(true);
}

// --- 1C. Std 10 Board Exam Entry ---
// Only the six core subjects move. Electives and vocational trades keep
// their register positions and marks remain keyed by stable subject IDs.
function boardGroup(s) {
  return (s.mathsType==="Standard"?"Standard":"Basic")+" · "+(s.thirdLang==="સંસ્કૃત"?"સંસ્કૃત":"હિન્દી");
}

function boardSubjects(s,allSubs,order=appData.classSettings?.boardOrders?.[boardGroup(s)]) {
  function rank(sub){
    const fallback=subjectSlot(s,sub);
    if(sub.kind!=="core"||!Array.isArray(order))return fallback;
    const i=order.indexOf(sub.id);
    return i<0||i>=6?fallback:i+1;
  }
  return allSubs.filter(sub=>sub.match(s)).sort((a,b)=>rank(a)-rank(b))
    .map(sub=>({...sub,name:studentSubjectLabel(s,sub)}));
}

function setupBoardOrder(panel,student,allSubs) {
  const settings=appData.classSettings;
  const grid=panel.querySelector('[data-orders]');
  const drafts={};
  const core=allSubs.filter(sub=>sub.kind==='core');
  for(const mathsType of ['Basic','Standard']){
    for(const thirdLang of ['હિન્દી','સંસ્કૃત']){
      const sample={mathsType,thirdLang,firstLang:student.firstLang};
      const key=boardGroup(sample);
      const subjects=boardSubjects(sample,core,null);
      const original=subjects.map(s=>s.id);
      let order=boardSubjects(sample,core).map(s=>s.id);
      const card=document.createElement('div');
      card.className='overflow-hidden rounded-xl border border-slate-200';
      card.innerHTML=`
        <table class="w-full text-sm text-left">
          <caption class="text-left py-2 px-3 text-white font-extrabold ${mathsType==='Basic'?'bg-indigo-800':'bg-teal-800'}">${key}</caption>
          <thead class="bg-slate-100 text-xs"><tr><th class="p-2">ક્રમ</th><th>વિષય</th><th class="text-center">ફેરફાર</th></tr></thead>
          <tbody></tbody>
        </table>
        <button type="button" class="w-full py-2.5 bg-slate-50 text-indigo-800 font-bold">મૂળ ક્રમ</button>`;
      const body=card.querySelector('tbody');
      function draw(){
        body.replaceChildren();
        order.forEach((id,i)=>{
          const sub=subjects.find(s=>s.id===id);
          const row=body.insertRow();
          row.className='border-b border-slate-100';
          const number=row.insertCell();
          number.textContent=i+1;
          number.className='w-10 text-center text-slate-500';
          const label=row.insertCell();
          label.className='font-bold';
          label.textContent=['GUJARATI','ENGLISH'].includes(id)?(id==='GUJARATI'?'ગુજરાતી':'English'):sub.name;
          const controls=row.insertCell();
          controls.className='w-24 text-center whitespace-nowrap py-0.5';
          for(const step of [-1,1]){
            const btn=document.createElement('button'),j=i+step;
            btn.type='button';
            btn.className='rounded-lg bg-indigo-50 text-indigo-800 font-bold text-lg w-11 h-11 disabled:opacity-30';
            btn.textContent=step<0?'↑':'↓';
            btn.setAttribute('aria-label',label.textContent+(step<0?' ઉપર':' નીચે'));
            btn.disabled=j<0||j>=order.length;
            btn.onclick=()=>{
              [order[i],order[j]]=[order[j],order[i]];
              drafts[key]=order;
              draw();
              const buttons=body.rows[j].querySelectorAll('button');
              const target=buttons[step<0?0:1];
              (target.disabled?buttons[step<0?1:0]:target).focus({preventScroll:true});
            };
            controls.append(btn);
          }
        });
      }
      card.querySelector('button').onclick=()=>{
        order=original.slice();
        drafts[key]=null;
        draw();
      };
      draw();
      grid.append(card);
    }
  }
  panel.querySelector('[data-save]').onclick=async()=>{
    if(appData.classSettings!==settings)return;
    const next={...settings.boardOrders};
    for(const [key,order] of Object.entries(drafts)){
      if(order)next[key]=order;else delete next[key];
    }
    settings.boardOrders=next;
    const module=panel.closest('#marksModuleBody');
    module.inert=true;
    try{
      const ok=await syncWithDrive(true);
      if(panel.isConnected&&appData.classSettings===settings){
        if(ok)renderClassMarksUI();
        else panel.querySelector('[role=status]').textContent='Driveમાં સેવ બાકી છે. ફરી સેવ કરો.';
      }
    }finally{module.inert=false}
  };
}

function boardInput(part,limit){
  const revised=part==='Revised';
  return `<input type="text" maxlength="2" ${markEntryAttrs(limit)} data-lane="${revised?'revised':'board'}"
    data-part="${part}" placeholder="${revised?'Rev':'/'+limit}" aria-label="${part} / ${limit}"
    class="w-14 text-center rounded-lg border ${revised?'border-amber-300 bg-amber-50':'border-slate-300'} py-2 font-bold text-base">`;
}

function bindBoardInputs(ws,student,subs){
  const sid=student.id;
  const rows=[...ws.querySelectorAll('#mkBoardEntry tbody tr')];
  function totals(){
    let total=0,max=0;
    rows.forEach((row,i)=>{
      const sub=subs[i];
      if(sub.kind!=="core"){
        const {th,pr,fail}=electiveGrades(sid,sub);
        row.cells[4].textContent=th||"–";
        row.cells[5].textContent=pr||"–";
        row.classList.toggle("text-rose-700",fail);
        return;
      }
      const read=part=>getStudentMarkVal(sid,part+' / '+sub.id);
      const bd=read('Board'),rev=read('Revised'),internal=rev!==''?rev:read('Internal');
      let sum='–',grade='–';
      if(bd==='AB')sum=grade='AB';
      else if(bd!==''&&internal!==''){
        sum=Number(bd)+Number(internal);
        grade=Number(bd)<26&&sum>20?'E1':mkCalcGrade(sum,100);
        total+=sum;max+=100;
      }
      row.cells[4].textContent=sum;
      row.cells[5].textContent=grade;
      row.cells[5].className='py-2 px-2 font-extrabold '+(['E1','E2','AB'].includes(grade)?'text-rose-600':'text-emerald-700');
    });
    ws.querySelector('[data-grand]').textContent=max?total+' / '+max+' ('+(100*total/max).toFixed(2)+'%)':'–';
  }
  rows.forEach((row,i)=>{
    const sub=subs[i];
    for(const select of row.querySelectorAll('select[data-grade]')){
      const key=select.dataset.grade+' / '+sub.id;
      select.value=getStudentMarkVal(sid,key);
      select.onchange=()=>{
        setStudentMarkVal(sid,key,select.value);
        totals();
        saveLocalBackup();
      };
    }
    for(const input of row.querySelectorAll('input[data-lane]')){
      const part=input.dataset.part,key=part+' / '+sub.id;
      const restore=()=>{input.value=getStudentMarkVal(sid,key)};
      restore();
      input.setAttribute('aria-label',sub.name+' '+input.getAttribute('aria-label'));
      let prior;
      input.onfocus=()=>{prior=getStudentMarkVal(sid,key);input.select()};
      input.onblur=()=>{if(!markEntryValid(input))restore()};
      input.oninput=event=>{
        if(event.isComposing)return;
        const value=input.value.trim().toUpperCase();
        const valid=markEntryValid(input);
        if(!valid){
          if(value!=='A'||part==='Revised'){
            input.value=prior??getStudentMarkVal(sid,key);
            input.select();
            showToast('ગુણ 0 થી '+input.dataset.markLimit+' સુધી લખો','⚠️');
          }else return;
        }
        setStudentMarkVal(sid,key,input.value.trim().toUpperCase());
        totals();
        if(valid)advanceMarkEntry(input,event);
      };
      const absent=input.nextElementSibling;
      if(absent?.matches('[data-absent]'))absent.onclick=()=>{
        input.focus();input.value='AB';input.dispatchEvent(new Event('input'));
      };
    }
  });
  totals();
}
function renderClassBoardEntry(student, allSubs) {
  const ws = document.getElementById("mkClassWorkspace");
  if (!student) return;
  const studentSubs = boardSubjects(student,allSubs);
  const seatPrefix = appData.classSettings?.seatPrefix || "";
  const seatNo = appData.classSettings?.seatNos?.[student.id] || "";

  const rowsHtml = studentSubs.map(sub => {
    const intr=getStudentMarkVal(student.id,'Internal / '+sub.id);
    if(sub.kind!=="core"){
      if(appData.classSettings.privateComparison){
        const grade=part=>`<td class="p-1">${part}<br><select aria-label="${part} Grade" class="p-2 rounded-lg border" data-grade="Board ${part}">
          <option value="">–</option>${['A1','A2','B1','B2','C1','C2','D','E1','E2','AB'].map(g=>`<option>${g}</option>`).join('')}</select></td>`;
        return `<tr><td>${sub.name}<br>બોર્ડ ગ્રેડ</td>${grade('Theory')}<td>${intr||'–'}</td>${grade('Practical')}<td></td><td></td></tr>`;
      }
      const cell=(part,max)=>`<td class="p-1">${part} /${max}<br>${boardInput("Board "+part,max)}<button data-absent type="button" class="ml-1 text-xs">AB</button></td>`;
      return `<tr><td>${sub.name}<br><small>શાળા કક્ષા · ગ્રેડ Th / Pr</small></td>
        ${cell("Theory",50)}<td>Int /20<br>${intr||"–"}</td>${cell("Practical",splitLimits(sub,false)[1])}
        <td title="Theory + Internal /70"></td><td title="Practical"></td></tr>`;
    }
    const entry=(part,limit)=>boardInput(part,limit)+'<button type="button" data-absent class="ml-1 py-2 px-1 text-xs text-indigo-800 font-bold" aria-label="ગેરહાજર">AB</button>';
    return `
      <tr>
        <td class="py-2 px-3 text-left font-bold text-slate-800">${sub.name}</td>
        <td class="py-2 px-1.5">
          ${entry('Board',80)}
        </td>
        <td class="py-2 px-1.5 font-bold text-slate-600">${intr || "–"}</td>
        <td class="py-2 px-1.5">${boardInput('Revised',20)}</td>
        <td class="py-2 px-2 font-extrabold text-indigo-800"></td>
        <td></td>
      </tr>`;
  }).join("");

  ws.innerHTML = `
    <section hidden id="mkBoardOrder" class="bg-white rounded-2xl border border-indigo-200 p-3 text-sm">
      <h3 class="font-bold text-indigo-800">બોર્ડ માર્કશીટ પ્રમાણે વિષય ક્રમ</h3>
      <p class="my-2 text-xs">↑ ↓ વડે છ મુખ્ય વિષયોનો ક્રમ ગોઠવો. વૈકલ્પિક વિષય અને ટ્રેડનો ક્રમ યથાવત્ રહેશે.</p>
      <div data-orders class="grid grid-cols-1 lg:grid-cols-2 gap-3 my-3"></div>
      <div class="flex flex-wrap gap-2">
        <button type="button" data-save class="p-3 bg-indigo-700 text-white font-bold rounded-xl">વિષય ક્રમ સેવ કરો</button><span role="status" class="text-amber-800"></span>
      </div>
    </section>
    <section id="mkBoardEntry" class="space-y-3">
    <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-amber-950">
      <span>🏆 રોલ ${student.roll} • ${student.name} ${seatNo ? `• Seat: ${seatPrefix}${seatNo}` : ""}</span>
      <span>કુલ: <span data-grand></span></span>
    </div>

    <p class="text-xs text-slate-600">બે અંક પછી આગળનો વિષય ખુલશે. એક અંક માટે 07 અથવા 7 પછી Next દબાવો. ગેરહાજર માટે AB દબાવો.</p>
    <div class="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-xs">
      <table class="w-full text-xs text-center whitespace-nowrap">
        <thead class="bg-indigo-900 text-white">
          <tr>
            <th class="py-2.5 px-3 text-left">વિષય</th>
            <th class="py-2.5 px-2">Board /80<br>અથવા ${appData.classSettings.privateComparison?"Th ગ્રેડ":"Th /50"}</th>
            <th class="py-2.5 px-2">Int. /20</th>
            <th class="py-2.5 px-2">Revised / Pr</th>
            <th class="py-2.5 px-2">કુલ /100 અથવા Th ગ્રેડ</th>
            <th class="py-2.5 px-2">ગ્રેડ / Pr ગ્રેડ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
      </table>
    </div>

    <button onclick="saveMarksToDrive()" class="w-full sm:w-auto sm:px-8 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-sm shadow-md min-h-[48px]">
      💾 બોર્ડ ગુણ Drive માં સેવ કરો
    </button>
    </section>
  `;
  const buttons=document.querySelectorAll('#marksModuleBody [data-board-tab]');
  function switchBoardTab(key){
    const panel=ws.querySelector('#mkBoardOrder');
    if(key==='order'&&!panel.querySelector('table'))setupBoardOrder(panel,student,allSubs);
    document.getElementById('mkBoardPicker').hidden=key!=='entry';
    for(const btn of buttons){
      const active=btn.dataset.boardTab===key;
      btn.setAttribute('aria-pressed',String(active));
      btn.className='py-3 rounded-lg font-bold text-sm '+(active?'bg-indigo-700 text-white':'text-indigo-800');
      document.getElementById(btn.getAttribute('aria-controls')).hidden=!active;
    }
  }
  buttons.forEach(btn=>btn.onclick=()=>switchBoardTab(btn.dataset.boardTab));
  switchBoardTab('entry');
  bindBoardInputs(ws,student,studentSubs);
}

async function saveMarksToDrive() {
  await syncWithDrive(true);
}

// =========================================================
// PART 2: SUBJECT TEACHER MARKSHEET + INTERNAL 20 + EDIT/DELETE + A4 PDF
// =========================================================
function tradeBook(b) {return b.subject==="Trade" || VOCATIONAL_TRADES.includes(b.subject);}
function electiveBook(book){return tradeBook(book)||MK_OPT_SUBJECT_NAMES.includes(book.subject);}
function getSbExamList(book) {
  if(electiveBook(book))return ["Annual","Internal"];
  return String(book.std) === "9"
    ? ["First", "Second", "Annual", "Internal", ...SB_UNIT_TESTS]
    : ["First", "Second", "Internal", ...SB_UNIT_TESTS];
}

function onSbExamSelect(val) {
  sbExam = val;
  sbTab = val === "Internal" ? "internal" : "entry";
  renderSubjectBookUI();
}

function ensureBookInternal(book) {
  if (!book.internal || typeof book.internal !== "object") {
    book.internal = { ut1: "Unit 1", ut2: "Unit 2", p1: [], p2: [], p3: [], p4: [] };
  }
  if (!SB_UNIT_TESTS.includes(book.internal.ut1)) book.internal.ut1 = "Unit 1";
  if (!SB_UNIT_TESTS.includes(book.internal.ut2)) book.internal.ut2 = "Unit 2";
  ["p1", "p2", "p3", "p4"].forEach(k => {
    if (!Array.isArray(book.internal[k])) book.internal[k] = [];
    while (book.internal[k].length < book.n) {
      book.internal[k].push(!electiveBook(book) && (k === "p3" || k === "p4") ? "5" : "");
    }
  });
  return book.internal;
}

function getSbTestFive(book, title, idx) {
  const t = book.tests.find(x => x.title === title);
  if (!t || !t.rows[idx]) return "";
  if ((t.left || []).includes(idx)) return "LEFT";
  const raw = sbRowTotal(t, t.rows[idx]);
  if (raw === "AB") return "AB";
  if (raw === "") return "";
  return t.max ? ((5 * Number(raw)) / t.max).toFixed(2) : "";
}

function getSbInternalRow(book, idx) {
  const intr = ensureBookInternal(book);
  const isNine = String(book.std) === "9";
  const src1 = isNine ? intr.ut1 : "First";
  const src2 = isNine ? intr.ut2 : "Second";

  const p1Auto = electiveBook(book)?"":getSbTestFive(book, src1, idx);
  const p2Auto = electiveBook(book)?"":getSbTestFive(book, src2, idx);
  const isLeft = p1Auto === "LEFT" && p2Auto === "LEFT";

  const v1 = (p1Auto !== "" && p1Auto !== "AB" && p1Auto !== "LEFT") ? p1Auto : (intr.p1[idx] ?? "");
  const v2 = (p2Auto !== "" && p2Auto !== "AB" && p2Auto !== "LEFT") ? p2Auto : (intr.p2[idx] ?? "");
  const v3 = intr.p3[idx] === undefined ? (electiveBook(book)?"":"5") : intr.p3[idx];
  const v4 = intr.p4[idx] === undefined ? (electiveBook(book)?"":"5") : intr.p4[idx];

  const tot = (!isLeft && v1 !== "" && v2 !== "" && v3 !== "" && v4 !== "")
    ? String(Math.round(Number(v1) + Number(v2) + Number(v3) + Number(v4)))
    : "";

  return { src1, src2, p1Auto, p2Auto, v1, v2, v3, v4, tot, isLeft };
}

function renderSubjectBookUI() {
  const body = document.getElementById("marksModuleBody");
  const books = ensureMarksStore().subjectBooks;
  let book = books.find(b => b.id === sbBookId) || books[0] || null;
  if (book) sbBookId = book.id;

  const bookOptions = books.map(b =>
    `<option value="${b.id}" ${b.id === sbBookId ? "selected" : ""}>ધો. ${b.std}-${b.div} • ${b.subject} (${b.n})</option>`
  ).join("");

  body.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
      <div class="grid grid-cols-2 md:grid-cols-5 bg-slate-100 p-1 rounded-xl gap-1">
        <button onclick="sbTab='entry';if(sbExam==='Internal')sbExam='First';renderSubjectBookUI()" class="py-2 px-2 rounded-lg text-xs font-extrabold ${sbTab === "entry" ? "bg-indigo-600 text-white" : "text-slate-600"}">📝 ગુણ એન્ટ્રી</button>
        <button onclick="onSbExamSelect('Internal')" class="py-2 px-2 rounded-lg text-xs font-extrabold ${sbTab === "internal" ? "bg-indigo-600 text-white" : "text-slate-600"}">🧮 આંતરિક (20)</button>
        <button onclick="sbTab='pdf';renderSubjectBookUI()" class="py-2 px-2 rounded-lg text-xs font-extrabold ${sbTab === "pdf" ? "bg-indigo-600 text-white" : "text-slate-600"}">🖨️ A4 PDF</button>
        <button onclick="sbTab='new';renderSubjectBookUI()" class="py-2 px-2 rounded-lg text-xs font-extrabold ${sbTab === "new" ? "bg-indigo-600 text-white" : "text-slate-600"}">➕ નવો વર્ગ</button>
        <a href="https://links.swiftchat.ai/r0pKQ8" target="_blank" rel="noopener noreferrer"
           class="swiftChatLink no-print col-span-2 md:col-span-1 flex items-center justify-center gap-2 px-2 py-2 rounded-lg text-white font-extrabold min-h-[44px]">
          <img src="./swiftchat.png" width="30" height="30" alt="" class="shrink-0 rounded-lg border border-white bg-white">
          <span class="text-sm leading-tight text-left">Xamta<span class="block text-xs">Online Marks</span></span>
        </a>
      </div>

      ${books.length && sbTab !== "new" ? `
        <div class="flex flex-wrap items-center gap-2">
          <select onchange="sbBookId=this.value;renderSubjectBookUI()" class="flex-1 min-w-[180px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[40px]">
            ${bookOptions}
          </select>
          <button type="button" onclick="sbTab='edit';renderSubjectBookUI()" class="px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-extrabold min-h-[40px]">
            ✎ Edit
          </button>
          <button type="button" onclick="deleteSubjectBook('${book.id}')" class="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold min-h-[40px]">
            🗑️ Delete
          </button>
        </div>` : ""}
    </div>

    <div id="sbWorkspace" class="space-y-3"></div>
  `;

  if (sbTab === "new" || !book) renderNewSubjectBookForm();
  else if (sbTab === "edit") renderEditSubjectBookForm(book);
  else if (sbTab === "internal") renderSubjectBookInternal(book);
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

function renderEditSubjectBookForm(book) {
  const ws = document.getElementById("sbWorkspace");
  ws.innerHTML = `
    <div class="bg-white rounded-2xl p-4 border border-indigo-200 shadow-xs space-y-3 max-w-lg">
      <h3 class="text-sm font-extrabold text-indigo-900">✎ વર્ગ સુધારો (ધો. ${book.std}-${book.div} • ${book.subject})</h3>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">ધોરણ</label>
          <select id="sbEditStd" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
            <option value="9" ${String(book.std) === "9" ? "selected" : ""}>ધોરણ 9</option>
            <option value="10" ${String(book.std) === "10" ? "selected" : ""}>ધોરણ 10</option>
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">વર્ગ (A, B, C...)</label>
          <input id="sbEditDiv" value="${book.div}" maxlength="5" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold uppercase min-h-[42px]">
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">વિષય</label>
          <select id="sbEditSub" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
            ${MK_SUBJECT_LIST.map(s => `<option value="${s}" ${s === book.subject ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">કુલ વિદ્યાર્થી (રોલ નં.)</label>
          <input id="sbEditCount" type="number" min="1" max="300" value="${book.n}" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold min-h-[42px]">
        </div>
      </div>
      <div class="flex gap-2">
        <button onclick="saveEditSubjectBook('${book.id}')" class="flex-1 py-3 rounded-xl bg-indigo-600 text-white text-xs font-extrabold min-h-[44px]">
          💾 ફેરફાર સેવ કરો
        </button>
        <button onclick="sbTab='entry';if(sbExam==='Internal')sbExam='First';renderSubjectBookUI()" class="px-4 py-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold min-h-[44px]">
          રદ કરો
        </button>
      </div>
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
    tests: [],
    internal: { ut1: "Unit 1", ut2: "Unit 2", p1: [], p2: [], p3: [], p4: [] }
  };
  ensureBookInternal(book);
  ensureMarksStore().subjectBooks.push(book);
  sbBookId = book.id;
  sbTab = "entry";
  sbExam = "First";
  renderSubjectBookUI();
  await syncWithDrive(true);
}

async function saveEditSubjectBook(bookId) {
  const book = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  if (!book) return;
  const std = document.getElementById("sbEditStd").value;
  const div = document.getElementById("sbEditDiv").value.trim().toUpperCase() || "A";
  const subject = document.getElementById("sbEditSub").value;
  const n = parseInt(document.getElementById("sbEditCount").value, 10) || book.n;
  if (n < 1 || n > 300) { showToast("વિદ્યાર્થી સંખ્યા 1 થી 300 વચ્ચે રાખો", "⚠️"); return; }

  book.std = std;
  book.div = div;
  book.subject = subject;
  book.n = n;

  book.tests.forEach(t => {
    while (t.rows.length < n) t.rows.push(t.split ? ["", ""] : [""]);
    if (t.rows.length > n) t.rows.length = n;
    if (Array.isArray(t.left)) t.left = t.left.filter(i => i < n);
  });

  const intr = ensureBookInternal(book);
  ["p1", "p2", "p3", "p4"].forEach(k => {
    if (intr[k].length > n) intr[k].length = n;
  });

  sbTab = "entry";
  if (sbExam === "Internal") sbExam = "First";
  renderSubjectBookUI();
  await syncWithDrive(true);
  showToast("વર્ગની વિગતો અપડેટ થઈ ગઈ!", "✅");
}

async function deleteSubjectBook(bookId) {
  const store = ensureMarksStore();
  const book = store.subjectBooks.find(x => x.id === bookId);
  if (!book) return;
  if (!confirm(`"ધો. ${book.std}-${book.div} • ${book.subject}" અને તેના બધા ગુણ કાઢી નાખવા છે?`)) return;

  store.subjectBooks = store.subjectBooks.filter(x => x.id !== bookId);
  sbBookId = store.subjectBooks[0]?.id || "";
  sbTab = store.subjectBooks.length ? "entry" : "new";
  sbExam = "First";
  renderSubjectBookUI();
  await syncWithDrive(true);
  showToast("વર્ગ કાઢી નાખવામાં આવ્યો!", "🗑️");
}

function getOrCreateTest(book, title) {
  let t = book.tests.find(x => x.title === title);
  const tradeSplit = title==="Annual" && (tradeBook(book)?"50+30":String(book.std)==="9"&&electiveBook(book)?"40+40":"");
  const autoSplit50 = title==="Annual" && !tradeSplit && electiveBook(book);
  if (!t) {
    const defMax = tradeSplit ? 80 : autoSplit50 ? 100 : (title.startsWith("Unit") ? 25 : (title === "Annual" || book.std === "10" ? 80 : 50));
    const defSplit = tradeSplit || (autoSplit50 ? "50+50" : "");
    t = {
      title,
      max: defMax,
      split: defSplit,
      left: [],
      rows: Array.from({ length: book.n }, () => defSplit ? ["", ""] : [""])
    };
    book.tests.push(t);
  } else if (autoSplit50 && !t.split && t.rows.every(r => !r[0])) {
    t.split = "50+50";
    t.max = 100;
    t.rows = Array.from({ length: book.n }, () => ["", ""]);
  }
  if (tradeSplit && tradeSplit!==t.split && t.rows.every(r=>r.every(x=>x===""))) {
    t.split=tradeSplit; t.max=80; t.rows=Array.from({length:book.n},()=>["",""]);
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

function subjectBookGrade(book,t,idx){
  const row=t.rows[idx],written=sbRowTotal(t,row);
  if(!electiveBook(book)||t.title!=="Annual")return mkCalcGrade(written,t.max);
  const internal=getSbInternalRow(book,idx).tot;
  if(String(book.std)==="9")return annualGrade(written,internal);
  const pair=gradePair(row[0],internal,row[1]??"",tradeBook(book)?30:50);
  return (pair.th||"–")+"/"+(pair.pr||"–");
}
function renderSubjectBookEntry(book) {
  const ws = document.getElementById("sbWorkspace");
  const exams = getSbExamList(book);
  if (!exams.includes(sbExam)) sbExam = exams[0];
  if (sbExam === "Internal") return renderSubjectBookInternal(book);

  const t = getOrCreateTest(book, sbExam);
  const limits = t.split ? t.split.split("+").map(Number) : null;

  ws.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
      <div>
        <label class="block text-[11px] font-bold text-slate-500 mb-1">પરીક્ષા</label>
        <select onchange="onSbExamSelect(this.value)" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[42px]">
          ${exams.map(e => `<option value="${e}" ${e === sbExam ? "selected" : ""}>${e === "Internal" ? "Internal (20)" : e.replace(/^Unit /, "Unit Test ")}</option>`).join("")}
        </select>
      </div>
      <div>
        <label class="block text-[11px] font-bold text-slate-500 mb-1">પેટર્ન (Theory + Practical)</label>
        <select ${electiveBook(book) && t.split ? "disabled":""} onchange="changeSubjectBookSplit('${book.id}','${t.title}',this.value)" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
          <option value="" ${!t.split ? "selected" : ""}>એક જ કુલ ગુણ</option>
          <option value="50+50" ${t.split === "50+50" ? "selected" : ""}>50 + 50 (100)</option>
          <option value="50+30" ${t.split === "50+30" ? "selected" : ""}>50 + 30 (80)</option>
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

    <p class="text-xs text-slate-600">બે અંક લખતાં કર્સર આગળ જશે. એક અંક માટે 07 લખો અથવા 7 પછી Enter દબાવો.</p>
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
            <th class="py-2 px-2">${electiveBook(book)&&String(book.std)==="10"?"Th / Pr Grade":"Grade"}</th>
            <th class="py-2 px-2">AB / LEFT</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${Array.from({ length: book.n }, (_, i) => {
            const row = t.rows[i];
            const isLeft = (t.left || []).includes(i);
            const tot = sbRowTotal(t, row);
            const grade = isLeft ? "LEFT" : subjectBookGrade(book,t,i);
            const fail = !isLeft && failedGrade(grade);
            return `
              <tr class="${isLeft ? "bg-slate-100 text-slate-400" : fail ? "bg-rose-50/50" : ""}">
                <td class="py-1.5 px-2 font-extrabold">${i + 1}</td>
                ${limits ? `
                  <td class="py-1.5 px-1"><input ${markEntryAttrs(limits[0])} oninput="advanceMarkEntry(this,event)" ${isLeft ? "disabled" : ""} value="${row[0] || ""}" maxlength="2" onchange="setSbVal('${book.id}','${t.title}',${i},0,this.value,this)" class="w-12 text-center rounded-lg border border-slate-300 py-1 font-bold"></td>
                  <td class="py-1.5 px-1"><input ${markEntryAttrs(limits[1])} oninput="advanceMarkEntry(this,event)" ${isLeft ? "disabled" : ""} value="${row[1] || ""}" maxlength="2" onchange="setSbVal('${book.id}','${t.title}',${i},1,this.value,this)" class="w-12 text-center rounded-lg border border-slate-300 py-1 font-bold"></td>
                  <td class="py-1.5 px-2 font-extrabold">${isLeft ? "–" : (tot || "–")}</td>` : `
                  <td class="py-1.5 px-1"><input ${markEntryAttrs(t.max)} oninput="advanceMarkEntry(this,event)" ${isLeft ? "disabled" : ""} value="${row[0] || ""}" maxlength="${t.max === 100 ? 3 : 2}" onchange="setSbVal('${book.id}','${t.title}',${i},0,this.value,this)" class="w-16 text-center rounded-lg border border-slate-300 py-1 font-extrabold"></td>`}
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

// --- 2B. Subject Book Internal Marksheet (Std 10 Fixed | Std 9 Dynamic UT 1..5) ---
function renderSubjectBookInternal(book) {
  const ws = document.getElementById("sbWorkspace");
  const intr = ensureBookInternal(book);
  const isNine = String(book.std) === "9";
  sbExam = "Internal";

  const lbl1 = electiveBook(book)?"ભાગ 1":isNine ? intr.ut1.replace("Unit ", "UT ") : "First";
  const lbl2 = electiveBook(book)?"ભાગ 2":isNine ? intr.ut2.replace("Unit ", "UT ") : "Second";
  const lbl3 = electiveBook(book)?"ભાગ 3":isNine ? "ભાગ 3" : "H.W.";
  const lbl4 = electiveBook(book)?"ભાગ 4":isNine ? "ભાગ 4" : "ACT.";

  ws.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs max-w-xs">
      <label class="block text-[11px] font-bold text-slate-500 mb-1">પરીક્ષા</label>
      <select onchange="onSbExamSelect(this.value)" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-extrabold min-h-[42px]">
        ${getSbExamList(book).map(e => `<option value="${e}" ${e === "Internal" ? "selected" : ""}>${e === "Internal" ? "Internal (20)" : e.replace(/^Unit /, "Unit Test ")}</option>`).join("")}
      </select>
    </div>

    <div class="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 space-y-2.5 text-xs text-indigo-950">
      <div class="font-extrabold">
        🧮 આંતરિક માર્કશીટ (20 ગુણ) — ધો. ${book.std}-${book.div} • ${book.subject}
      </div>
      ${electiveBook(book)?"ચારેય ભાગમાં 0 થી 5 ગુણ જાતે ભરો.":isNine ? `
        <p class="text-[11px] font-semibold text-indigo-800">
          ધોરણ 9 નિયમ: પહેલા બે (5 + 5) માટે Unit Test 1 થી 5 માંથી કોઈ પણ બે પસંદ કરો (ગુણ આપમેળે 5 માંથી convert થશે). છેલ્લા બે (5 + 5) આપમેળે ભરેલા છે, જે તમે બદલી શકો છો.
        </p>
        <div class="grid grid-cols-2 gap-2.5 max-w-md">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">ભાગ 1 (/5) — Unit Test</label>
            <select onchange="setSbInternalUT('${book.id}','ut1',this.value)" class="w-full rounded-xl border border-indigo-300 bg-white px-2.5 py-2 text-xs font-extrabold">
              ${SB_UNIT_TESTS.map(u => `<option value="${u}" ${intr.ut1 === u ? "selected" : ""}>${u.replace("Unit ", "Unit Test ")}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">ભાગ 2 (/5) — Unit Test</label>
            <select onchange="setSbInternalUT('${book.id}','ut2',this.value)" class="w-full rounded-xl border border-indigo-300 bg-white px-2.5 py-2 text-xs font-extrabold">
              ${SB_UNIT_TESTS.map(u => `<option value="${u}" ${intr.ut2 === u ? "selected" : ""}>${u.replace("Unit ", "Unit Test ")}</option>`).join("")}
            </select>
          </div>
        </div>` : `
        <p class="text-[11px] font-semibold text-indigo-800">
          ધોરણ 10 નિયમ: First (5) + Second (5) આપમેળે convert થાય છે. H.W. (5) અને ACT. (5) આપમેળે ભરેલા છે, જે તમે બદલી શકો છો.
        </p>`}
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      <table class="w-full table-fixed text-xs text-center border-collapse">
        <thead class="bg-indigo-900 text-white">
          <tr>
            <th class="w-11 py-2.5 px-1">રોલ</th>
            <th class="py-2.5 px-1">${lbl1} (/5)</th>
            <th class="py-2.5 px-1">${lbl2} (/5)</th>
            <th class="py-2.5 px-1">${lbl3} (/5)</th>
            <th class="py-2.5 px-1">${lbl4} (/5)</th>
            <th class="w-12 py-2.5 px-1 bg-emerald-800">કુલ (/20)</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          ${Array.from({ length: book.n }, (_, i) => {
            const row = getSbInternalRow(book, i);
            const cellPart = (key, autoVal, curVal) => {
              if (autoVal && autoVal !== "AB" && autoVal !== "LEFT") {
                return `<span class="font-bold text-indigo-800">${autoVal}</span>`;
              }
              return `<input type="number" step="0.5" min="0" max="5" value="${curVal}" placeholder="0-5"
                data-bid="${book.id}" data-idx="${i}" data-key="${key}" oninput="onSbInternalChange(this)"
                class="w-full max-w-[46px] md:max-w-[68px] text-center rounded-lg border border-slate-300 py-1 px-0.5 font-bold text-xs">`;
            };

            return `
              <tr class="${row.isLeft ? "bg-slate-100 text-slate-400" : ""}">
                <td class="py-2 px-1 font-extrabold text-slate-800">${i + 1}</td>
                <td class="py-2 px-0.5">${row.isLeft ? "LEFT" : cellPart("p1", row.p1Auto, intr.p1[i] ?? "")}</td>
                <td class="py-2 px-0.5">${row.isLeft ? "LEFT" : cellPart("p2", row.p2Auto, intr.p2[i] ?? "")}</td>
                <td class="py-2 px-0.5">${row.isLeft ? "–" : cellPart("p3", null, row.v3)}</td>
                <td class="py-2 px-0.5">${row.isLeft ? "–" : cellPart("p4", null, row.v4)}</td>
                <td id="sbIntTot-${i}" class="py-2 px-1 font-extrabold text-emerald-800 bg-emerald-50/70">${row.isLeft ? "LEFT" : (row.tot || "–")}</td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>

    <div class="flex flex-wrap gap-2">
      <button onclick="saveMarksToDrive()" class="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-xs shadow-md min-h-[46px]">
        💾 આંતરિક ગુણ Drive માં સેવ કરો
      </button>
      <button onclick="downloadSubjectBookInternalPDF('${book.id}')" class="px-6 py-3 rounded-2xl bg-slate-900 text-white font-extrabold text-xs shadow-md min-h-[46px]">
        🖨️ આંતરિક (20) A4 PDF ડાઉનલોડ
      </button>
    </div>
  `;
}

function setSbInternalUT(bookId, field, val) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  if (!b) return;
  const intr = ensureBookInternal(b);
  intr[field] = val;
  renderSubjectBookUI();
}

function onSbInternalChange(inp) {
  const v = inp.value.trim();
  if (v !== "" && (isNaN(v) || Number(v) < 0 || Number(v) > 5)) {
    inp.classList.add("border-rose-500", "bg-rose-50");
    return;
  }
  inp.classList.remove("border-rose-500", "bg-rose-50");
  const b = ensureMarksStore().subjectBooks.find(x => x.id === inp.dataset.bid);
  if (!b) return;
  const idx = Number(inp.dataset.idx);
  const intr = ensureBookInternal(b);
  intr[inp.dataset.key][idx] = v;

  const row = getSbInternalRow(b, idx);
  const tEl = document.getElementById("sbIntTot-" + idx);
  if (tEl) tEl.textContent = row.tot || "–";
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

function setSbVal(bookId, title, idx, part, val, inp) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  const t = b?.tests.find(x => x.title === title);
  if (!t) return;
  const lim = t.split ? Number(t.split.split("+")[part]) : t.max;
  const v = String(val || "").trim().toUpperCase();
  if (v !== "" && v !== "AB" && (!/^\d{1,3}$/.test(v) || Number(v) > lim)) {
    showToast(`0 થી ${lim} અથવા AB લખો`, "⚠️");
    if (inp) inp.value = t.rows[idx][part];
    return;
  }
  const row = t.rows[idx];
  row[part] = v === "AB" ? "AB" : (v === "" ? "" : String(Number(v)));
  if (!inp) { renderSubjectBookUI(); return; }
  inp.value = row[part];
  const tr = inp.closest("tr"), total = sbRowTotal(t,row), fail = failedGrade(subjectBookGrade(b,t,idx));
  if (t.split) tr.cells[3].textContent = total || "–";
  const grade = tr.cells[tr.cells.length - 2];
  grade.textContent = subjectBookGrade(b,t,idx) || "–";
  grade.classList.toggle("text-rose-600",fail);
  grade.classList.toggle("text-emerald-700",!fail);
  tr.classList.toggle("bg-rose-50/50",fail);
  if (part === 0) {
    const ab = tr.querySelector("button");
    ab.onclick = () => setSbVal(bookId,title,idx,0,row[0] === "AB" ? "" : "AB");
    ab.className = "px-2 py-1 rounded-lg text-[10px] font-bold " +
      (row[0] === "AB" ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-700");
  }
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
  const lims = t.split ? t.split.split("+").map(Number) : [t.max];
  let ok = 0;
  lines.forEach((raw, i) => {
    if (i >= b.n) return;
    const trimmed = raw.trim().toUpperCase();
    if (!trimmed) return;
    if (trimmed === "LEFT") { if (!(t.left || []).includes(i)) t.left.push(i); ok++; return; }
    if (t.split) {
      if (trimmed === "AB") { t.rows[i] = ["AB", "AB"]; ok++; return; }
      const parts = trimmed.split(/[\t,\s]+/);
      const v0 = parts[0] || "", v1 = parts[1] || "";
      const valid0 = v0 === "AB" || (/^\d{1,2}$/.test(v0) && Number(v0) <= lims[0]);
      const valid1 = v1 === "" || v1 === "AB" || (/^\d{1,2}$/.test(v1) && Number(v1) <= lims[1]);
      if (valid0 && valid1) {
        t.rows[i][0] = v0;
        if (v1 !== "") t.rows[i][1] = v1;
        ok++;
      }
    } else if (trimmed === "AB" || (/^\d{1,3}$/.test(trimmed) && Number(trimmed) <= lims[0])) {
      t.rows[i][0] = trimmed;
      ok++;
    }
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
    cards.push(`
      <div class="bg-emerald-50/70 rounded-2xl p-3.5 border border-emerald-200 shadow-xs flex items-center justify-between gap-2">
        <div>
          <p class="text-xs font-extrabold text-emerald-950">ધો. ${b.std}-${b.div} • ${b.subject}</p>
          <p class="text-[11px] text-emerald-700 font-bold">🧮 આંતરિક માર્કશીટ (કુલ ગુણ: 20)</p>
        </div>
        <button onclick="downloadSubjectBookInternalPDF('${b.id}')" class="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-extrabold">
          ⬇️ Internal PDF
        </button>
      </div>`);

    b.tests.filter(t => String(b.std)!=="9" || getSbExamList(b).includes(t.title)).forEach(t => {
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
    : `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300">વર્ગ બનાવી ગુણ એન્ટ્રી કર્યા પછી અહીં PDF મળશે.</div>`;
}

// --- Shared JPEG-to-A4 PDF Exporter ---
function exportCanvasImagesToA4PDF(imgs, filename) {
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  const obj = (i, s) => { offsets[i] = pdf.length; pdf += `${i} 0 obj\n${s}\nendobj\n`; };
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Count ${imgs.length} /Kids [${imgs.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`);
  imgs.forEach((img, i) => {
    const n = 3 + i * 3;
    // Vector text stays crisp at 7pt. Right edge sits 7mm inside the A4 page.
    const cmd = `q 595.28 0 0 841.89 0 0 cm /Im Do Q
BT /Credit 7 Tf 0.4 g 459 20 Td (${schoolCredit}) Tj ET`;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /Credit << /Type /Font /Subtype /Type1 /BaseFont /Times-Italic >> >> /XObject << /Im ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
    obj(n + 1, `<< /Type /XObject /Subtype /Image /Width 1800 /Height 2546 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n${img}\nendstream`);
    obj(n + 2, `<< /Length ${cmd.length} >>\nstream\n${cmd}\nendstream`);
  });
  const at = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n` + offsets.slice(1).map(n => String(n).padStart(10, "0") + " 00000 n \n").join("");
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([Uint8Array.from(pdf, ch => ch.charCodeAt(0))], { type: "application/pdf" }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// --- A4 Portrait 2-Column Subject Marksheet PDF (70 Rolls/Page) ---
async function downloadSubjectBookPDF(bookId, title) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  const t = b?.tests.find(x => x.title === title);
  if (!b || !t) return;

  showToast("A4 માર્કશીટ PDF તૈયાર થઈ રહ્યું છે...", "⏳");
  const paired=electiveBook(b)&&String(b.std)==="10"&&t.title==="Annual";
  const grades=t.rows.map((r,i)=>(t.left||[]).includes(i)?"":subjectBookGrade(b,t,i));
  const present=grades.filter(g=>g&&!g.includes("–")&&!g.includes("AB"));
  const passCount=present.filter(g=>!failedGrade(g)).length;
  const imgs = [];
  const red = "#cf1535", pink = "#e11d48";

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
      ? ["Roll No", "Th/" + t.split.split("+")[0], "Pr/" + t.split.split("+")[1], "Total", paired?"Th/Pr":"Grade", electiveBook(b)?"Int/20":"5-Mk"]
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
        const cells = !r ? [ix + 1] : gone ? [ix + 1, "LEFT"] : [ix + 1, ...(t.split ? r : []), v, grades[ix], electiveBook(b)?getSbInternalRow(b,ix).tot:five];
        const fail = !gone && !!r && failedGrade(grades[ix]);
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
          cell(2 * j + 1, 1, paired?[0,1].map(n=>present.filter(g=>g.split("/")[n]===gr).length).join("/"):present.filter(g=>g===gr).length);
        }
      });
    }
    box(0, y, 690, 88, `Examiner's Name:   ${appData.teacher.name || ""}`, 20);
    box(690, y + 35, 414, 53, "Signature: ______________________", 19);

    imgs.push(atob(c.toDataURL("image/jpeg", 0.95).split(",")[1]));
  }

  exportCanvasImagesToA4PDF(imgs, `Marksheet-${b.std}-${b.div}-${b.subject}-${t.title}.pdf`);
  showToast("A4 PDF માર્કશીટ ડાઉનલોડ થઈ ગઈ!", "✅");
}

// --- A4 Portrait 2-Column Internal (20) Marksheet PDF ---
async function downloadSubjectBookInternalPDF(bookId) {
  const b = ensureMarksStore().subjectBooks.find(x => x.id === bookId);
  if (!b) return;
  const intr = ensureBookInternal(b);
  const isNine = String(b.std) === "9";

  showToast("આંતરિક (20) A4 PDF તૈયાર થઈ રહ્યું છે...", "⏳");
  const head = electiveBook(b)?["Roll","P-1 (5)","P-2 (5)","P-3 (5)","P-4 (5)","TOT (20)"]:isNine
    ? ["Roll", intr.ut1.replace("Unit ", "UT ") + " (5)", intr.ut2.replace("Unit ", "UT ") + " (5)", "P-3 (5)", "P-4 (5)", "TOT (20)"]
    : ["Roll", "FIRST (5)", "SEC (5)", "H.W. (5)", "ACT. (5)", "TOT (20)"];

  const imgs = [];
  const red = "#cf1535", pink = "#e11d48";

  for (let start = 0; start < b.n; start += 70) {
    const c = document.createElement("canvas");
    c.width = 1800; c.height = 2546;
    const g = c.getContext("2d");
    g.scale(1.5, 1.5);
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1200, 1698);
    g.translate(48, 42);
    g.textAlign = "center"; g.textBaseline = "middle";

    const box = (x, y, w, h, v = "", size = 18, bold = true, color = "#000", bg = "", border = true) => {
      if (bg) { g.fillStyle = bg; g.fillRect(x, y, w, h); }
      if (border) { g.strokeStyle = "#334155"; g.strokeRect(x, y, w, h); }
      g.fillStyle = color;
      g.font = `${bold ? "bold " : ""}${size}px "Times New Roman", serif`;
      g.fillText(String(v), x + w / 2, y + h / 2 + 1, w - 6);
    };

    box(0, 0, 1104, 54, (appData.teacher.school || "KAVYAM EDUCATIONAL WORLD").toUpperCase(), 30);
    box(0, 54, 420, 44, "INTERNAL MARKSHEET (20)", 23, true, "#fff", "#0f766e");
    box(420, 54, 684, 44, `YEAR - ${appData.teacher.year || "2026-27"}`, 23, true, "#000", "#e2e8f0");
    box(0, 98, 180, 38, "STD & DIV:");
    box(180, 98, 160, 38, `${b.std}-${b.div}`, 22, true, pink);
    box(340, 98, 130, 38, "Subject:");
    box(470, 98, 352, 38, b.subject.toUpperCase(), 22, true, red);
    box(822, 98, 282, 38, "Total Marks: 20");

    const w = 552 / 6, h = 34;
    for (let k = 0; k < 2; k++) {
      head.forEach((lbl, j) => box(k * 552 + j * w, 136, w, 36, lbl, 16, true, "#000", "#f1f5f9"));
      for (let i = 0; i < 35; i++) {
        const ix = start + k * 35 + i;
        if (ix >= b.n) {
          head.forEach((_, j) => box(k * 552 + j * w, 172 + i * h, w, h, j === 0 ? ix + 1 : "", 18, j === 0));
          continue;
        }
        const row = getSbInternalRow(b, ix);
        const cells = row.isLeft
          ? [ix + 1, "LEFT", "", "", "", ""]
          : [ix + 1, row.v1, row.v2, row.v3, row.v4, row.tot];
        head.forEach((_, j) => box(
          k * 552 + j * w, 172 + i * h, w, h, cells[j] ?? "",
          18, j === 0 || j === 5, j === 5 ? "#065f46" : "#000", j === 5 ? "#ecfdf5" : ""
        ));
      }
    }

    const y = 172 + 35 * h + 20;
    box(0, y, 650, 72, `Examiner's Name:   ${appData.teacher.name || ""}`, 20);
    box(650, y, 454, 72, "Signature: ______________________", 19);

    imgs.push(atob(c.toDataURL("image/jpeg", 0.95).split(",")[1]));
  }

  exportCanvasImagesToA4PDF(imgs, `Internal-20-${b.std}-${b.div}-${b.subject}.pdf`);
  showToast("આંતરિક (20) A4 PDF ડાઉનલોડ થઈ ગઈ!", "✅");
}
