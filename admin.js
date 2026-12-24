// admin.js — Kavyam Educational World (Admin-Only Mode for kavyameducationalworld@gmail.com)

const ADMIN_EMAIL = "kavyameducationalworld@gmail.com";
let adminData = null;
let adminSubTab = "schools"; // "schools" | "teachers" | "today" | "notices"
let adminRoleFilter = "ALL"; // "ALL" | "class" | "subject"
let adminSearch = "";
let adminSchoolFilter = "";

function isAdminUser() {
  return String(googleUser?.email || "").trim().toLowerCase() === ADMIN_EMAIL;
}

function isClassTeacherRole(role) {
  const r = String(role || "").toLowerCase();
  return !r || r.includes("class") || r.includes("વર્ગ");
}

function isSubjectTeacherRole(role) {
  const r = String(role || "").toLowerCase();
  return r.includes("subject") || r.includes("વિષય");
}

function hideAllTeacherViewsForAdmin() {
  ["view-register", "view-marksheet", "view-paper", "view-more"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add("hidden");
      el.style.display = "none";
    }
  });
}

function initAdminPortal() {
  const teacherSideBtns = ["sideBtn-register", "sideBtn-marksheet", "sideBtn-paper", "sideBtn-more"];
  const mobileBottomNav = document.querySelector("#appShell > nav");
  const drivePill = document.getElementById("driveSyncPill");
  const existingAdminSide = document.getElementById("adminSideNavWrap");
  const existingAdminBottom = document.getElementById("adminBottomNav");
  const existingAdminLogout = document.getElementById("hdrAdminLogoutBtn");

  if (existingAdminSide) existingAdminSide.remove();
  if (existingAdminBottom) existingAdminBottom.remove();
  if (existingAdminLogout) existingAdminLogout.remove();

  // Normal Teacher Mode (kavyaprit@gmail.com & all other teachers)
  if (!isAdminUser()) {
    adminData = null;
    teacherSideBtns.forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.classList.remove("hidden"); el.style.display = ""; }
    });
    ["view-register", "view-marksheet", "view-paper", "view-more"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = "";
    });
    if (mobileBottomNav) { mobileBottomNav.classList.remove("hidden"); mobileBottomNav.style.display = ""; }
    if (drivePill) { drivePill.classList.remove("hidden"); drivePill.style.display = ""; }
    const admSec = document.getElementById("view-admin");
    if (admSec) { admSec.classList.add("hidden"); admSec.style.display = "none"; }
    return;
  }

  // --- ADMIN-ONLY MODE (kavyameducationalworld@gmail.com) ---
  // 1. Force-hide Teacher Tabs, Bottom Nav & Drive Sync Pill
  teacherSideBtns.forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.classList.add("hidden"); el.style.display = "none"; }
  });
  if (mobileBottomNav) { mobileBottomNav.classList.add("hidden"); mobileBottomNav.style.display = "none"; }
  if (drivePill) { drivePill.classList.add("hidden"); drivePill.style.display = "none"; }
  hideAllTeacherViewsForAdmin();

  // 2. Update Header & Sidebar Footer for Admin
  const hdrLbl = document.getElementById("headerClassLabel");
  if (hdrLbl) hdrLbl.textContent = "👑 Admin Panel • કાવ્યમ એજ્યુકેશનલ વર્લ્ડ";
  const sideName = document.getElementById("sideTeacherName");
  const sideSchool = document.getElementById("sideSchoolName");
  if (sideName) sideName.textContent = "👑 Admin (Manish Sir)";
  if (sideSchool) sideSchool.textContent = ADMIN_EMAIL;

  if (drivePill && drivePill.parentElement) {
    const outBtn = document.createElement("button");
    outBtn.id = "hdrAdminLogoutBtn";
    outBtn.className = "lg:hidden px-3 py-1.5 rounded-full bg-rose-500 text-white text-xs font-extrabold active:scale-95 min-h-[36px]";
    outBtn.textContent = "લૉગઆઉટ";
    outBtn.onclick = () => logoutUser();
    drivePill.parentElement.appendChild(outBtn);
  }

  // 3. Create Admin Main Section
  const mainEl = document.querySelector("#appShell main");
  if (mainEl && !document.getElementById("view-admin")) {
    const sec = document.createElement("section");
    sec.id = "view-admin";
    sec.className = "tab-view space-y-4";
    mainEl.prepend(sec);
  }

  // 4. Desktop Admin Sidebar Menu
  const sideNav = document.querySelector("#appShell aside nav");
  if (sideNav) {
    const wrap = document.createElement("div");
    wrap.id = "adminSideNavWrap";
    wrap.className = "space-y-1.5";
    wrap.innerHTML = `
      <button type="button" onclick="setAdminTab('schools')" id="admSide-schools" class="adm-side-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-extrabold transition"><span>🏫</span><span>શાળાઓ</span></button>
      <button type="button" onclick="setAdminTab('teachers')" id="admSide-teachers" class="adm-side-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition"><span>👩‍🏫</span><span>વર્ગ & વિષય શિક્ષકો</span></button>
      <button type="button" onclick="setAdminTab('today')" id="admSide-today" class="adm-side-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition"><span>⚡</span><span>આજના લૉગિન</span></button>
      <button type="button" onclick="setAdminTab('notices')" id="admSide-notices" class="adm-side-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition"><span>📢</span><span>નોટિસ બોર્ડ</span></button>
    `;
    sideNav.prepend(wrap);
  }

  // 5. Mobile Admin Bottom Navigation Bar
  const shell = document.getElementById("appShell");
  if (shell) {
    const bNav = document.createElement("nav");
    bNav.id = "adminBottomNav";
    bNav.className = "lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]";
    bNav.innerHTML = `
      <div class="grid grid-cols-4 h-[64px]">
        <button type="button" onclick="setAdminTab('schools')" id="admBot-schools" class="adm-bot-btn flex flex-col items-center justify-center gap-0.5 text-indigo-700 font-extrabold">
          <span class="text-lg">🏫</span><span class="text-xs">શાળાઓ</span>
        </button>
        <button type="button" onclick="setAdminTab('teachers')" id="admBot-teachers" class="adm-bot-btn flex flex-col items-center justify-center gap-0.5 text-slate-500 font-semibold">
          <span class="text-lg">👩‍🏫</span><span class="text-xs">શિક્ષકો</span>
        </button>
        <button type="button" onclick="setAdminTab('today')" id="admBot-today" class="adm-bot-btn flex flex-col items-center justify-center gap-0.5 text-slate-500 font-semibold">
          <span class="text-lg">⚡</span><span class="text-xs">આજના</span>
        </button>
        <button type="button" onclick="setAdminTab('notices')" id="admBot-notices" class="adm-bot-btn flex flex-col items-center justify-center gap-0.5 text-slate-500 font-semibold">
          <span class="text-lg">📢</span><span class="text-xs">નોટિસ</span>
        </button>
      </div>
    `;
    shell.appendChild(bNav);
  }

  openAdminPanel(true);
}

