// students.js — Kavyam Educational World (Std 9–12 + Clean Excel Import/Export)

const VOCATIONAL_TRADES = [
  "Beauty & Wellness", "Health Care", "Retail", "Tourism & Hospitality", "Automotive",
  "Electronics and Hardware", "IT/ITES", "Media and Entertainment",
  "BFSI (Banking, Finance Service & Insurance)", "Apparels, Made-ups & Home Furnishing",
  "Plumber", "Power", "Construction", "Food Processing", "Physical Education (NSQF)",
  "Agriculture (NSQF)", "Telecommunication", "Management & Entrepreneurship and Professional Skills",
  "Travel and Tourism", "Transportation, Logistics & Warehousing", "Handicrafts & Carpets"
];
const LEGACY_TRADES = [
  "Assistant Beauty Therapist", "Assistant Mason", "Assistant Plumber General",
  "Baking Technician", "Consumer Energy Meter Technician", "Domestic Data Entry Operator",
  "Employability Skills", "Food and Beverage Service Assistant", "Four Wheeler Service Assistant",
  "Home Health Aide", "Housekeeping Trainee", "Junior Field Technician Home Appliances",
  "Microfinance Executive", "Physical Education Assistant", "Retail Store Operations Assistant",
  "Sewing Machine Operator", "Solanaceous Crop Cultivator", "Warehouse Associate"
];

const RELIGIONS = ["હિન્દુ", "મુસ્લિમ", "ખ્રિસ્તી", "પારસી", "જૈન", "શીખ", "બૌદ્ધ", "અન્ય"];
const CATEGORIES = ["GEN", "OBC", "SC", "ST"];
const STATUSES = ["Active", "Left", "Transferred", "Dropout"];

function toTitleCaseName(str) {
  return String(str || "")
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map(w => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ""))
    .join(" ");
}

function studentGender(value) {
  const g = String(value ?? "").trim().toLowerCase();
  if (["male","m","boy","boys","b","કુમાર","છોકરો","છોકરા","પુરુષ"].includes(g)) return "કુમાર";
  if (["female","f","girl","girls","g","કન્યા","છોકરી","છોકરીઓ","સ્ત્રી"].includes(g)) return "કન્યા";
  return "";
}

const PRIMARY_TYPES = ["City", "District", "Other"];
function primaryType(value) {
  return PRIMARY_TYPES.find(t=>t.toLowerCase()===String(value||"").trim().toLowerCase()) || "";
}

// The class medium decides the first two languages. A trade replaces one slot.
function ninthSlot(s) {
  if (!s?.vocationalTrade) return 0;
  return Number(s.tradeSlot9)===10 ? 10 : 8;
}

function musicSlot(s){
  const slot=Number(s?.musicSlot9);
  return [8,9,10].includes(slot)&&slot!==ninthSlot(s)?slot:0;
}

function ninthNames(s, medium=appData.teacher.medium) {
  const slot=ninthSlot(s);
  return [...(medium==="English" ? ["English (FL)","Gujarati (SL)"] : ["Gujarati (FL)","English (SL)"]),
    "Hindi (SL)","Sanskrit","Maths","Science","Social Science",
    ...["Drawing","P.T.","Computer"].map((name,i)=>slot===8+i?s.vocationalTrade:musicSlot(s)===8+i?"Music":name)];
}

function refreshNinthSubjects(){
  const vocational=document.getElementById("fTrack9").value==="Vocational";
  const slot=document.getElementById("fSlot9");
  const trade=document.getElementById("fVocTrade");
  document.getElementById("tradeFields9").hidden=!vocational;
  slot.disabled=trade.disabled=!vocational;
  trade.required=vocational;
  const music=document.getElementById("fMusic9");
  for(const option of music.options)option.disabled=vocational&&option.value===slot.value;
  if(music.selectedOptions[0]?.disabled)music.value="";
  const preview=ninthNames({musicSlot9:music.value,tradeSlot9:slot.value,vocationalTrade:vocational?(trade.value||"Trade પસંદ કરો"):""});
  const list=document.getElementById("ninthPreview");
  list.replaceChildren();
  preview.forEach((name,i)=>{
    const row=document.createElement("li");
    row.className="rounded-lg px-2 py-2 text-xs font-bold break-words "+
      (vocational&&Number(slot.value)===i+1?"bg-teal-700 text-white":"bg-white text-slate-700");
    row.textContent=(i+1)+" · "+name;
    list.append(row);
  });
}

function normalizeStudentRecord(s) {
  const relMap = {
    Hindu: "હિન્દુ", Muslim: "મુસ્લિમ", Christian: "ખ્રિસ્તી", Parsi: "પારસી",
    Jain: "જૈન", Sikh: "શીખ", Buddhist: "બૌદ્ધ", Other: "અન્ય"
  };
  const religion = relMap[s.religion] || s.religion || "હિન્દુ";
  const firstName = toTitleCaseName(s.firstName);
  const fatherName = toTitleCaseName(s.fatherName);
  const surname = toTitleCaseName(s.surname);
  const motherName = toTitleCaseName(s.motherName);
  const builtName = [firstName, fatherName, surname].filter(Boolean).join(" ").trim();
  const fullName = builtName || toTitleCaseName(s.name);

  return {
    id: s.id || ("st_" + Date.now() + "_" + Math.floor(Math.random() * 100000)),
    roll: Number(s.roll) || 0,
    grNo: String(s.grNo || ""),
    firstName,
    fatherName,
    surname,
    motherName,
    name: fullName,
    gender: studentGender(s.gender || s.Gender || s.sex),
    birthDate: portalISO(s.birthDate || s.dob),
    religion,
    minority: s.minority || "", minorityType: s.minorityType || "",
    subCaste: s.subCaste || s.caste || "",
    category: (s.category || "GEN").toUpperCase(),
    joiningDate: portalISO(s.joiningDate),
    primarySchoolType: primaryType(s.primarySchoolType) || primaryType(s.prevSchool),
    prevSchool: s.prevSchool || "",
    prevSchoolType: s.prevSchoolType || "Government",
    uid: s.uid || "",
    pen: s.pen || "",
    apaar: s.apaar || "",
    aadhaar: s.aadhaar || "",
    status: s.status || "Active",
    leavingDate: portalISO(s.leavingDate),
    leavingReason: s.leavingReason || "",
    lcNo: s.lcNo || "",
    whatsapp: s.whatsapp || s.phone || "",
    fatherMobile: s.fatherMobile || "",
    fatherProfession: s.fatherProfession || "",
    annualIncome: s.annualIncome || "",
    childOfWidow: s.childOfWidow || "No",
    bpl: s.bpl || "No",
    bplNo: s.bplNo || "",
    disability: s.disability || "No",
    disabilityType: s.disabilityType || "",
    disabilityPct: s.disabilityPct || "",
    address: s.address || "",
    village: s.village || "",
    taluka: s.taluka || "",
    district: s.district || "",
    pincode: s.pincode || "",
    ...(SeniorSubjects.active()?SeniorSubjects.normalize(s):{}),
    thirdLang: s.thirdLang || "હિન્દી",
    mathsType: s.mathsType || "Basic",
    firstLang: s.firstLang === "English" ? "English" : "Gujarati",
    optionalSub: s.optionalSub || "P.T.",
    ...(String(appData.teacher.std)==="9" ? {tradeSlot9:ninthSlot(s),musicSlot9:musicSlot(s)} : {}),
    vocationalTrade: s.vocationalTrade || ""
  };
}

