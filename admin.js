// admin.js — Kavyam Educational World Admin Panel (Only for kavyameducationalworld@gmail.com)

const ADMIN_EMAIL = "kavyameducationalworld@gmail.com";
let adminData = null;
let adminSubTab = "schools"; // "schools" | "teachers" | "today" | "notices"
let adminSearch = "";
let adminSchoolFilter = "";

function isAdminUser() {
  return String(googleUser?.email || "").trim().toLowerCase() === ADMIN_EMAIL;
}

function initAdminPortal() {
  const existingSide = document.getElementById("sideBtn-admin");
  const existingHdr = document.getElementById("hdrAdminBtn");
  if (existingSide) existingSide.remove();
  if (existingHdr) existingHdr.remove();

  if (!isAdminUser()) return;

  // 1. Add Admin section inside <main>
  const mainEl = document.querySelector("#appShell main");
  if (mainEl && !document.getElementById("view-admin")) {
    const sec = document.createElement("section");
    sec.id = "view-admin";
    sec.className = "tab-view hidden space-y-4";
    mainEl.prepend(sec);
  }

  // 2. Add Desktop Sidebar Button
  const sideNav = document.querySelector("#appShell aside nav");
  if (sideNav) {
    const btn = document.createElement("button");
    btn.id = "sideBtn-admin";
    btn.className = "side-nav-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-extrabold bg-amber-400 text-indigo-950 shadow-sm transition";
    btn.innerHTML = `<span>👑</span><span>Admin Panel</span>`;
    btn.onclick = () => openAdminPanel();
    sideNav.prepend(btn);
  }

  // 3. Add Compact Header Button (Mobile + Desktop quick switch)
  const syncPill = document.getElementById("driveSyncPill");
  if (syncPill && syncPill.parentElement) {
    const hBtn = document.createElement("button");
    hBtn.id = "hdrAdminBtn";
    hBtn.className = "flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-400 text-indigo-950 text-[11px] lg:text-xs font-extrabold shadow-xs active:scale-95 min-h-[36px]";
    hBtn.textContent = "👑 Admin";
    hBtn.onclick = () => openAdminPanel();
    syncPill.parentElement.prepend(hBtn);
  }

  // 4. Open Admin Panel by default for kavyameducationalworld@gmail.com
  openAdminPanel();
}

async function openAdminPanel(forceRefresh = false) {
  if (!isAdminUser()) return;

  document.querySelectorAll(".tab-view").forEach(v => v.classList.add("hidden"));
  const adminSec = document.getElementById("view-admin");
  if (adminSec) adminSec.classList.remove("hidden");

  // Highlight Sidebar
  document.querySelectorAll(".side-nav-btn").forEach(b => {
    b.className = "side-nav-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-indigo-200 hover:bg-white/10 transition";
  });
  const sideAdmin = document.getElementById("sideBtn-admin");
  if (sideAdmin) {
    sideAdmin.className = "side-nav-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-extrabold bg-amber-400 text-indigo-950 shadow-sm transition";
  }

  if (!adminData || forceRefresh) {
    adminSec.innerHTML = `<div class="bg-white rounded-2xl p-6 text-center text-xs font-bold text-indigo-800 border border-slate-200">⏳ Master Sheet માંથી Admin ડેટા લોડ થઈ રહ્યો છે...</div>`;
    try {
      const url = `${MASTER_API_URL}?action=adminSummary&email=${encodeURIComponent(ADMIN_EMAIL)}`;
      const res = await fetch(url);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Admin ડેટા લોડ થઈ શક્યો નથી.");
      adminData = json;
    } catch (err) {
      adminSec.innerHTML = `
        <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-xs text-rose-800 space-y-2">
          <p class="font-extrabold">❌ Admin ડેટા લોડ કરવામાં ભૂલ: ${err.message}</p>
          <p>ખાતરી કરો કે Apps Script માં નવું Code.gs મૂકીને <b>New version</b> Deploy કર્યું છે.</p>
          <button onclick="openAdminPanel(true)" class="px-4 py-2 rounded-xl bg-indigo-600 text-white font-extrabold">↻ ફરી પ્રયાસ કરો</button>
        </div>`;
      return;
    }
  }
  renderAdminPanel();
}

