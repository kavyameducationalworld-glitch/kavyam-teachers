// attendance.js — Kavyam Educational World (Phase 2: Holiday Calendar, Monthly Matrix, A4 PDF & Excel Import)

const ATT_TYPES = {
  W: "શાળા ચાલુ",
  S: "રવિવાર",
  H: "જાહેર રજા",
  L: "સ્થાનિક રજા",
  V: "વેકેશન",
  R: "વરસાદ • હાજરી નહીં",
  O: "શાળા ચાલુ • હાજરી નહીં"
};

const ATT_COLORS = {
  P: "#dcfce7",
  A: "#fee2e2",
  S: "#dbeafe",
  H: "#fef08a",
  L: "#fef08a",
  V: "#ede9fe",
  R: "#fed7aa",
  O: "#ffedd5",
  "?": "#f1f5f9"
};

let attProSub = "monthly"; // "monthly" | "calendar" | "excel"
let attProMonth = todayISO().slice(0, 7); // "YYYY-MM"

function getMonthDates(ym) {
  const [y, m] = ym.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const out = [];
  for (let d = 1; d <= daysInMonth; d++) {
    out.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  return out;
}

function getDefaultDayType(iso) {
  const dt = new Date(iso + "T12:00:00Z");
  return dt.getUTCDay() === 0 ? "S" : "W";
}

function getEffectiveDayType(iso) {
  return appData.attendance[iso]?.type || getDefaultDayType(iso);
}

function getStudentMarkOnDate(student, iso) {
  const rec = appData.attendance[iso];
  const type = getEffectiveDayType(iso);
  if (type !== "W") return type;
  if (!rec) return iso <= todayISO() ? "?" : "";
  if (Array.isArray(rec.absentRolls)) {
    return rec.absentRolls.map(Number).includes(Number(student.roll)) ? "A" : "P";
  }
  if (rec[student.id] === "A") return "A";
  if (rec[student.id] === "P") return "P";
  return "?";
}

function getRecordedWorkingDates(allDates) {
  const today = todayISO();
  return allDates.filter(d => d <= today && getEffectiveDayType(d) === "W" && appData.attendance[d]);
}

function getAllTrackedDates() {
  const keys = Object.keys(appData.attendance || {}).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k));
  const curMonthDates = getMonthDates(attProMonth);
  return [...new Set([...keys, ...curMonthDates])].sort();
}

function calcStudentStats(student, dates) {
  let p = 0, a = 0;
  for (const d of dates) {
    const m = getStudentMarkOnDate(student, d);
    if (m === "P") p++;
    else if (m === "A") a++;
  }
  const n = p + a;
  const pct = n ? ((100 * p) / n).toFixed(1).replace(/\.0$/, "") + "%" : "–";
  return { p, a, n, pct };
}

// --- Main Renderer for Tab 1D (માસિક & રજા) ---
function renderAttendancePro() {
  const root = document.getElementById("subView-attPro");
  if (!root) return;

  root.innerHTML = `
    <div class="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
      <div class="grid grid-cols-3 bg-slate-100 p-1 rounded-xl gap-1 w-full sm:w-auto sm:min-w-[340px]">
        <button onclick="switchAttProSub('monthly')" class="py-2 px-3 rounded-lg text-xs font-extrabold transition ${attProSub === "monthly" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600"}">
          📊 માસિક પત્રક
        </button>
        <button onclick="switchAttProSub('calendar')" class="py-2 px-3 rounded-lg text-xs font-extrabold transition ${attProSub === "calendar" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600"}">
          📅 રજા કેલેન્ડર
        </button>
        <button onclick="switchAttProSub('excel')" class="py-2 px-3 rounded-lg text-xs font-extrabold transition ${attProSub === "excel" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600"}">
          📥 Excel હાજરી
        </button>
      </div>

      <div class="flex items-center gap-2 w-full sm:w-auto justify-end">
        <label class="text-xs font-bold text-slate-600">મહિનો:</label>
        <input type="month" id="attProMonthPicker" value="${attProMonth}" onchange="onAttProMonthChange(this.value)"
          class="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-800 min-h-[38px]">
      </div>
    </div>
    <div id="attProBody" class="space-y-3.5"></div>
  `;

  if (attProSub === "monthly") renderMonthlyMatrix();
  else if (attProSub === "calendar") renderHolidayCalendar();
  else renderAttendanceExcelTab();
}

function switchAttProSub(sub) {
  attProSub = sub;
  renderAttendancePro();
}

function onAttProMonthChange(val) {
  if (!val) return;
  attProMonth = val;
  renderAttendancePro();
}

// =========================================================
// 1. MONTHLY MATRIX + A4 LANDSCAPE PDF
// =========================================================
function renderMonthlyMatrix() {
  const body = document.getElementById("attProBody");
  const students = getActiveStudents();
  const ds = get