function setAdminTab(tab) {
  adminSubTab = tab;
  if (tab === "schools") adminSchoolFilter = "";
  openAdminPanel(!adminData);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateAdminNavHighlight() {
  ["schools", "teachers", "today", "notices"].forEach(k => {
    const active = k === adminSubTab;
    const sBtn = document.getElementById(`admSide-${k}`);
    if (sBtn) {
      sBtn.className = active
        ? "adm-side-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-extrabold bg-amber-400 text-indigo-950 shadow-sm transition"
        : "adm-side-btn w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-indigo-200 hover:bg-white/10 transition";
    }
    const bBtn = document.getElementById(`admBot-${k}`);
    if (bBtn) {
      bBtn.className = active
        ? "adm-bot-btn flex flex-col items-center justify-center gap-0.5 text-indigo-700 font-extrabold"
        : "adm-bot-btn flex flex-col items-center justify-center gap-0.5 text-slate-500 font-semibold";
    }
  });
}

async function openAdminPanel(forceRefresh = false) {
  if (!isAdminUser()) return;

  hideAllTeacherViewsForAdmin();
  const adminSec = document.getElementById("view-admin");
  if (adminSec) {
    adminSec.classList.remove("hidden");
    adminSec.style.display = "block";
  }
  updateAdminNavHighlight();

  if (!adminData || forceRefresh) {
    if (adminSec) {
      adminSec.innerHTML = `<div class="bg-white rounded-2xl p-6 text-center text-sm font-bold text-indigo-800 border border-slate-200">⏳ Master Sheet માંથી Admin ડેટા લોડ થઈ રહ્યો છે...</div>`;
    }
    try {
      const url = `${MASTER_API_URL}?action=adminSummary&email=${encodeURIComponent(ADMIN_EMAIL)}`;
      const res = await fetch(url);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || "Admin ડેટા લોડ થઈ શક્યો નથી.");
      adminData = json;
    } catch (err) {
      if (adminSec) {
        adminSec.innerHTML = `
          <div class="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-sm text-rose-800 space-y-2.5">
            <p class="font-extrabold">❌ Admin ડેટા લોડ કરવામાં ભૂલ: ${err.message}</p>
            <button type="button" onclick="openAdminPanel(true)" class="px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-extrabold">↻ ફરી પ્રયાસ કરો</button>
          </div>`;
      }
      return;
    }
  }
  renderAdminPanel();
}

