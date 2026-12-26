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
  const ds = getMonthDates(attProMonth);
  const yearDates = getAllTrackedDates();
  const today = todayISO();

  const past = ds.filter(d => d <= today);
  const countTypes = ks => past.filter(d => ks.includes(getEffectiveDayType(d))).length;
  const pendingDays = past.filter(d => getEffectiveDayType(d) === "W" && !appData.attendance[d]).length;
  const monthSummaryText = `કાર્યદિવસ: ${countTypes("WRO")} • રજા: ${countTypes("HL")} • રવિ: ${countTypes("S")} • વેકેશન: ${countTypes("V")} • બાકી: ${pendingDays}`;

  // Gender Breakdown
  const groups = [
    ["કુમાર", students.filter(s => studentGender(s.gender) === "કુમાર")],
    ["કન્યા", students.filter(s => studentGender(s.gender) === "કન્યા")],
    ["લિંગ બાકી", students.filter(s => !studentGender(s.gender))],
    ["કુલ", students]
  ].filter(([lbl, arr]) => lbl !== "લિંગ બાકી" || arr.length).map(([lbl, arr]) => {
    let p = 0, a = 0;
    arr.forEach(s => { const st = calcStudentStats(s, ds); p += st.p; a += st.a; });
    const pct = (p + a) ? ((100 * p) / (p + a)).toFixed(1).replace(/\.0$/, "") + "%" : "–";
    return `${lbl} (${arr.length}): P ${p} | A ${a} | ${pct}`;
  });

  const headHtml = `
    <tr>
      <th class="sticky left-0 z-20 bg-indigo-900 text-white px-2.5 py-2 text-left min-w-[140px]">રોલ · નામ</th>
      ${ds.map(d => `<th class="bg-indigo-900 text-white px-1.5 py-2 text-center min-w-[26px]">${d.slice(-2)}</th>`).join("")}
      <th class="bg-emerald-800 text-white px-2 py-2">P</th>
      <th class="bg-rose-800 text-white px-2 py-2">A</th>
      <th class="bg-slate-800 text-white px-2 py-2">N</th>
      <th class="bg-indigo-800 text-white px-2 py-2">%</th>
      <th class="bg-slate-700 text-white px-2 py-2">Yr %</th>
    </tr>`;

  const rowsHtml = students.length ? students.map(s => {
    const ms = calcStudentStats(s, ds);
    const ys = calcStudentStats(s, yearDates);
    return `
      <tr class="border-b border-slate-200">
        <td class="sticky left-0 z-10 bg-white px-2.5 py-1.5 font-bold text-slate-800 border-r border-slate-200 truncate max-w-[160px]">${s.roll}. ${s.name}</td>
        ${ds.map(d => {
          const v = getStudentMarkOnDate(s, d);
          const bg = ATT_COLORS[v] || "#ffffff";
          const title = `${formatDDMMYYYY(d)} • ${appData.attendance[d]?.note || ATT_TYPES[getEffectiveDayType(d)] || ""}`;
          return `<td title="${title}" style="background:${bg}" class="px-1 py-1.5 text-center font-bold border-r border-slate-100">${v}</td>`;
        }).join("")}
        <td class="px-2 py-1.5 text-center font-extrabold text-emerald-700 bg-emerald-50/60">${ms.p}</td>
        <td class="px-2 py-1.5 text-center font-extrabold text-rose-700 bg-rose-50/60">${ms.a}</td>
        <td class="px-2 py-1.5 text-center font-bold">${ms.n}</td>
        <td class="px-2 py-1.5 text-center font-extrabold text-indigo-800">${ms.pct}</td>
        <td class="px-2 py-1.5 text-center font-bold text-slate-700">${ys.pct}</td>
      </tr>`;
  }).join("") : `<tr><td colspan="${ds.length + 6}" class="p-6 text-center text-slate-500">પહેલા વિદ્યાર્થી યાદીમાં વિદ્યાર્થી ઉમેરો.</td></tr>`;

  body.innerHTML = `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-xs font-extrabold text-indigo-900">${monthSummaryText}</p>
        <button onclick="downloadMonthlyAttendancePDF()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-xs active:scale-95 min-h-[40px]">
          🖨️ A4 PDF ડાઉનલોડ
        </button>
      </div>

      <div class="overflow-x-auto max-h-[62vh] rounded-xl border border-slate-200">
        <table class="w-full text-[11px] border-collapse whitespace-nowrap">
          <thead class="sticky top-0 z-10">${headHtml}</thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>

      <div class="text-[11px] font-bold text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-200 space-y-1">
        <p>${groups.join(" &nbsp;|&nbsp; ")}</p>
        <p class="text-[10px] text-slate-500">P હાજર • A ગેરહાજર • S રવિ • H/L રજા • V વેકેશન • R વરસાદ • O હાજરી નહીં • ? બાકી</p>
      </div>
    </div>
  `;
}