function renderAdminPanel() {
  const sec = document.getElementById("view-admin");
  if (!sec || !adminData) return;

  const teachers = adminData.teachers || [];
  const schools = adminData.schools || [];
  const notices = adminData.notices || [];
  const activeCount = teachers.filter(t => t.status === "Active").length;
  const todayCount = teachers.filter(t => (t.lastLogin || "").startsWith(adminData.today)).length;

  sec.innerHTML = `
    <!-- Admin Header Banner -->
    <div class="bg-gradient-to-r from-indigo-950 via-indigo-900 to-slate-900 text-white rounded-2xl p-4 md:p-5 shadow-md flex flex-wrap items-center justify-between gap-3">
      <div>
        <span class="inline-block px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-extrabold border border-amber-300/30">👑 ADMIN DASHBOARD</span>
        <h2 class="text-base md:text-lg font-extrabold mt-1">કાવ્યમ એજ્યુકેશનલ વર્લ્ડ — સંચાલન પેનલ</h2>
        <p class="text-[11px] text-indigo-200">${ADMIN_EMAIL} • તારીખ: ${adminData.today}</p>
      </div>
      <div class="flex items-center gap-2">
        <button onclick="openAdminPanel(true)" class="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-extrabold border border-white/20">↻ Refresh</button>
        <button onclick="switchMainTab('register')" class="px-3.5 py-2 rounded-xl bg-amber-400 text-indigo-950 text-xs font-extrabold">📋 શિક્ષક પોર્ટલ</button>
      </div>
    </div>

    <!-- 4 Stat Cards -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div class="bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-indigo-600 shadow-xs">
        <p class="text-[11px] font-bold text-slate-500">કુલ શાળાઓ</p>
        <p class="text-2xl font-extrabold text-indigo-900 mt-1">${schools.length}</p>
      </div>
      <div class="bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-sky-500 shadow-xs">
        <p class="text-[11px] font-bold text-slate-500">કુલ શિક્ષકો</p>
        <p class="text-2xl font-extrabold text-sky-900 mt-1">${teachers.length}</p>
      </div>
      <div class="bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-emerald-500 shadow-xs">
        <p class="text-[11px] font-bold text-slate-500">સક્રિય ખાતાં</p>
        <p class="text-2xl font-extrabold text-emerald-700 mt-1">${activeCount}</p>
      </div>
      <div class="bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-amber-500 shadow-xs">
        <p class="text-[11px] font-bold text-slate-500">આજના લૉગિન</p>
        <p class="text-2xl font-extrabold text-amber-700 mt-1">${todayCount}</p>
      </div>
    </div>

    <!-- Navigation Tabs -->
    <div class="max-w-2xl grid grid-cols-2 sm:grid-cols-4 bg-slate-200/80 p-1 rounded-2xl gap-1">
      <button onclick="adminSubTab='schools';adminSchoolFilter='';renderAdminPanel()" class="py-2 px-2 rounded-xl text-xs font-extrabold ${adminSubTab === "schools" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">🏫 શાળાઓ</button>
      <button onclick="adminSubTab='teachers';renderAdminPanel()" class="py-2 px-2 rounded-xl text-xs font-extrabold ${adminSubTab === "teachers" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">👩‍🏫 શિક્ષકો</button>
      <button onclick="adminSubTab='today';renderAdminPanel()" class="py-2 px-2 rounded-xl text-xs font-extrabold ${adminSubTab === "today" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">⚡ આજના લૉગિન</button>
      <button onclick="adminSubTab='notices';renderAdminPanel()" class="py-2 px-2 rounded-xl text-xs font-extrabold ${adminSubTab === "notices" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">📢 નોટિસ બોર્ડ</button>
    </div>

    <div id="adminSubBody" class="space-y-3"></div>
  `;

  if (adminSubTab === "notices") renderAdminNoticesTab(notices, schools);
  else renderAdminListTab(schools, teachers);
}

function renderAdminListTab(schools, teachers) {
  const box = document.getElementById("adminSubBody");
  const isSchool = adminSubTab === "schools";
  const q = adminSearch.trim().toLowerCase();

  let list = isSchool ? schools : teachers.filter(t => {
    if (adminSchoolFilter && (t.udise || t.school) !== adminSchoolFilter) return false;
    if (adminSubTab === "today" && !(t.lastLogin || "").startsWith(adminData.today)) return false;
    return true;
  });

  if (q) {
    list = list.filter(item => Object.values(item).join(" ").toLowerCase().includes(q));
  }

  box.innerHTML = `
    <div class="flex flex-wrap items-center gap-2">
      <input type="search" value="${adminSearch.replace(/"/g, "&quot;")}" oninput="adminSearch=this.value;renderAdminListTab(adminData.schools,adminData.teachers)"
        placeholder="🔍 શાળા, UDISE, શિક્ષકનું નામ અથવા ઈમેલ શોધો..."
        class="flex-1 min-w-[220px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold min-h-[42px]">
      ${adminSchoolFilter ? `<button onclick="adminSchoolFilter='';renderAdminPanel()" class="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold">✕ ફિલ્ટર દૂર કરો</button>` : ""}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      ${!list.length ? `<div class="md:col-span-2 bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300">કોઈ નોંધ મળી નથી.</div>` :
        isSchool ? list.map(s => `
          <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2">
            <div class="flex items-start justify-between gap-2">
              <p class="text-sm font-extrabold text-indigo-950">${s.name}</p>
              <span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">UDISE: ${s.udise}</span>
            </div>
            <p class="text-xs font-bold text-slate-600">શિક્ષકો: ${s.total} • સક્રિય: ${s.active} • આજે લૉગિન: ${s.today}</p>
            <p class="text-[11px] text-slate-400">છેલ્લું લૉગિન: ${s.lastLogin || "–"}</p>
            <button onclick="adminSchoolFilter='${(s.udise !== "-" ? s.udise : s.name).replace(/'/g, "\\'")}';adminSubTab='teachers';renderAdminPanel()"
              class="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-extrabold">
              👩‍🏫 આ શાળાના શિક્ષકો જુઓ
            </button>
          </div>`).join("")
        : list.map(t => {
          const isSelf = t.email === ADMIN_EMAIL;
          const isAct = t.status === "Active";
          return `
            <div class="bg-white rounded-2xl p-4 border ${isAct ? "border-slate-200" : "border-rose-300 bg-rose-50/40"} shadow-xs space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm font-extrabold text-slate-800">${t.name || "નામ બાકી"}</p>
                <span class="shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full ${isAct ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}">${t.status}</span>
              </div>
              <p class="text-xs font-bold text-indigo-700 break-all">${t.email}</p>
              <p class="text-xs text-slate-600">${t.school || "-"} (${t.udise || "-"})</p>
              <p class="text-[11px] font-semibold text-slate-500">ધો. ${t.std || "-"}-${t.div || "-"} • ${t.role || "-"} • 📱 ${t.mobile || "-"}</p>
              <p class="text-[10px] text-slate-400">છેલ્લું લૉગિન: ${t.lastLogin || "–"}</p>
              ${!isSelf ? `
                <button onclick="adminToggleTeacherStatus('${t.email}','${isAct ? "Suspended" : "Active"}')"
                  class="mt-1 w-full py-2 rounded-xl text-xs font-extrabold ${isAct ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-emerald-600 text-white"}">
                  ${isAct ? "⏸️ Suspend કરો" : "✅ ફરી સક્રિય કરો"}
                </button>` : `<span class="inline-block text-[10px] font-extrabold text-amber-700">👑 Admin ખાતું</span>`}
            </div>`;
        }).join("")}
    </div>
  `;
}