function calcExactAge(dobISO, refISO) {
  if (!dobISO || !refISO) return "";
  const dob = new Date(dobISO + "T00:00:00");
  const ref = new Date(refISO + "T00:00:00");
  if (isNaN(dob) || isNaN(ref) || ref < dob) return "";
  let y = ref.getFullYear() - dob.getFullYear();
  let m = ref.getMonth() - dob.getMonth();
  let d = ref.getDate() - dob.getDate();
  if (d < 0) { m--; d += new Date(ref.getFullYear(), ref.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  return `${y} વર્ષ ${m} માસ`;
}

async function saveAgeCalcDate() {
  appData.classSettings.ageDate = document.getElementById("ageCalcDateInput").value;
  renderStudentMasterList();
  await syncWithDrive(true);
}

function renderStudentMasterList() {
  const box = document.getElementById("studentMasterList");
  if (!box) return;
  const q = (document.getElementById("studentSearchInput")?.value || "").trim().toLowerCase();
  const refDate = appData.classSettings.ageDate || "";
  const list = [...appData.students]
    .sort((a, b) => (Number(a.roll) || 9999) - (Number(b.roll) || 9999))
    .filter(s => !q || [s.roll, s.grNo, s.name, s.uid, s.whatsapp, s.fatherMobile].join(" ").toLowerCase().includes(q));

  if (!list.length) {
    box.innerHTML = `<div class="md:col-span-2 xl:col-span-3 bg-white rounded-2xl p-6 text-center border border-dashed border-slate-300 text-xs text-slate-500">કોઈ વિદ્યાર્થી મળ્યો નથી. ઉપરથી <b>+ નવો વિદ્યાર્થી ઉમેરો</b> અથવા <b>Excel Import</b> વાપરો.</div>`;
    return;
  }

  box.innerHTML = list.map(s => {
    const ageTxt = calcExactAge(s.birthDate, refDate);
    const inactive = s.status !== "Active";
    return `
      <div class="bg-white rounded-2xl p-3 border ${inactive ? "border-rose-200 bg-rose-50/40" : "border-slate-200"} shadow-xs flex items-center justify-between gap-2">
        <div class="min-w-0 flex-1 cursor-pointer" onclick="if(typeof showStudentFullProfileById==='function')showStudentFullProfileById('${s.id}')">
          <div class="flex items-center gap-1.5">
            <span class="px-2 py-0.5 rounded-lg bg-slate-800 text-white text-[11px] font-extrabold">#${s.roll}</span>
            <p class="text-xs font-extrabold text-slate-800 truncate">${s.name}</p>
          </div>
          <div class="flex flex-wrap items-center gap-1 mt-1 text-[10px] font-bold text-slate-500">
            <span class="px-1.5 py-0.5 rounded bg-slate-100">GR: ${s.grNo || "-"}</span>
            <span class="px-1.5 py-0.5 rounded bg-slate-100">${s.gender || "લિંગ બાકી"} • ${s.category}</span>
            <span class="px-1.5 py-0.5 rounded bg-slate-100">${SeniorSubjects.active()?escapeNoticeHtml((s.scienceGroup?s.scienceGroup+" · ":"")+SeniorSubjects.labels(s).join(", ")):String(appData.teacher.std)==="9" ? escapeNoticeHtml(ninthNames(s).slice(7).join(", ")) : s.thirdLang || ""}${String(appData.teacher.std) === "10" ? " • " + (s.mathsType || "Basic") : ""}</span>
            ${ageTxt ? `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">🎂 ${ageTxt}</span>` : ""}
            ${inactive ? `<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">${s.status}</span>` : ""}
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button title="બધી 50+ વિગતો જુઓ" onclick="if(typeof showStudentFullProfileById==='function')showStudentFullProfileById('${s.id}')" class="px-2.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-extrabold">👁️</button>
          <button title="સુધારો" onclick="openStudentFormModal('${s.id}')" class="px-2.5 py-2 rounded-xl bg-indigo-700 text-white text-xs font-extrabold">✎</button>
          <button title="કાઢી નાખો" onclick="deleteStudentRecord('${s.id}')" class="px-2.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold">🗑️</button>
        </div>
      </div>`;
  }).join("");
}

let editingStudentId = null;

function tenthNames(s){
  const ids=["GUJARATI","ENGLISH",s.thirdLang==="સંસ્કૃત"?"SANSKRIT":"HINDI","MATHS","SCIENCE","SOCIAL_SCIENCE",
    ({"P.T.":"P_T",Computer:"COMPUTER",Music:"MUSIC",Drawing:"DRAWING"})[s.optionalSub]||"P_T"];
  if(appData.teacher.medium==="English") [ids[0],ids[1]]=[ids[1],ids[0]];
  const names=ids.map(id=>studentSubjectLabel(s,{id}));
  if(!s.thirdLang)names[2]="ભાષા પસંદ કરો";
  if(!s.mathsType)names[3]="ગણિત પસંદ કરો";
  if(!s.optionalSub)names[6]="વિષય પસંદ કરો";
  if(appData.teacher.stream==="Vocational")names.push(s.vocationalTrade||"Trade પસંદ કરો");
  return names;
}
function refreshTenthSubjects(){
  const value=id=>document.getElementById(id)?.value;
  const names=tenthNames({thirdLang:value("fThirdLang"),mathsType:value("fMathsType"),
    optionalSub:value("fOptionalSub"),vocationalTrade:value("fVocTrade")});
  document.getElementById("tenthPreview").replaceChildren(...names.map((name,i)=>{
    const li=document.createElement("li");
    li.className="rounded-lg p-2 text-xs font-bold "+(i===7?"bg-teal-700 text-white":"bg-white text-slate-800");
    li.textContent=(i+1)+" · "+name;
    return li;
  }));
}
function openStudentFormModal(id = null) {
  editingStudentId = id;
  const s = id ? appData.students.find(x => x.id === id) : null;
  const isTen = String(appData.teacher.std) === "10";
  const isVoc = appData.teacher.stream === "Vocational";
  const nine=String(appData.teacher.std)==="9";
  const nextRoll = appData.students.reduce((m, x) => Math.max(m, Number(x.roll) || 0), 0) + 1;

  document.getElementById("studentModalTitle").textContent = s ? `વિદ્યાર્થી સુધારો (રોલ ${s.roll})` : "નવો વિદ્યાર્થી નોંધણી (ધો. ૯–૧૨)";

  const opt = (arr, cur) => arr.map(v => `<option value="${v}" ${v === cur ? "selected" : ""}>${v||"પસંદ કરો"}</option>`).join("");
  const inp = (id, lbl, val = "", type = "text", req = false, extra = "") => `
    <div>
      <label class="block text-[11px] font-bold text-slate-600 mb-0.5">${lbl}${req ? " *" : ""}</label>
      <input id="${id}" type="${type}" value="${String(val || "").replace(/"/g, "&quot;")}" ${req ? "required" : ""} ${extra}
        class="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold min-h-[40px] focus:outline-none focus:border-indigo-500">
    </div>`;
  const sel = (id, lbl, arr, cur, onch = "") => `
    <div>
      <label class="block text-[11px] font-bold text-slate-600 mb-0.5">${lbl}</label>
      <select id="${id}" ${onch ? `onchange="${onch}"` : ""} class="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold min-h-[40px]">${opt(arr, cur)}</select>
    </div>`;

  document.getElementById("studentMasterForm").innerHTML = `
    <details open class="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2.5">
      <summary class="text-xs font-extrabold text-indigo-800 cursor-pointer">૧. વ્યક્તિગત માહિતી (ફરજિયાત)</summary>
      <div class="grid grid-cols-2 gap-2 pt-2">
        ${inp("fRoll", "રોલ નંબર", s ? s.roll : nextRoll, "number", true, 'min="1" inputmode="numeric"')}
        ${inp("fGr", "G.R. નંબર", s?.grNo, "text", true)}
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${inp("fFirstName", "વિદ્યાર્થીનું નામ", s?.firstName, "text", true)}
        ${inp("fFatherName", "પિતાનું નામ", s?.fatherName, "text", true)}
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${inp("fSurname", "અટક (Surname)", s?.surname, "text", true)}
        ${inp("fMotherName", "માતાનું નામ", s?.motherName)}
      </div>
      <div class="grid grid-cols-3 gap-2">
        ${sel("fGender", "લિંગ *", ["પસંદ કરો", "કુમાર", "કન્યા"], studentGender(s?.gender) || "પસંદ કરો")}
        ${sel("fCategory", "કેટેગરી *", CATEGORIES, s?.category || "GEN")}
        ${sel("fReligion", "ધર્મ *", RELIGIONS, s?.religion || "હિન્દુ")}
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${inp("fSubCaste", "પેટાજાતિ (Sub-caste)", s?.subCaste)}
        ${inp("fDob", "જન્મતારીખ", s?.birthDate, "date")}
      </div>
    </details>

    <details open class="bg-indigo-50/50 rounded-2xl p-3 border border-indigo-200 space-y-2.5">
      <summary class="text-xs font-extrabold text-indigo-800 cursor-pointer">૨. વિષય પસંદગી (${appData.teacher.std} - ${appData.teacher.stream})</summary>
      ${nine ? `
        <div id="nineSelection" class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            ${sel("fTrack9","વિદ્યાર્થીનો પ્રકાર",["Regular","Vocational"],(s?s.vocationalTrade:isVoc)?"Vocational":"Regular","refreshNinthSubjects()")}
            <span class="text-xs font-bold text-indigo-800">${appData.teacher.medium==="English"?"English":"Gujarati"} Medium</span>
          </div>
          <div id="tradeFields9" class="space-y-2">
            <label class="block text-xs font-bold">ટ્રેડ કયા વિષયની જગ્યાએ?
              <select id="fSlot9" onchange="refreshNinthSubjects()" class="w-full rounded-xl p-2 bg-white border">
                <option value="8">8 · Drawing</option><option value="10" ${ninthSlot(s)===10?"selected":""}>10 · Computer</option>
              </select>
            </label>
            ${sel("fVocTrade","Vocational Trade *",["",...VOCATIONAL_TRADES,...LEGACY_TRADES.filter(x=>x===s?.vocationalTrade)],s?.vocationalTrade||"","refreshNinthSubjects()")}
          </div>
          <label class="block text-xs font-bold">Music કયા વિષયની જગ્યાએ?
            <select id="fMusic9" class="w-full rounded-xl border p-2" onchange="refreshNinthSubjects()">
              <option value="">Music નથી</option>
              ${["Drawing","P.T.","Computer"].map((n,i)=>`<option value="${8+i}" ${musicSlot(s)===8+i?"selected":""}>${8+i} · ${n}</option>`).join("")}
            </select>
          </label>
          <ol id="ninthPreview" class="grid grid-cols-2 gap-1.5"></ol>
          <p class="text-xs text-slate-600">પ્રથમ અને બીજી પરીક્ષા માટે વિષય 1 થી 7.</p>
        </div>
      ` : isTen ? `
        <div id="tenSelection" class="space-y-2" onchange="refreshTenthSubjects()">
          <div class="text-xs font-bold text-indigo-800">${appData.teacher.medium==="English"?"English":"Gujarati"} Medium · ${isVoc?"Vocational":"Regular"}</div>
          <div class="grid grid-cols-2 gap-2">
            ${sel("fThirdLang","3 · તૃતીય ભાષા",["","સંસ્કૃત","હિન્દી"],s?.thirdLang||"")}
            ${sel("fMathsType","4 · ગણિત",["","Basic","Standard"],s?.mathsType||"")}
            ${sel("fOptionalSub","7 · વૈકલ્પિક વિષય",["","P.T.","Music","Drawing","Computer"],s?.optionalSub||"")}
            ${isVoc?sel("fVocTrade","8 · Vocational Trade *",["",...VOCATIONAL_TRADES,...LEGACY_TRADES.filter(x=>x===s?.vocationalTrade)],s?.vocationalTrade||""):""}
          </div>
          <ol id="tenthPreview" class="grid grid-cols-2 gap-1.5"></ol>
          ${isVoc?'<p class="text-xs text-slate-600">શાળા કક્ષાએ ટ્રેડના ગુણ 50 થિયરી + 30 પ્રેક્ટિકલ + 20 આંતરિક. પરિણામમાં માત્ર ગ્રેડ.</p>':""}
        </div>
      ` : SeniorSubjects.form(s)}
    </details>

    <details class="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2.5">
      <summary class="text-xs font-extrabold text-indigo-800 cursor-pointer">૩. શાળા અને ઓળખ (UID / PEN / APAAR)</summary>
      <div class="grid grid-cols-2 gap-2 pt-2">
        ${inp("fJoinDate", "શાળા પ્રવેશ તારીખ", s?.joiningDate, "date")}
        ${sel("fPrevType", "અગાઉની શાળા પ્રકાર", ["Government", "Grant-in-Aid", "Private", "Other"], s?.prevSchoolType || "Government")}
      </div>
      ${sel("fPrimaryType", "પ્રાથમિક શાળાનો પ્રકાર (Primary School Type)", ["", ...PRIMARY_TYPES], s?.primarySchoolType || "")}
      <div class="grid grid-cols-2 gap-2">
        ${inp("fUid", "UID (18 અંક)", s?.uid, "text", false, 'maxlength="18" inputmode="numeric"')}
        ${inp("fPen", "PEN (11 અંક)", s?.pen, "text", false, 'maxlength="11" inputmode="numeric"')}
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${inp("fApaar", "APAAR ID (12 અંક)", s?.apaar, "text", false, 'maxlength="12" inputmode="numeric"')}
        ${isTen ? inp("fAadhaar", "આધાર નંબર (વૈકલ્પિક)", s?.aadhaar, "text", false, 'maxlength="12" inputmode="numeric"') : ""}
      </div>
      ${sel("fStatus", "વિદ્યાર્થી સ્થિતિ", STATUSES, s?.status || "Active", "toggleConditionalStudentFields()")}
      <div id="leavingFieldsBox" class="${(s?.status || "Active") === "Active" ? "hidden" : ""} grid grid-cols-2 gap-2">
        ${inp("fLeaveDate", "શાળા છોડ્યા તારીખ", s?.leavingDate, "date")}
        ${inp("fLcNo", "LC નંબર", s?.lcNo)}
        <div class="col-span-2">${inp("fLeaveReason", "શાળા છોડવાનું કારણ", s?.leavingReason)}</div>
      </div>
    </details>

    <details class="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2.5">
      <summary class="text-xs font-extrabold text-indigo-800 cursor-pointer">૪. સંપર્ક, પરિવાર અને BPL / દિવ્યાંગ</summary>
      <div class="grid grid-cols-2 gap-2 pt-2">
        ${inp("fWhatsapp", "WhatsApp નંબર", s?.whatsapp, "tel", false, 'maxlength="10" inputmode="numeric"')}
        ${inp("fFatherMob", "પિતાનો મોબાઇલ", s?.fatherMobile, "tel", false, 'maxlength="10" inputmode="numeric"')}
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${inp("fProfession", "પિતાનો વ્યવસાય", s?.fatherProfession)}
        ${inp("fIncome", "વાર્ષિક આવક", s?.annualIncome, "number", false, 'inputmode="numeric"')}
      </div>
      <div class="grid grid-cols-3 gap-2">
        ${sel("fWidow", "વિધવા સંતાન", ["No", "Yes"], s?.childOfWidow || "No")}
        ${sel("fBpl", "BPL", ["No", "Yes"], s?.bpl || "No", "toggleConditionalStudentFields()")}
        ${sel("fDis", "દિવ્યાંગ", ["No", "Yes"], s?.disability || "No", "toggleConditionalStudentFields()")}
      </div>
      <div class="grid grid-cols-2 gap-2">
        ${sel("fMinority", "Minority", ["","Yes","No"], s?.minority || "")}
        ${inp("fMinorityType", "Minority Type", s?.minorityType)}
      </div>
      <div id="bplBox" class="${(s?.bpl || "No") === "Yes" ? "" : "hidden"}">${inp("fBplNo", "BPL નંબર", s?.bplNo)}</div>
      <div id="disBox" class="${(s?.disability || "No") === "Yes" ? "" : "hidden"} grid grid-cols-2 gap-2">
        ${inp("fDisType", "દિવ્યાંગતા પ્રકાર", s?.disabilityType)}
        ${inp("fDisPct", "ટકાવારી (%)", s?.disabilityPct, "number", false, 'max="100"')}
      </div>
    </details>

    <details class="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2.5">
      <summary class="text-xs font-extrabold text-indigo-800 cursor-pointer">૫. સરનામું</summary>
      <div class="space-y-2 pt-2">
        ${inp("fAddress", "ઘર / સોસાયટી / ફળિયું", s?.address)}
        <div class="grid grid-cols-2 gap-2">
          ${inp("fVillage", "ગામ / શહેર", s?.village)}
          ${inp("fTaluka", "તાલુકો", s?.taluka)}
        </div>
        <div class="grid grid-cols-2 gap-2">
          ${inp("fDistrict", "જિલ્લો", s?.district)}
          ${inp("fPincode", "પિનકોડ", s?.pincode, "text", false, 'maxlength="6" inputmode="numeric"')}
        </div>
      </div>
    </details>

    <button type="submit" class="w-full py-3.5 rounded-2xl bg-slate-900 hover:bg-indigo-800 text-white font-extrabold text-sm shadow-md active:scale-[0.98] min-h-[48px]">
      💾 વિદ્યાર્થી Drive માં સેવ કરો
    </button>
  `;

  if(nine)refreshNinthSubjects();
  else if(isTen) refreshTenthSubjects();
  else if(SeniorSubjects.active())SeniorSubjects.refresh();
  const modal = document.getElementById("studentModal");
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

function toggleConditionalStudentFields() {
  document.getElementById("leavingFieldsBox")?.classList.toggle("hidden", document.getElementById("fStatus")?.value === "Active");
  document.getElementById("bplBox")?.classList.toggle("hidden", document.getElementById("fBpl")?.value !== "Yes");
  document.getElementById("disBox")?.classList.toggle("hidden", document.getElementById("fDis")?.value !== "Yes");
}

function closeStudentFormModal() {
  const modal = document.getElementById("studentModal");
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}

async function handleSaveStudentMaster(e) {
  e.preventDefault();
  const v = id => (document.getElementById(id)?.value || "").trim();
  const nine=String(appData.teacher.std)==="9";
  const vocational=nine?v("fTrack9")==="Vocational":appData.teacher.stream==="Vocational";
  if(String(appData.teacher.std)==="10"&&["fThirdLang","fMathsType","fOptionalSub"].some(k=>!v(k)))return showToast("વિષય 3, 4 અને 7 પસંદ કરો","⚠️");
  if (vocational && !v("fVocTrade")) return showToast("Vocational વિષય પસંદ કરો", "⚠️");
  if (!studentGender(v("fGender"))) return showToast("લિંગ પસંદ કરો", "⚠️");
  const roll = parseInt(v("fRoll"), 10);
  const dup = appData.students.find(x => Number(x.roll) === roll && x.id !== editingStudentId);
  if (dup) { showToast(`રોલ નંબર ${roll} પહેલેથી નોંધાયેલ છે!`, "⚠️"); return; }

  const choices=SeniorSubjects.active()?SeniorSubjects.read():{};
  if(SeniorSubjects.active()&&SeniorSubjects.validate(choices))return showToast(SeniorSubjects.validate(choices),"⚠️");
  const rec = normalizeStudentRecord({
    ...choices,
    id: editingStudentId || undefined,
    roll, grNo: v("fGr"), firstName: v("fFirstName"), fatherName: v("fFatherName"),
    surname: v("fSurname"), motherName: v("fMotherName"),
    name: [v("fFirstName"), v("fFatherName"), v("fSurname")].filter(Boolean).join(" "),
    gender: v("fGender"), category: v("fCategory"), religion: v("fReligion"),
    minority:v("fMinority"), minorityType:v("fMinorityType"),
    subCaste: v("fSubCaste"), birthDate: v("fDob"),
    firstLang:nine||String(appData.teacher.std)==="10"?appData.teacher.medium:v("fFirstLang"), thirdLang: v("fThirdLang") || appData.students.find(s=>s.id===editingStudentId)?.thirdLang, optionalSub: nine?(appData.students.find(s=>s.id===editingStudentId)?.optionalSub||"P.T."):v("fOptionalSub") || "Vocational",
    tradeSlot9: v("fSlot9"), musicSlot9:v("fMusic9"),
    mathsType: v("fMathsType") || "Basic", vocationalTrade: vocational?v("fVocTrade"):"",
    joiningDate: v("fJoinDate"), prevSchoolType: v("fPrevType"), primarySchoolType: v("fPrimaryType"),
    prevSchool: appData.students.find(x=>x.id===editingStudentId)?.prevSchool || "",
    uid: v("fUid"), pen: v("fPen"), apaar: v("fApaar"), aadhaar: v("fAadhaar"),
    status: v("fStatus"), leavingDate: v("fLeaveDate"), lcNo: v("fLcNo"), leavingReason: v("fLeaveReason"),
    whatsapp: v("fWhatsapp"), fatherMobile: v("fFatherMob"),
    fatherProfession: v("fProfession"), annualIncome: v("fIncome"),
    childOfWidow: v("fWidow"), bpl: v("fBpl"), bplNo: v("fBplNo"),
    disability: v("fDis"), disabilityType: v("fDisType"), disabilityPct: v("fDisPct"),
    address: v("fAddress"), village: v("fVillage"), taluka: v("fTaluka"), district: v("fDistrict"), pincode: v("fPincode")
  });

  if (editingStudentId) {
    const idx = appData.students.findIndex(x => x.id === editingStudentId);
    if (idx >= 0) appData.students[idx] = rec;
  } else {
    appData.students.push(rec);
  }

  closeStudentFormModal();
  renderAllViews();
  await syncWithDrive(true);
}

async function deleteStudentRecord(id) {
  if (!confirm("આ વિદ્યાર્થીની નોંધ કાયમ માટે કાઢી નાખવી છે?")) return;
  appData.students = appData.students.filter(x => x.id !== id);
  renderAllViews();
  await syncWithDrive(true);
}

function setSummaryMode(mode) {
  summaryMode = mode;
  const isEnr = mode === "enrolled";
  document.getElementById("sumMode-enrolled").className = isEnr
    ? "py-2 px-3 rounded-xl text-xs font-extrabold bg-slate-900 text-white transition min-h-[40px]"
    : "py-2 px-3 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 transition min-h-[40px]";
  document.getElementById("sumMode-present").className = !isEnr
    ? "py-2 px-3 rounded-xl text-xs font-extrabold bg-slate-900 text-white transition min-h-[40px]"
    : "py-2 px-3 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 transition min-h-[40px]";
  document.getElementById("catModeBadge").textContent = isEnr ? "કુલ નોંધાયેલ" : "આજની હાજર";
  renderStrengthSummary();
}

function getSummaryList() {
  const active = getActiveStudents();
  if (summaryMode === "enrolled") return active;
  const abs = getDayAbsentSet();
  return active.filter(s => !abs.has(Number(s.roll)));
}

function renderSummaryRows(tbodyId, rows, totalLabel, totalBg = "bg-indigo-50/80 text-indigo-950 border-indigo-200") {
  let bSum = 0, gSum = 0, total = 0;
  let html = rows.map(([label, arr]) => {
    const b = arr.filter(s => studentGender(s.gender) === "કુમાર").length;
    const g = arr.filter(s => studentGender(s.gender) === "કન્યા").length;
    total += arr.length;
    bSum += b; gSum += g;
    return `<tr>
      <td class="py-2 px-3 text-left font-bold text-slate-700">${label}</td>
      <td class="py-2 px-2 text-blue-700">${b}</td>
      <td class="py-2 px-2 text-pink-700">${g}</td>
      <td class="py-2 px-3 font-extrabold text-slate-900">${arr.length}</td>
    </tr>`;
  }).join("");
  if (totalLabel) {
    html += `<tr class="${totalBg} font-extrabold border-t-2">
      <td class="py-2 px-3 text-left">${totalLabel}</td>
      <td class="py-2 px-2">${bSum}</td><td class="py-2 px-2">${gSum}</td><td class="py-2 px-3">${total}</td>
    </tr>`;
  }
  const el = document.getElementById(tbodyId);
  if (el) el.innerHTML = html;
}

function renderStrengthSummary() {
  const pending = getActiveStudents().filter(s => !studentGender(s.gender));
  document.getElementById("missingGender").hidden = !pending.length;
  document.getElementById("missingGenderCount").textContent = `${pending.length} વિદ્યાર્થીનું લિંગ બાકી છે. રોલ નંબર ${pending.map(s=>s.roll).join(", ")}. આ વિદ્યાર્થીઓ માત્ર કુલમાં ગણાય છે.`;
  const list = getSummaryList();
  const isMinor = s => s.religion && s.religion !== "હિન્દુ" && s.religion !== "Hindu";

  renderSummaryRows("categorySummaryBody", CATEGORIES.map(c => [c, list.filter(s => s.category === c)]), "કુલ");
  renderSummaryRows("withoutMinorityBody", [
    ...CATEGORIES.map(c => [c + " (હિન્દુ)", list.filter(s => !isMinor(s) && s.category === c)]),
    ["લઘુમતી (Minority)", list.filter(isMinor)]
  ], "કુલ", "bg-sky-50 text-sky-950 border-sky-200");

  const mins = ["મુસ્લિમ", "ખ્રિસ્તી", "પારસી", "જૈન", "શીખ", "બૌદ્ધ", "અન્ય"];
  renderSummaryRows("minoritySummaryBody", mins.map(m => [m, list.filter(s => s.religion === m)]), "કુલ લઘુમતી", "bg-amber-50 text-amber-950 border-amber-200");

  const bothLanguages = String(appData.teacher.std)==="9";
  const subRows = [
    ["હિન્દી", bothLanguages ? list : list.filter(s => s.thirdLang === "હિન્દી")],
    ["સંસ્કૃત", bothLanguages ? list : list.filter(s => s.thirdLang === "સંસ્કૃત")],
    ["P.T.", list.filter(s => s.optionalSub === "P.T.")],
    ["Computer", list.filter(s => s.optionalSub === "Computer")],
    ["Drawing", list.filter(s => s.optionalSub === "Drawing")],
    ["Music", list.filter(s => s.optionalSub === "Music")]
  ];
  if (String(appData.teacher.std) === "10") {
    subRows.push(["ગણિત (Basic)", list.filter(s => s.mathsType === "Basic")]);
    subRows.push(["ગણિત (Standard)", list.filter(s => s.mathsType === "Standard")]);
  }
  if (bothLanguages || SeniorSubjects.active()) {
    subRows.splice(0,subRows.length,...getClassSubjects().map(sub=>[sub.name,list.filter(sub.match)]));
  } else if (appData.teacher.stream === "Vocational") {
    const trades = [...new Set(list.map(s => s.vocationalTrade).filter(Boolean))];
    trades.forEach(tr => subRows.push([tr, list.filter(s => s.vocationalTrade === tr)]));
  }
  renderSummaryRows("subjectSummaryBody", subRows, "");
}

function shareStrengthSummary(toWhatsApp) {
  const list = getSummaryList();
  const isMinor = s => s.religion && s.religion !== "હિન્દુ" && s.religion !== "Hindu";
  const title = summaryMode === "enrolled" ? "કુલ નોંધાયેલ સંખ્યા પત્રક" : `આજની હાજર સંખ્યા પત્રક (${formatDDMMYYYY(currentDate)})`;
  let txt = `🏫 *${appData.teacher.school || "શાળા"}*\n📚 *${getCurrentClassLabel()}* - ${title}\n\n*📌 કેટેગરી મુજબ:*\n`;
  CATEGORIES.forEach(c => {
    const arr = list.filter(s => s.category === c);
    txt += `• ${c}: ${counts(arr)}\n`;
  });
  function counts(arr) {
    const b = arr.filter(s=>studentGender(s.gender)==="કુમાર").length;
    const g = arr.filter(s=>studentGender(s.gender)==="કન્યા").length;
    const missing = arr.length-b-g;
    return `કુમાર ${b}, કન્યા ${g}` + (missing ? `, લિંગ બાકી ${missing}` : "") + ` (કુલ ${arr.length})`;
  }
  txt += `*કુલ:* ${counts(list)}\n\n*🕌 લઘુમતી:* કુલ ${list.filter(isMinor).length}`;
  if (toWhatsApp) window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank");
  else { copyTextFallback(txt); showToast("સંખ્યા પત્રક કોપી થઈ ગયું!", "📋"); }
}

function studentColumns(){
  const std=String(appData.teacher.std),voc=appData.teacher.stream==="Vocational";
  const common=EXCEL_COLS.filter(c=>!["thirdLang","optionalSub","mathsType","firstLang","musicSlot9","tradeSlot9","vocationalTrade"].includes(c.key));
  if(SeniorSubjects.active())return [...common,...SeniorSubjects.fields()];
  const extra=EXCEL_COLS.filter(c=>std==="9"?["tradeSlot9","musicSlot9","vocationalTrade"].includes(c.key):
    ["thirdLang","optionalSub","mathsType"].includes(c.key)||(voc&&c.key==="vocationalTrade"));
  return [...common,...extra.map(c=>({...c,req:std==="10",...(c.key==="vocationalTrade"?{opts:VOCATIONAL_TRADES}:{})}))];
}
function studentSubjects(s){
  if(SeniorSubjects.active())return SeniorSubjects.labels(s);
  return String(appData.teacher.std)==="9"?ninthNames(s):tenthNames(s);
}

const EXCEL_COLS = [
  { key: "roll", header: "Roll No.", req: true, aliases: ["roll", "roll no", "roll no."] },
  { key: "grNo", header: "GR No.", req: true, aliases: ["gr", "gr no", "gr no.", "g.r. no"] },
  { key: "firstName", header: "Student Name", req: true, aliases: ["student name", "name", "નામ"] },
  { key: "fatherName", header: "Father Name", req: true, aliases: ["father name", "father's name", "પિતાનું નામ"] },
  { key: "surname", header: "Surname", req: true, aliases: ["surname", "અટક"] },
  { key: "motherName", header: "Mother Name", req: false, aliases: ["mother name", "mother's name"] },
  { key: "gender", header: "Gender", req: true, opts: ["કુમાર", "કન્યા"], aliases: ["gender", "male / female", "sex", "લિંગ", "male/female"] },
  { key: "birthDate", header: "Birth Date", req: false, note: "DD-MM-YYYY", aliases: ["birth date", "birthdate", "birth date (yyyy-mm-dd)"] },
  { key: "religion", header: "Religion", req: true, opts: RELIGIONS, aliases: ["religion", "cast"] },
  { key: "subCaste", header: "Sub Caste", req: false, aliases: ["sub caste", "sub-cast"] },
  { key: "category", header: "Category", req: true, opts: CATEGORIES, aliases: ["category"] },
  { key: "firstLang", header:"First Language", req:false, opts:["Gujarati","English"], aliases:["first language"] },
  { key: "thirdLang", header: "Third Language", req: false, opts: ["હિન્દી", "સંસ્કૃત"], aliases: ["third language", "hindi/sk"] },
  { key: "mathsType", header: "Mathematics", req: false, opts: ["Basic", "Standard"], aliases: ["mathematics", "maths", "maths (basic/standard)"] },
  { key: "optionalSub", header: "Optional Subject", req: false, opts: ["P.T.", "Computer", "Drawing", "Music"], aliases: ["optional subject", "pt / draw/ comp"] },
  { key:"musicSlot9",header:"Music Slot (8/9/10)",req:false,opts:["8","9","10"] },
  { key: "tradeSlot9", header:"Trade Slot (8/10)",req:false,opts:["8","10"] },
  { key: "vocationalTrade", header: "Vocational Trade", req: false, aliases: ["vocational trade", "trade"] },
  { key: "whatsapp", header: "WhatsApp", req: false, aliases: ["whatsapp", "whatsapp no"] },
  { key: "fatherMobile", header: "Father Mobile", req: false, aliases: ["father mobile", "father's mobile", "mobile number"] },
  { key: "uid", header: "UID", req: false, aliases: ["uid", "uid no."] },
  { key: "pen", header: "PEN", req: false, aliases: ["pen"] },
  { key: "apaar", header: "APAAR ID", req: false, aliases: ["apaar id", "apaar"] },
  { key: "joiningDate", header: "School Joining Date", req: false, note: "DD-MM-YYYY", aliases: ["school joining date", "joining date"] },
  { key: "primarySchoolType", header: "Primary School Type", req: false, opts: PRIMARY_TYPES, aliases: ["primary school type","primary type"] },
  { key: "minority", header: "Minority", req:false, opts:["Yes","No"] },
  { key: "minorityType", header: "Minority Type", req:false },
  { key: "disabilityPct", header: "Disability Percentage", req:false },
  { key: "prevSchool", header: "Previous School Name", req: false, aliases: ["previous school name"] },
  { key: "fatherProfession", header: "Father Profession", req: false, aliases: ["father profession", "father's profession"] },
  { key: "annualIncome", header: "Annual Income", req: false, aliases: ["annual income"] },
  { key: "childOfWidow", header: "Child of Widow", req: false, opts: ["No", "Yes"], aliases: ["child of widow"] },
  { key: "bpl", header: "BPL", req: false, opts: ["No", "Yes"], aliases: ["bpl"] },
  { key: "bplNo", header: "BPL No.", req: false, aliases: ["bpl no", "bpl no."] },
  { key: "disability", header: "Disability", req: false, opts: ["No", "Yes"], aliases: ["disability", "physical handicaped"] },
  { key: "address", header: "Address", req: false, aliases: ["address", "house / society"] },
  { key: "village", header: "Village / City", req: false, aliases: ["village / city", "village/city"] },
  { key: "taluka", header: "Taluka", req: false, aliases: ["taluka", "taluko"] },
  { key: "district", header: "District", req: false, aliases: ["district"] },
  { key: "pincode", header: "PIN Code", req: false, aliases: ["pin code", "pincode"] }
];

async function loadExcelJS() {
  if (window.ExcelJS) return new ExcelJS.Workbook();
  const urls = [
    "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js"
  ];
  for (const url of urls) {
    if (window.ExcelJS) break;
    await new Promise(resolve => {
      const s = document.createElement("script");
      s.src = url;
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }
  if (!window.ExcelJS) throw new Error("ExcelJS લોડ થઈ શક્યું નથી. ઇન્ટરનેટ તપાસો.");
  return new ExcelJS.Workbook();
}

async function downloadStudentExcel(mode) {
  try {
    showToast("Excel ફાઇલ તૈયાર થઈ રહી છે...", "⏳");
    const wb = await loadExcelJS();
    const sh = wb.addWorksheet("Students", { views: [{ state: "frozen", xSplit: 2, ySplit: 1 }] });
    const columns = studentColumns();
    const roster=getActiveStudents();
    if(mode==="filled"){
      const count=roster.reduce((n,s)=>Math.max(n,studentSubjects(s).length),0);
      for(let i=0;i<count;i++)columns.push({key:"preview"+i,header:"Subject "+(i+1)+" (Preview)",preview:i,note:"Auto • બદલવા માટે પસંદગીની કૉલમ વાપરો"});
    }
    sh.columns = columns.map(c => ({ header: c.header, key: c.key, width: Math.max(15, c.header.length + 5), style: { numFmt: "@" } }));
    sh.getRow(1).height = 26;

    if (mode === "filled") {
      roster.forEach(s => sh.addRow(columns.map(c => c.preview!=null?studentSubjects(s)[c.preview]||"":c.key==="musicSlot9"?musicSlot(s)||"":c.key==="tradeSlot9" ? ninthSlot(s)||"" : c.note==="DD-MM-YYYY" ? portalDay(s[c.key]) : s[c.key] || "")));
    }

    // A range keeps commas inside trade names and avoids Excel's 255-character inline list limit.
    if(columns.some(c=>c.key==="vocationalTrade")){
      const trades=wb.addWorksheet("Trades");
      VOCATIONAL_TRADES.forEach(name=>trades.addRow([name]));
      wb.definedNames.add("Trades!$A$1:$A$"+VOCATIONAL_TRADES.length,"TradeChoices");
    }
    const pinkFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
    const headFill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };

    columns.forEach((c, idx) => {
      const hCell = sh.getCell(1, idx + 1);
      hCell.font = { bold: true, color: { argb: c.req ? "FF881337" : "FFFFFFFF" } };
      hCell.fill = c.req ? pinkFill : headFill;
      hCell.alignment = { vertical: "middle", horizontal: "center" };

      if (mode === "blank" || c.opts) {
        for (let r = 2; r <= 301; r++) {
          const cell = sh.getCell(r, idx + 1);
          if (c.note==="DD-MM-YYYY") cell.numFmt="dd-mm-yyyy";
          if (mode==="blank" && c.req) {
            cell.fill = pinkFill;
            cell.border = { bottom: { style: "thin", color: { argb: "FFFDA4AF" } }, right: { style: "thin", color: { argb: "FFFDA4AF" } } };
          }
          if (c.opts) {
            cell.dataValidation = { type: "list", allowBlank: !c.req, formulae: c.key==="vocationalTrade"?["TradeChoices"]:['"' + c.opts.join(",") + '"'], showErrorMessage: true };
          }
        }
      }
    });

    const g = wb.addWorksheet("Guide");
    g.columns = [{ width: 26 }, { width: 16 }, { width: 48 }];
    g.addRow(["કોલમ (Field)", "નિયમ", "વિગત / વિકલ્પો"]);
    g.getRow(1).font = { bold: true };
    columns.forEach(c => {
      g.addRow([c.header, c.req ? "ફરજિયાત (Required)" : "વૈકલ્પિક", c.opts ? c.opts.join(" / ") : (c.note || "Text")]);
    });

    if(SeniorSubjects.active()){
      g.addRow(["વિષય પસંદગી",SeniorSubjects.science()?"A / B / AB":"Arts & Commerce",
        SeniorSubjects.science()?"A માટે Maths, B માટે Biology, AB માટે બંને. ABમાં પહેલો વિષય પસંદ કરો.":"વિષય 3–4 માટે બે અને 5–7 માટે ત્રણ અલગ વિષય પસંદ કરો."]);
      SeniorSubjects.catalogue().forEach(name=>g.addRow(["વિષય",name]));
    }
    const buf = await wb.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `Kavyam-Students-Std${appData.teacher.std || "10"}-${appData.teacher.div || "A"}-${mode}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    showToast(mode === "blank" ? "Blank Template ડાઉનલોડ થઈ ગઈ!" : "Active Students Excel ડાઉનલોડ થઈ ગઈ!", "✅");
  } catch (err) {
    showToast(err.message, "❌");
  }
}

async function fillGenderRanges(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const ranges = [];
  for (const [field, gender] of [["girls", "કન્યા"], ["boys", "કુમાર"]]) {
    const raw = form.elements[field].value.trim().replace(/[૦-૯]/g, d => "૦૧૨૩૪૫૬૭૮૯".indexOf(d));
    if (!raw) continue;
    const match = raw.match(/^(\d+)\s*(?:[-–—]|થી|to)\s*(\d+)$/i);
    if (!match || +match[1]<1 || +match[2]<+match[1] || !Number.isSafeInteger(+match[2])) {
      return showToast(gender+" માટે રોલ નંબર શરૂઆત-અંત પ્રમાણે લખો.", "⚠️");
    }
    ranges.push({from:+match[1], to:+match[2], gender, count:0});
  }
  ranges.sort((a,b)=>a.from-b.from);
  if (!ranges.length || ranges[1]?.from <= ranges[0].to) return showToast("રોલ નંબર લખો અને બંને શ્રેણી અલગ રાખો.", "⚠️");
  const edits = [], seen = new Set(), conflicts = [];
  for (const st of getActiveStudents()) {
    const roll = Number(st.roll);
    const range = ranges.find(r=>Number.isInteger(roll) && r.from<=roll && roll<=r.to);
    if (!range) continue;
    if (seen.has(roll)) return showToast("એક જ રોલ નંબર બે વાર છે "+roll, "⚠️");
    seen.add(roll);
    if (studentGender(st.gender)) {
      if (studentGender(st.gender)!==range.gender) conflicts.push(roll);
      continue;
    }
    edits.push([st,range.gender]);
    range.count++;
  }
  if (!edits.length) return showToast("આ રોલ નંબરમાં ખાલી નોંધ મળી નથી.", "⚠️");
  const preview = ranges.map(r=>r.gender+" · "+r.from+"–"+r.to+" → "+r.count+" ખાલી નોંધ").join("\n");
  const warning = conflicts.length ? "\nઅગાઉની અલગ નોંધ યથાવત્ રહેશે. રોલ "+conflicts.join(", ") : "";
  if (!confirm(getCurrentClassLabel()+"\n"+preview+warning+"\nઆ વર્ગમાં ફક્ત ખાલી લિંગ ભરવું છે?")) return;
  for (const [st,gender] of edits) st.gender=gender;
  form.reset();
  renderAllViews();
  await syncWithDrive(true);
}

async function importStudentExcel(repair = false) {
  try {
    const fileInput = document.getElementById(repair ? "genderExcel" : "studentExcelFile");
    const file = fileInput?.files?.[0];
    if (!file) { showToast("પહેલા .xlsx ફાઇલ પસંદ કરો", "⚠️"); return; }
    showToast("Excel ફાઇલ તપાસી રહ્યા છીએ...", "⏳");

    const wb = await loadExcelJS();
    await wb.xlsx.load(await file.arrayBuffer());
    const sh = wb.getWorksheet("Students") || wb.worksheets[0];
    if (!sh) throw new Error("Excel માં Students શીટ મળી નથી.");

    const columns=studentColumns();
    const colMap = {};
    for (let c = 1; c <= sh.columnCount; c++) {
      const h = String(sh.getCell(1, c).value ?? "").trim().toLowerCase();
      if (!h) continue;
      const match = columns.find(col => col.header.toLowerCase() === h || (col.aliases && col.aliases.includes(h)));
      if (match && !colMap[match.key]) colMap[match.key] = c;
    }

    if (repair) {
      if (!colMap.roll || !colMap.gender || (!colMap.grNo && !colMap.firstName)) throw Error("Roll No., Gender અને GR No. અથવા Student Name જરૂરી છે.");
      const repairs = [], seen = new Set();
      const clean = x => String(x ?? "").trim().toLowerCase().replace(/\s+/g," ");
      sh.eachRow((row,n)=>{
        if(n===1) return;
        const get = key => colMap[key] ? clean(row.getCell(colMap[key]).text) : "";
        const roll = Number(get("roll")), gender = studentGender(get("gender"));
        if (!roll) return;
        if (seen.has(roll)) throw Error("Excelમાં રોલ નંબર ફરી આવ્યો છે " + roll);
        seen.add(roll);
        const matches = getActiveStudents().filter(s=>Number(s.roll)===roll);
        if (!gender || matches.length!==1) return;
        const st = matches[0];
        if (studentGender(st.gender)) return;
        const gr = get("grNo"), full = [get("firstName"),get("fatherName"),get("surname")].filter(Boolean).join(" ");
        if (gr && st.grNo ? gr!==clean(st.grNo) : !full || full!==clean(st.name)) return;
        repairs.push([st,gender]);
      });
      if (!repairs.length) throw Error("ખાલી લિંગ માટે રોલ અને GR અથવા પૂરું નામ મેળ ખાતી નોંધ મળી નથી.");
      if(!confirm(`આ જ વર્ગની Excel છે તે તપાસો. ${repairs.length} વિદ્યાર્થીનું ફક્ત ખાલી લિંગ ભરવું છે?\n`+repairs.map(([s,g])=>s.roll+" · "+s.name+" → "+g).join("\n"))) return;
      for(const [st,gender] of repairs) st.gender=gender;
      fileInput.value="";
      renderAllViews();
      await syncWithDrive(true);
      return;
    }
    if (!colMap.roll || (!colMap.firstName && !colMap.surname)) {
      throw new Error("આ ફાઇલમાં 'Roll No.' અને 'Student Name' કોલમ મળ્યા નથી. કૃપા કરીને Blank Template વાપરો.");
    }

    const existingRolls = new Set(appData.students.map(s => Number(s.roll)));
    const added = [];
    let skippedDup = 0;

    sh.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      const obj = {};
      columns.forEach(c => {
        const colIdx = colMap[c.key];
        if (!colIdx) return;
        let val = row.getCell(colIdx).value;
        if (val && typeof val === "object" && val.text) val = val.text;
        if (val instanceof Date) val = val.toISOString().slice(0, 10);
        obj[c.key] = String(val ?? "").trim();
      });

      if (!obj.roll && !obj.firstName && !obj.surname) return;
      const roll = parseInt(obj.roll, 10);
      if (!roll) return;
      if (existingRolls.has(roll)) { skippedDup++; return; }

      const nine=String(appData.teacher.std)==="9";
      if(SeniorSubjects.active()){
        const problem=SeniorSubjects.validate(obj);
        if(problem)throw Error("Roll "+roll+" · "+problem);
      }
      if(String(appData.teacher.std)==="10"){
        obj.firstLang=appData.teacher.medium;
        for(const c of columns.filter(c=>["thirdLang","optionalSub","mathsType"].includes(c.key))){
          if(!c.opts.includes(obj[c.key]))throw Error("Roll "+roll+" · "+c.header+" તપાસો");
        }
      }
      if(nine && obj.musicSlot9 && !musicSlot(obj))throw Error("Roll "+roll+" માટે Music નો ક્રમ 8, 9 કે 10 રાખો અને Trade થી અલગ રાખો");
      if(nine && obj.tradeSlot9 && (!["8","10"].includes(obj.tradeSlot9)||!obj.vocationalTrade))
        throw Error("Roll "+roll+" માટે ટ્રેડ અને ક્રમ 8 અથવા 10 તપાસો");
      if (nine ? obj.vocationalTrade : appData.teacher.stream === "Vocational") {
        const tr = [...VOCATIONAL_TRADES,...LEGACY_TRADES].find(t=>t.toLowerCase()===String(obj.vocationalTrade).toLowerCase());
        if (!tr) throw Error("Roll "+roll+" માટે માન્ય Vocational Trade લખો");
        obj.vocationalTrade = tr;
        if(nine && !obj.tradeSlot9)throw Error("Roll "+roll+" માટે Trade Slot 8 અથવા 10 લખો");
      }
      existingRolls.add(roll);
      obj.roll = roll;
      obj.name = [obj.firstName, obj.fatherName, obj.surname].filter(Boolean).join(" ");
      added.push(normalizeStudentRecord(obj));
    });

    if (!added.length) {
      throw new Error(skippedDup ? `બધા ${skippedDup} રોલ નંબર પહેલેથી યાદીમાં હાજર છે.` : "ફાઇલમાં કોઈ નવા વિદ્યાર્થી મળ્યા નથી.");
    }

    const summaryMsg = `${added.length} નવા વિદ્યાર્થી મળ્યા${skippedDup ? ` (${skippedDup} ડુપ્લિકેટ રોલ છોડ્યા)` : ""}. ઉમેરવા છે?`;
    if (!confirm(summaryMsg)) return;

    appData.students.push(...added);
    if (fileInput) fileInput.value = "";
    renderAllViews();
    await syncWithDrive(true);
    showToast(`${added.length} વિદ્યાર્થીઓ Drive માં સેવ થઈ ગયા!`, "✅");
  } catch (err) {
    showToast(err.message, "❌");
  }
}