async function downloadMonthlyAttendancePDF() {
  const students = getActiveStudents();
  if (!students.length) { showToast("કોઈ વિદ્યાર્થી નથી!", "⚠️"); return; }
  showToast("A4 PDF તૈયાર થઈ રહ્યું છે...", "⏳");

  const ds = getMonthDates(attProMonth);
  const yearDates = getAllTrackedDates();
  const today = todayISO();
  const past = ds.filter(d => d <= today);
  const countTypes = ks => past.filter(d => ks.includes(getEffectiveDayType(d))).length;
  const summaryLine = `Working: ${countTypes("WRO")}  |  Holiday: ${countTypes("HL")}  |  Sunday: ${countTypes("S")}  |  Vacation: ${countTypes("V")}`;

  const headerRow = ["Roll & Name", ...ds.map(d => d.slice(-2)), "P", "A", "N", "%", "Yr %"];
  const dataRows = students.map(s => {
    const ms = calcStudentStats(s, ds);
    const ys = calcStudentStats(s, yearDates);
    return [`${s.roll}. ${s.name}`, ...ds.map(d => getStudentMarkOnDate(s, d)), String(ms.p), String(ms.a), String(ms.n), ms.pct, ys.pct];
  });

  const perPage = 24;
  const pageCount = Math.max(1, Math.ceil(dataRows.length / perPage));
  const images = [];

  for (let p = 0; p < pageCount; p++) {
    const canvas = document.createElement("canvas");
    canvas.width = 2526;
    canvas.height = 1785;
    const c = canvas.getContext("2d");
    c.scale(3, 3);
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, 842, 595);

    const drawText = (txt, x, y, w, size = 9.5, align = "left", color = "#0f172a", bold = false) => {
      c.fillStyle = color;
      c.font = `${bold ? "bold " : ""}${size}px "Noto Sans Gujarati", sans-serif`;
      c.textAlign = align;
      c.fillText(String(txt), x, y, w);
    };

    const t = appData.teacher;
    drawText(t.school || "Kavyam Educational World", 16, 24, 620, 14, "left", "#1e1b4b", true);
    drawText(`Monthly Attendance • ${attProMonth}`, 826, 24, 190, 11, "right", "#3730a3", true);
    drawText(`${t.name || ""}  •  Std ${t.std}-${t.div} (${t.stream})  •  Year: ${t.year}`, 16, 40, 810, 10, "left", "#334155");
    drawText(summaryLine, 16, 54, 810, 9.5, "left", "#475569");

    const slice = [headerRow, ...dataRows.slice(p * perPage, (p + 1) * perPage)];
    slice.forEach((row, rIdx) => {
      let x = 16;
      const y = 64 + rIdx * 17.5;
      row.forEach((val, j) => {
        const w = j === 0 ? 150 : j <= ds.length ? 495 / ds.length : (j === ds.length + 4 || j === ds.length + 5 ? 37 : 23);
        c.fillStyle = rIdx === 0 ? "#1e1b4b" : (ATT_COLORS[val] || (rIdx % 2 ? "#f8fafc" : "#ffffff"));
        c.fillRect(x, y, w, 17.5);
        c.lineWidth = 0.4;
        c.strokeStyle = "#cbd5e1";
        c.strokeRect(x, y, w, 17.5);
        drawText(val, x + (j ? w / 2 : 3), y + 12, w - 4, j === 0 ? 8.2 : 8, j ? "center" : "left", rIdx === 0 ? "#ffffff" : "#0f172a", rIdx === 0 || j === 0);
        x += w;
      });
    });

    drawText("Class Teacher: _____________________", 16, 546, 300, 9.5, "left", "#0f172a");
    drawText("Principal: _____________________", 826, 546, 300, 9.5, "right", "#0f172a");

    // Branded Footer
    c.fillStyle = "#4338ca";
    c.fillRect(16, 560, 810, 1.5);
    drawText("By: Manish Sir | PDF created with Kavyam Educational World", 16, 576, 620, 9.5, "left", "#312e81", true);
    drawText(`Page ${p + 1} / ${pageCount}`, 826, 576, 150, 9.5, "right", "#475569", true);

    images.push(atob(canvas.toDataURL("image/jpeg", 0.94).split(",")[1]));
    canvas.width = 0;
  }

  // Build Pure PDF Binary
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  const addObj = v => { offsets.push(pdf.length); pdf += `${offsets.length - 1} 0 obj\n${v}\nendobj\n`; };
  addObj("<< /Type /Catalog /Pages 2 0 R >>");
  addObj(`<< /Type /Pages /Count ${pageCount} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`);
  images.forEach((img, i) => {
    const id = 3 + i * 3;
    const cmd = "q 842 0 0 595 0 0 cm /Pic Do Q";
    addObj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Pic ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    addObj(`<< /Type /XObject /Subtype /Image /Width 2526 /Height 1785 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n${img}\nendstream`);
    addObj(`<< /Length ${cmd.length} >>\nstream\n${cmd}\nendstream`);
  });
  const start = pdf.length;
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n` + offsets.slice(1).map(n => String(n).padStart(10, "0") + " 00000 n \n").join("");
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  a.download = `Attendance-${appData.teacher.std}-${appData.teacher.div}-${attProMonth}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  showToast("A4 PDF ડાઉનલોડ થઈ ગયું!", "✅");
}