function renderAdminPanel() {
  const sec = document.getElementById("view-admin");
  if (!sec || !adminData) return;

  const allStaff = (adminData.teachers || []).filter(t => t.email !== ADMIN_EMAIL);
  const schools = adminData.schools || [];
  const notices = adminData.notices || [];
  const classCount = allStaff.filter(t => isClassTeacherRole(t.role)).length;
  const subCount = allStaff.filter(t => isSubjectTeacherRole(t.role)).length;
  const todayCount = allStaff.filter(t => (t.lastLogin || "").startsWith(adminData.today)).length;

  sec.innerHTML = `
    <div class="bg-gradient-to-r from-indigo-950 via-indigo-900 to-slate-900 text-white rounded-2xl p-4 md:p-5 shadow-md flex flex-wrap items-center justify-between gap-3">
      <div>
        <span class="inline-block px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-extrabold border border-amber-300/30">👑 ONLY ADMIN DASHBOARD</span>
        <h2 class="text-base md:text-lg font-extrabold mt-1">કાવ્યમ એજ્યુકેશનલ વર્લ્ડ — સંચાલન પેનલ</h2>
        <p class="text-xs text-indigo-200">તારીખ: ${adminData.today} • વર્ગશિક્ષક અને વિષય શિક્ષક સંચાલન</p>
      </div>
      <button type="button" onclick="openAdminPanel(true)" class="px-4 py-2 rounded-xl bg-amber-400 text-indigo-950 text-xs font-extrabold shadow-xs active:scale-95">
        ↻ Refresh
      </button>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div onclick="setAdminTab('schools')" class="cursor-pointer bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-indigo-600 shadow-xs">
        <p class="text-xs font-bold text-slate-500">કુલ શાળાઓ</p>
        <p class="text-2xl font-extrabold text-indigo-900 mt-1">${schools.length}</p>
      </div>
      <div onclick="adminRoleFilter='class';setAdminTab('teachers')" class="cursor-pointer bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-emerald-500 shadow-xs">
        <p class="text-xs font-bold text-slate-500">વર્ગશિક્ષક</p>
        <p class="text-2xl font-extrabold text-emerald-700 mt-1">${classCount}</p>
      </div>
      <div onclick="adminRoleFilter='subject';setAdminTab('teachers')" class="cursor-pointer bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-sky-500 shadow-xs">
        <p class="text-xs font-bold text-slate-500">વિષય શિક્ષક</p>
        <p class="text-2xl font-extrabold text-sky-800 mt-1">${subCount}</p>
      </div>
      <div onclick="setAdminTab('today')" class="cursor-pointer bg-white rounded-2xl p-3.5 border border-slate-200 border-t-4 border-t-amber-500 shadow-xs">
        <p class="text-xs font-bold text-slate-500">આજના લૉગિન</p>
        <p class="text-2xl font-extrabold text-amber-700 mt-1">${todayCount}</p>
      </div>
    </div>

    <div id="adminSubBody" class="space-y-3"></div>
  `;

  if (adminSubTab === "notices") renderAdminNoticesTab(notices, schools);
  else renderAdminListTab(schools, allStaff);
}