function openClassSettingsModal() {
  const isTen = String(appData.teacher.std) === "10";
  const subjects = SeniorSubjects.active()?SeniorSubjects.catalogue():["ગુજરાતી", "અંગ્રેજી", "ગણિત", "વિજ્ઞાન", "સામાજિક વિજ્ઞાન", "હિન્દી", "સંસ્કૃત", "P.T.", "Computer", "Drawing", "Music"];
  if (String(appData.teacher.std)==="9" || appData.teacher.stream==="Vocational") {
    if (String(appData.teacher.std)==="9") {
      subjects.splice(7,subjects.length,"Drawing","P.T.","Computer","Music");
      subjects.splice(2,0,...subjects.splice(5,2));
      if(appData.teacher.medium==="English")[subjects[0],subjects[1]]=[subjects[1],subjects[0]];
    }
    subjects.push(...new Set(getActiveStudents().map(s=>s.vocationalTrade).filter(Boolean)));
  }
  const cs = appData.classSettings;
  const body = document.getElementById("classSettingsBody");

  body.innerHTML = `
    ${isTen ? `
      <div class="bg-amber-50 p-3 rounded-xl border border-amber-200">
        <label class="block text-xs font-extrabold text-amber-900 mb-1">બોર્ડ સીટ નંબર પ્રિફિક્સ (દા.ત. B)</label>
        <input id="csPrefix" maxlength="2" value="${cs.seatPrefix || ""}" placeholder="B" class="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold uppercase">
      </div>` : ""}
    <div class="space-y-2">
      <p class="text-xs font-extrabold text-slate-700">વિષય શિક્ષકોના નામ</p>
      ${subjects.map(sub => `
        <div class="flex items-center gap-2">
          <span class="w-28 text-xs font-bold text-slate-600 shrink-0">${sub}</span>
          <input data-sub="${sub}" value="${(cs.subjectTeachers?.[sub] || "").replace(/"/g, "&quot;")}" placeholder="શિક્ષકનું નામ" class="cs-sub-inp flex-1 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-semibold">
        </div>`).join("")}
    </div>
    <button onclick="saveClassSettings()" class="w-full py-3 rounded-2xl bg-slate-900 hover:bg-indigo-800 text-white font-extrabold text-xs min-h-[44px]">
      💾 વર્ગ સેટિંગ્સ સાચવો
    </button>
  `;

  const m = document.getElementById("classSettingsModal");
  m.classList.remove("hidden");
  m.classList.add("flex");
}

function closeClassSettingsModal() {
  const m = document.getElementById("classSettingsModal");
  m.classList.add("hidden");
  m.classList.remove("flex");
}

async function saveClassSettings() {
  const pEl = document.getElementById("csPrefix");
  if (pEl) {
    const initial = pEl.value.trim().toUpperCase();
    if (!/^[A-Z]{0,2}$/.test(initial)) return showToast("એક કે બે અંગ્રેજી અક્ષર લખો", "⚠️");
    appData.classSettings.seatPrefix = initial;
  }
  const map = {};
  document.querySelectorAll(".cs-sub-inp").forEach(inp => {
    const val = inp.value.trim();
    if (val) map[inp.getAttribute("data-sub")] = val;
  });
  appData.classSettings.subjectTeachers = map;
  closeClassSettingsModal();
  renderClassRegisterTable();
  if (typeof renderSubjectTeachersSummary === "function") renderSubjectTeachersSummary();
  await syncWithDrive(true);
}