// =========================================================
// 2. HOLIDAY CALENDAR (W / S / H / L / V / R / O)
// =========================================================
let calSelectedDate = "";

function renderHolidayCalendar() {
  const body = document.getElementById("attProBody");
  const ds = getMonthDates(attProMonth);
  if (!calSelectedDate || !calSelectedDate.startsWith(attProMonth)) calSelectedDate = ds[0];

  const firstWeekday = new Date(ds[0] + "T12:00:00Z").getUTCDay();
  const blanks = Array(firstWeekday).fill("<div></div>").join("");

  const cells = ds.map(d => {
    const k = getEffectiveDayType(d);
    const bg = ATT_COLORS[k] || "#ecfdf5";
    const isSel = d === calSelectedDate;
    const hasNote = appData.attendance[d]?.note ? "•" : "";
    return `
      <button type="button" onclick="selectCalendarDate('${d}')" style="background:${bg}"
        class="p-2 rounded-xl text-center transition border-2 ${isSel ? "border-indigo-700 scale-[1.03] shadow-sm" : "border-transparent"}">
        <div class="text-xs font-extrabold text-slate-800">${d.slice(-2)}</div>
        <div class="text-[10px] font-bold text-slate-600">${k}${hasNote}</div>
      </button>`;
  }).join("");

  const curType = getEffectiveDayType(calSelectedDate);
  const curNote = appData.attendance[calSelectedDate]?.note || "";

  body.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div class="lg:col-span-7 bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5">
        <div class="grid grid-cols-7 gap-1.5 text-center text-[11px] font-extrabold text-slate-500">
          <div>રવિ</div><div>સોમ</div><div>મંગળ</div><div>બુધ</div><div>ગુરુ</div><div>શુક્ર</div><div>શનિ</div>
        </div>
        <div class="grid grid-cols-7 gap-1.5">${blanks}${cells}</div>
      </div>

      <div class="lg:col-span-5 bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        <h3 class="text-xs font-extrabold text-indigo-900">📅 પસંદ કરેલી તારીખ: ${formatDDMMYYYY(calSelectedDate)}</h3>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">દિવસનો પ્રકાર</label>
          <select id="calTypeSel" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
            ${Object.entries(ATT_TYPES).map(([k, v]) => `<option value="${k}" ${k === curType ? "selected" : ""}>${k} • ${v}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">છેલ્લી તારીખ (વેકેશન/લાંબી રજા માટે)</label>
          <input type="date" id="calEndDate" value="${calSelectedDate}" min="${calSelectedDate}" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
        </div>
        <div>
          <label class="block text-[11px] font-bold text-slate-600 mb-1">રજાનું નામ / નોંધ</label>
          <input type="text" id="calNoteInp" value="${curNote.replace(/"/g, "&quot;")}" maxlength="100" placeholder="દા.ત. દિવાળી વેકેશન, જાહેર રજા" class="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold min-h-[42px]">
        </div>
        <button onclick="saveCalendarRange()" class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold active:scale-95 min-h-[44px]">
          💾 કેલેન્ડર Drive માં સાચવો
        </button>
        <p class="text-[10px] text-slate-500">નોંધ: રવિવાર મૂળભૂત રીતે S રહે છે. રવિવારે શાળા ચાલુ હોય તો W પસંદ કરો.</p>
      </div>
    </div>
  `;
}

function selectCalendarDate(iso) {
  calSelectedDate = iso;
  renderHolidayCalendar();
}

async function saveCalendarRange() {
  const start = calSelectedDate;
  const end = document.getElementById("calEndDate").value || start;
  const type = document.getElementById("calTypeSel").value;
  const note = document.getElementById("calNoteInp").value.trim();

  if (end < start) { showToast("છેલ્લી તારીખ શરૂઆત કરતાં પહેલાંની છે!", "⚠️"); return; }

  let count = 0;
  for (let t = Date.parse(start + "T12:00:00Z"); t <= Date.parse(end + "T12:00:00Z") && count < 120; t += 86400000) {
    const iso = new Date(t).toISOString().slice(0, 10);
    const existing = appData.attendance[iso];
    if (type === "W") {
      appData.attendance[iso] = { type: "W", note, absentRolls: existing?.absentRolls || [] };
    } else {
      appData.attendance[iso] = { type, note, absentRolls: [] };
    }
    count++;
  }
  renderHolidayCalendar();
  await syncWithDrive(true);
  showToast(`${count} દિવસનું કેલેન્ડર સાચવાઈ ગયું!`, "✅");
}

// =========================================================
// 3. EXCEL ATTENDANCE TEMPLATE & BULK IMPORT
// =========================================================
function renderAttendanceExcelTab() {
  const body = document.getElementById("attProBody");
  body.innerHTML = `
    <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3.5 max-w-2xl">
      <h3 class="text-sm font-extrabold text-indigo-900">📥 Excel હાજરી Import / Export (${attProMonth})</h3>
      <p class="text-xs text-slate-600 leading-relaxed">
        ૧. પહેલાં <b>Download Template</b> દબાવીને આ મહિનાની Excel ફાઇલ મેળવો.<br>
        ૨. કાર્યદિવસ (W) માં દરેક વિદ્યાર્થી સામે <b>P</b> અથવા <b>AB</b> લખો (રજા માટે Row 3 માં કોડ બદલી શકાય).<br>
        ૩. ભરેલી <code>.xlsx</code> ફાઇલ નીચેથી અપલોડ કરીને સીધી Drive માં સેવ કરો.
      </p>

      <button onclick="downloadAttendanceExcel()" class="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold active:scale-95 min-h-[44px]">
        ⬇️ ${attProMonth} Excel Template ડાઉનલોડ કરો
      </button>

      <div class="pt-3 border-t border-slate-100 space-y-2.5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input type="file" id="attExcelFile" accept=".xlsx" class="rounded-xl border border-slate-300 bg-slate-50 p-2 text-xs">
          <select id="attExcelPolicy" class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold min-h-[42px]">
            <option value="replace">જૂની હાજરી બદલો (Replace)</option>
            <option value="skip">ભરેલી તારીખ છોડી દો (Skip Existing)</option>
          </select>
        </div>
        <button onclick="importAttendanceExcel()" class="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold active:scale-95 min-h-[44px]">
          ⬆️ Excel હાજરી Import & Save કરો
        </button>
      </div>
    </div>
  `;
}

async function downloadAttendanceExcel() {
  try {
    const students = getActiveStudents();
    if (!students.length) throw new Error("પહેલા વિદ્યાર્થી યાદીમાં વિદ્યાર્થી ઉમેરો.");
    showToast("હાજરી Excel તૈયાર થઈ રહી છે...", "⏳");

    const wb = await loadExcelJS();
    const ds = getMonthDates(attProMonth);
    const sh = wb.addWorksheet(attProMonth, { views: [{ state: "frozen", xSplit: 3, ySplit: 3 }] });

    sh.addRow(["Kavyam Attendance", `${appData.teacher.std}-${appData.teacher.div}`, attProMonth, "W=Working", "Use P or AB"]);
    sh.addRow(["Roll", "GR", "Name", ...ds.map(portalDay)]);
    sh.addRow(["", "", "Day Type", ...ds.map(getEffectiveDayType)]);

    sh.getColumn(1).width = 9;
    sh.getColumn(2).width = 12;
    sh.getColumn(3).width = 28;

    students.forEach(s => {
      sh.addRow([
        String(s.roll),
        String(s.grNo || ""),
        s.name,
        ...ds.map(d => {
          const m = getStudentMarkOnDate(s, d);
          return m === "A" ? "AB" : (getEffectiveDayType(d) === "W" ? "P" : "");
        })
      ]);
    });

    for (let r = 1; r <= 3; r++) {
      sh.getRow(r).eachCell(c => {
        c.font = { bold: true, color: { argb: r === 3 ? "FF1E1B4B" : "FFFFFFFF" } };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: r === 3 ? "FFE0E7FF" : "FF1E1B4B" } };
      });
    }

    ds.forEach((_, j) => {
      sh.getColumn(j + 4).width = 12;
      sh.getCell(3, j + 4).dataValidation = { type: "list", formulae: ['"W,S,H,L,V,R,O"'] };
      for (let i = 0; i < students.length; i++) {
        sh.getCell(i + 4, j + 4).dataValidation = { type: "list", formulae: ['"P,AB"'] };
        sh.getCell(i + 4, j + 4).alignment = { horizontal: "center" };
      }
    });

    const buf = await wb.xlsx.writeBuffer();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    a.download = `Attendance-${appData.teacher.std}-${appData.teacher.div}-${attProMonth}.xlsx`;
    a.click();
    showToast("હાજરી Template ડાઉનલોડ થઈ ગયું!", "✅");
  } catch (err) {
    showToast(err.message, "❌");
  }
}