function selectAdminSchoolFilter(encodedKey) {
  adminSchoolFilter = decodeURIComponent(encodedKey);
  adminRoleFilter = "ALL";
  setAdminTab("teachers");
}

function renderAdminListTab(schools, teachers) {
  const box = document.getElementById("adminSubBody");
  const isSchool = adminSubTab === "schools";
  const q = adminSearch.trim().toLowerCase();

  let list = isSchool ? schools : teachers.filter(t => {
    if (adminSchoolFilter && (t.udise || t.school) !== adminSchoolFilter) return false;
    if (adminSubTab === "today" && !(t.lastLogin || "").startsWith(adminData.today)) return false;
    if (adminRoleFilter === "class" && !isClassTeacherRole(t.role)) return false;
    if (adminRoleFilter === "subject" && !isSubjectTeacherRole(t.role)) return false;
    return true;
  });

  if (q) {
    list = list.filter(item => Object.values(item).join(" ").toLowerCase().includes(q));
  }

  const roleFilterBar = !isSchool ? `
    <div class="grid grid-cols-3 bg-slate-200/80 p-1 rounded-xl gap-1 max-w-md">
      <button type="button" onclick="adminRoleFilter='ALL';renderAdminListTab(adminData.schools,(adminData.teachers||[]).filter(t=>t.email!==ADMIN_EMAIL))"
        class="py-2 rounded-lg text-xs font-extrabold ${adminRoleFilter === "ALL" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}">બધા શિક્ષકો</button>
      <button type="button" onclick="adminRoleFilter='class';renderAdminListTab(adminData.schools,(adminData.teachers||[]).filter(t=>t.email!==ADMIN_EMAIL))"
        class="py-2 rounded-lg text-xs font-extrabold ${adminRoleFilter === "class" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600"}">વર્ગશિક્ષક</button>
      <button type="button" onclick="adminRoleFilter='subject';renderAdminListTab(adminData.schools,(adminData.teachers||[]).filter(t=>t.email!==ADMIN_EMAIL))"
        class="py-2 rounded-lg text-xs font-extrabold ${adminRoleFilter === "subject" ? "bg-white text-sky-700 shadow-xs" : "text-slate-600"}">વિષય શિક્ષક</button>
    </div>` : "";

  box.innerHTML = `
    ${roleFilterBar}
    <div class="flex flex-wrap items-center gap-2">
      <input type="search" value="${adminSearch.replace(/"/g, "&quot;")}"
        oninput="adminSearch=this.value;renderAdminListTab(adminData.schools,(adminData.teachers||[]).filter(t=>t.email!==ADMIN_EMAIL))"
        placeholder="🔍 શાળા, UDISE, શિક્ષકનું નામ અથવા ઈમેલ શોધો..."
        class="flex-1 min-w-[220px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold min-h-[44px]">
      ${adminSchoolFilter ? `<button type="button" onclick="adminSchoolFilter='';renderAdminPanel()" class="px-3.5 py-2.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold">✕ શાળા ફિલ્ટર હટાવો</button>` : ""}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      ${!list.length ? `<div class="md:col-span-2 bg-white rounded-2xl p-6 text-center text-sm text-slate-500 border border-dashed border-slate-300">કોઈ નોંધ મળી નથી.</div>` :
        isSchool ? list.map(s => {
          const sKey = encodeURIComponent(s.udise !== "-" ? s.udise : s.name);
          return `
          <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2">
            <div class="flex items-start justify-between gap-2">
              <p class="text-sm font-extrabold text-indigo-950">${s.name}</p>
              <span class="shrink-0 text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">UDISE: ${s.udise}</span>
            </div>
            <p class="text-xs font-bold text-slate-600">શિક્ષકો: ${s.total} • સક્રિય: ${s.active} • આજે લૉગિન: ${s.today}</p>
            <p class="text-xs text-slate-400">છેલ્લું લૉગિન: ${s.lastLogin || "–"}</p>
            <button type="button" onclick="selectAdminSchoolFilter('${sKey}')"
              class="w-full py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-extrabold">
              👩‍🏫 આ શાળાના શિક્ષકો જુઓ
            </button>
          </div>`;
        }).join("")
        : list.map(t => {
          const isAct = t.status === "Active";
          const roleLabel = isSubjectTeacherRole(t.role) ? "વિષય શિક્ષક" : "વર્ગશિક્ષક";
          const roleBadge = isSubjectTeacherRole(t.role) ? "bg-sky-100 text-sky-800" : "bg-emerald-100 text-emerald-800";
          return `
            <div class="bg-white rounded-2xl p-4 border ${isAct ? "border-slate-200" : "border-rose-300 bg-rose-50/40"} shadow-xs space-y-1.5">
              <div class="flex items-start justify-between gap-2">
                <p class="text-sm font-extrabold text-slate-800">${t.name || "નામ બાકી"}</p>
                <span class="shrink-0 text-xs font-extrabold px-2.5 py-0.5 rounded-full ${isAct ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}">${t.status}</span>
              </div>
              <span class="inline-block text-xs font-extrabold px-2 py-0.5 rounded-md ${roleBadge}">${roleLabel}</span>
              <p class="text-xs font-bold text-indigo-700 break-all">${t.email}</p>
              <p class="text-xs text-slate-600">${t.school || "-"} (${t.udise || "-"})</p>
              <p class="text-xs font-semibold text-slate-500">ધો. ${t.std || "-"}-${t.div || "-"} • 📱 ${t.mobile || "-"}</p>
              <p class="text-xs text-slate-400">છેલ્લું લૉગિન: ${t.lastLogin || "–"}</p>
              <button type="button" onclick="adminToggleTeacherStatus('${t.email}','${isAct ? "Suspended" : "Active"}')"
                class="mt-1 w-full py-2.5 rounded-xl text-xs font-extrabold ${isAct ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-emerald-600 text-white"}">
                ${isAct ? "⏸️ Suspend કરો" : "✅ ફરી સક્રિય કરો"}
              </button>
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
        <h3 class="text-sm font-extrabold text-indigo-900">📢 નવી સૂચના પ્રકાશિત કરો</h3>
        <select id="adminNoticeDest" class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-bold min-h-[44px]">
          <option value="ALL">બધી શાળાઓ (ALL)</option>
          ${schools.filter(s => s.udise && s.udise !== "-").map(s => `<option value="${s.udise}">${s.name} (${s.udise})</option>`).join("")}
        </select>
        <textarea id="adminNoticeText" rows="4" maxlength="800" placeholder="શિક્ષકો માટે સૂચના લખો..." class="w-full rounded-xl border border-slate-300 p-3 text-sm font-semibold"></textarea>
        <button type="button" onclick="adminPostNotice()" class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold min-h-[46px]">
          📤 નોટિસ પ્રકાશિત કરો
        </button>
      </div>

      <div class="lg:col-span-7 space-y-2.5">
        <h3 class="text-sm font-extrabold text-slate-600 px-1">અગાઉની નોટિસ (${notices.length})</h3>
        ${!notices.length ? `<div class="bg-white rounded-2xl p-6 text-center text-sm text-slate-500 border border-dashed border-slate-300">હાલ કોઈ નોટિસ નથી.</div>` :
          notices.map(n => `
            <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold text-indigo-800">${n.dest === "ALL" ? "🌐 બધી શાળાઓ" : "🏫 UDISE: " + n.dest}</span>
                <span class="text-xs text-slate-400">${n.time}</span>
              </div>
              <p class="text-sm text-slate-700 whitespace-pre-wrap">${n.body}</p>
              <button type="button" onclick="adminDeleteNotice('${n.id}')" class="text-xs font-bold text-rose-600 hover:underline pt-1">🗑️ નોટિસ કાઢો</button>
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

// Keep Admin locked inside Admin Panel even if index.html calls switchMainTab()
(function guardAdminMode() {
  const origSwitch = window.switchMainTab;
  window.switchMainTab = function (tab) {
    if (typeof isAdminUser === "function" && isAdminUser()) {
      openAdminPanel(!adminData);
      return;
    }
    if (typeof origSwitch === "function") origSwitch(tab);
  };
})();
// =========================================================
// TEACHER PORTAL NOTICE BANNER (VISIBLE ON ALL TEACHER TABS)
// =========================================================
const READ_NOTICES_KEY = "kavyam_read_notices_v1";
let teacherNoticesCache = null;
let teacherNoticesFetching = false;

function getReadNoticeIds() {
  try { return new Set(JSON.parse(localStorage.getItem(READ_NOTICES_KEY) || "[]")); }
  catch (e) { return new Set(); }
}

function markNoticeAsRead(noticeId) {
  const set = getReadNoticeIds();
  set.add(noticeId);
  localStorage.setItem(READ_NOTICES_KEY, JSON.stringify(Array.from(set)));
  renderTeacherNoticeBanner();
}

function escapeNoticeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadTeacherNotices(force = false) {
  if (typeof isAdminUser === "function" && isAdminUser()) {
    document.getElementById("teacherNoticeBanner")?.remove();
    return;
  }
  if (teacherNoticesCache && !force) {
    renderTeacherNoticeBanner();
    return;
  }
  if (teacherNoticesFetching) return;
  teacherNoticesFetching = true;
  try {
    const res = await fetch(`${MASTER_API_URL}?action=notices`);
    const json = await res.json();
    if (json && json.ok && Array.isArray(json.notices)) {
      teacherNoticesCache = json.notices;
      renderTeacherNoticeBanner();
    }
  } catch (e) {}
  finally { teacherNoticesFetching = false; }
}

function renderTeacherNoticeBanner() {
  const mainEl = document.querySelector("#appShell main");
  if (!mainEl) return;

  if (typeof isAdminUser === "function" && isAdminUser()) {
    document.getElementById("teacherNoticeBanner")?.remove();
    return;
  }

  const myUdise = String(appData?.teacher?.udise || "").trim();
  const readSet = getReadNoticeIds();
  const visible = (teacherNoticesCache || []).filter(n =>
    !readSet.has(n.id) && (n.dest === "ALL" || (myUdise && n.dest === myUdise))
  );

  let box = document.getElementById("teacherNoticeBanner");
  if (!visible.length) {
    if (box) box.remove();
    return;
  }

  if (!box) {
    box = document.createElement("div");
    box.id = "teacherNoticeBanner";
    box.className = "no-print space-y-2";
    mainEl.prepend(box);
  }

  box.innerHTML = visible.map(n => `
    <div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 shadow-xs flex items-start justify-between gap-3">
      <div class="min-w-0 flex-1 space-y-1">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs font-extrabold text-amber-950">📢 Admin સૂચના</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900">
            ${n.dest === "ALL" ? "બધી શાળાઓ માટે" : "તમારી શાળા માટે"}
          </span>
          <span class="text-[10px] font-semibold text-amber-700">${escapeNoticeHtml(n.time)}</span>
        </div>
        <p class="text-xs md:text-sm font-semibold text-slate-800 whitespace-pre-wrap leading-relaxed">${escapeNoticeHtml(n.body)}</p>
      </div>
      <button type="button" onclick="markNoticeAsRead('${n.id}')"
        class="shrink-0 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold active:scale-95 transition">
        ✓ વાંચ્યું
      </button>
    </div>
  `).join("");
}

// Auto-load teacher notices whenever teacher views render
// Auto-load teacher notices on login, tab switch, and view render
(function hookTeacherNotices() {
  const origRenderAll = window.renderAllViews;
  window.renderAllViews = function () {
    if (typeof origRenderAll === "function") origRenderAll();
    loadTeacherNotices(false);
  };

  const origSwitch = window.switchMainTab;
  window.switchMainTab = function (tab) {
    if (typeof origSwitch === "function") origSwitch(tab);
    if (typeof isAdminUser === "function" && !isAdminUser()) {
      loadTeacherNotices(false);
    }
  };

  const origInitAdmin = window.initAdminPortal;
  window.initAdminPortal = function () {
    if (typeof origInitAdmin === "function") origInitAdmin();
    if (typeof isAdminUser === "function" && !isAdminUser()) {
      loadTeacherNotices(true);
    }
  };
})();