function renderAdminNoticesTab(notices, schools) {
  const box = document.getElementById("adminSubBody");
  box.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div class="lg:col-span-5 bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        <h3 class="text-xs font-extrabold text-indigo-900">📢 નવી સૂચના પ્રકાશિત કરો</h3>
        <select id="adminNoticeDest" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold min-h-[42px]">
          <option value="ALL">બધી શાળાઓ (ALL)</option>
          ${schools.filter(s => s.udise && s.udise !== "-").map(s => `<option value="${s.udise}">${s.name} (${s.udise})</option>`).join("")}
        </select>
        <textarea id="adminNoticeText" rows="4" maxlength="800" placeholder="શિક્ષકો માટે સૂચના લખો..." class="w-full rounded-xl border border-slate-300 p-3 text-xs font-semibold"></textarea>
        <button onclick="adminPostNotice()" class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold min-h-[44px]">
          📤 નોટિસ પ્રકાશિત કરો
        </button>
      </div>

      <div class="lg:col-span-7 space-y-2.5">
        <h3 class="text-xs font-extrabold text-slate-600 px-1">અગાઉની નોટિસ (${notices.length})</h3>
        ${!notices.length ? `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300">હાલ કોઈ નોટિસ નથી.</div>` :
          notices.map(n => `
            <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-extrabold text-indigo-800">${n.dest === "ALL" ? "🌐 બધી શાળાઓ" : "🏫 UDISE: " + n.dest}</span>
                <span class="text-[10px] text-slate-400">${n.time}</span>
              </div>
              <p class="text-xs text-slate-700 whitespace-pre-wrap">${n.body}</p>
              <button onclick="adminDeleteNotice('${n.id}')" class="text-[11px] font-bold text-rose-600 hover:underline pt-1">🗑️ નોટિસ કાઢો</button>
            </div>`).join("")}
      </div>
    </div>
  `;
}

async function adminToggleTeacherStatus(targetEmail, nextStatus) {
  if (!confirm(`${targetEmail} ને ${nextStatus} કરવું છે?`)) return;
  showToast("અપડેટ થઈ રહ્યું છે...", "⏳");
  await fetch(MASTER_API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "toggleStatus", adminEmail: ADMIN_EMAIL, targetEmail, status: nextStatus })
  });
  setTimeout(() => openAdminPanel(true), 1200);
}

async function adminPostNotice() {
  const dest = document.getElementById("adminNoticeDest").value;
  const body = document.getElementById("adminNoticeText").value.trim();
  if (!body) { showToast("પહેલા સૂચના લખો", "⚠️"); return; }
  showToast("નોટિસ પ્રકાશિત થઈ રહી છે...", "⏳");
  await fetch(MASTER_API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "postNotice", adminEmail: ADMIN_EMAIL, dest, body })
  });
  document.getElementById("adminNoticeText").value = "";
  setTimeout(() => openAdminPanel(true), 1200);
}

async function adminDeleteNotice(noticeId) {
  if (!confirm("આ નોટિસ કાઢી નાખવી છે?")) return;
  showToast("નોટિસ દૂર થઈ રહી છે...", "⏳");
  await fetch(MASTER_API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "deleteNotice", adminEmail: ADMIN_EMAIL, noticeId })
  });
  setTimeout(() => openAdminPanel(true), 1200);
}