async function importAttendanceExcel() {
  try {
    const file = document.getElementById("attExcelFile").files[0];
    if (!file) throw new Error("પહેલા .xlsx ફાઇલ પસંદ કરો.");
    const policy = document.getElementById("attExcelPolicy").value;
    showToast("Excel હાજરી વાંચી રહ્યા છીએ...", "⏳");

    const wb = await loadExcelJS();
    await wb.xlsx.load(await file.arrayBuffer());
    const sh = wb.getWorksheet(attProMonth) || wb.worksheets[0];
    if (!sh) throw new Error("યોગ્ય શીટ મળી નથી.");

    const today = todayISO();
    const dateCols = [];
    for (let c = 4; c <= sh.columnCount; c++) {
      let val = sh.getCell(2, c).value;
      if (val instanceof Date) val = val.toISOString().slice(0, 10);
      const iso = portalISO(val);
      if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) dateCols.push({ col: c, iso });
    }
    if (!dateCols.length) throw new Error("Row 2 માં તારીખ (DD-MM-YYYY) મળી નથી.");

    let updatedDays = 0;
    dateCols.forEach(({ col, iso }) => {
      if (iso > today) return;
      if (policy === "skip" && appData.attendance[iso]) return;
      const dayType = String(sh.getCell(3, col).value ?? "W").trim().toUpperCase();
      if (!ATT_TYPES[dayType]) return;

      if (dayType !== "W") {
        appData.attendance[iso] = { type: dayType, note: "Excel", absentRolls: [] };
        updatedDays++;
        return;
      }

      const absentRolls = [];
      let hasAny = false;
      for (let r = 4; r <= sh.rowCount; r++) {
        const roll = parseInt(String(sh.getCell(r, 1).value ?? "").trim(), 10);
        if (!roll) continue;
        const mark = String(sh.getCell(r, col).value ?? "").trim().toUpperCase();
        if (mark === "A" || mark === "AB") { absentRolls.push(roll); hasAny = true; }
        else if (mark === "P") { hasAny = true; }
      }
      if (hasAny) {
        appData.attendance[iso] = { type: "W", note: "Excel", absentRolls: absentRolls.sort((a, b) => a - b) };
        updatedDays++;
      }
    });

    if (!updatedDays) throw new Error("કોઈ નવો દિવસ અપડેટ થયો નથી.");
    document.getElementById("attExcelFile").value = "";
    renderAllViews();
    attProSub = "monthly";
    renderAttendancePro();
    await syncWithDrive(true);
    showToast(`${updatedDays} દિવસની હાજરી Excel માંથી સેવ થઈ ગઈ!`, "✅");
  } catch (err) {
    showToast(err.message, "❌");
  }
}
