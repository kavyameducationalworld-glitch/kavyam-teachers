window.TaxDesk=(()=>{
  const {rules,calculate}=IncomeTax;
  const host=()=>document.getElementById('view-incomeTax');
  const money=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2});
  const rs=n=>'₹'+money.format(n);
  const employees=[['employee','Employee Name • કર્મચારીનું નામ'],['code','Employee Code • કોડ'],['office','Department / Office Name • વિભાગ'],['pan','PAN • છેલ્લા 4 અક્ષર']];
  const inputs=[
    ['basic','Basic Salary','મૂળ પગાર • Annual basic pay'],
    ['da','Dearness Allowance (DA)','મોંઘવારી ભથ્થું • Full DA'],
    ['hra','House Rent Allowance (HRA)','મકાન ભાડું • Fully taxable'],
    ['ta','TA & Other Taxable Allowances','કરપાત્ર મુસાફરી અને અન્ય ભથ્થાં'],
    ['bonus','Bonus / Arrears','Taxable bonus and back pay • બોનસ અને તફાવત'],
    ['bank','Bank Interest / FD Interest','બચત ખાતા અને FD પરનું વ્યાજ'],
    ['house','Taxable Income from House Property','Net positive after deductions • 30% ફરી કપાશે નહીં'],
    ['gain','Capital Gain','Net gains before equity threshold • નીચે પ્રકાર પસંદ કરો'],
    ['other','Other Taxable Income','Normal slab income only • Include ordinary dividends'],
    ['nps','Employer NPS Contribution','માત્ર નોકરીદાતાનો ફાળો • Exclude from 1–5'],
    ['paid','TDS / Advance Tax Already Paid','પહેલેથી ભરેલો કર • All tax credits paid']
  ];
  const gains=[
    ['short','Short-term equity • 20%','§196 • Eligible STT-paid shares, equity funds or business trusts'],
    ['long','Long-term equity • 12.5%','§198 • Eligible gains before ₹1,25,000 annual threshold'],
    ['ordinary','Slab-rate short-term gains','Only gains taxable at normal slab rates']
  ];
  const details=[
    ['eligibleDa','Eligible DA for NPS','Part of DA included for retirement benefits • Enter 0 if none'],
    ['otherFunds','Other employer contributions','Recognised PF + approved superannuation • Limit check only'],
    ['dividend','Dividend within other income','Ordinary dividend already in 9 • Surcharge cap only']
  ];
  const rows=[
    ['gross','Gross Salary • કુલ પગાર'],['standard','Less: Standard Deduction'],['net','Net Salary Income'],
    ['otherTotal','Total Other Income'],['gti','Gross Total Income'],['deduction','Less: Eligible Employer NPS (§124)'],
    ['taxable','Total Taxable Income • કરપાત્ર આવક'],['slab','Income Tax as per Slab'],['specialTax','Special Rate Income Tax'],
    ['before','Total Tax Before Rebate'],['rebate','Less: Tax Rebate (§156)'],['relief','Less: Marginal Relief on Rebate'],
    ['after','Tax After Rebate'],['surcharge','Add: Surcharge'],['surchargeRelief','Less: Surcharge Marginal Relief'],
    ['cess','Add: Health & Education Cess (4%)'],['annual','Total Annual Income Tax • વાર્ષિક કર'],
    ['paid','Less: TDS / Advance Tax Paid'],['payable','Net Tax Payable • બાકી કર'],['refund','Refund Amount • રિફંડ'],
    ['average','Average Monthly Tax'],['monthly','Remaining Monthly TDS']
  ];
  const cards=[['income','Gross Annual Income','blue'],['taxable','Total Taxable Income','blue'],['annual','Total Income Tax','orange'],
    ['paid','Tax Already Paid','blue'],['payable','Net Tax Payable','red'],['refund','Refund Amount','green'],['monthly','Remaining Monthly TDS','purple']];
  const disclaimer='Estimate for resident salaried individuals only. Excludes interest, penalties and unentered adjustments. Verify before filing.';
  const range=b=>b.end===Infinity?'Above '+rs(b.start):rs(b.start?b.start+1:0)+' – '+rs(b.end);
  const headers=['Income Slab','Tax Rate','Income Falling in Slab','Tax Amount'];
  function field([key,label,help]){
    const index=inputs.findIndex(a=>a[0]===key);
    return `<label><b>${index<0?'':(index+1)+'. '}${label}</b><span class="txAmount">₹<input name="${key}" type="text" inputmode="numeric" value="0" autocomplete="off"></span><small>${help}</small></label>`;
  }
  const grid=fields=>'<div class="txGrid">'+fields.map(field).join('')+'</div>';
  function mount(){
    const root=host();
    if(root.childElementCount)return;
    root.innerHTML=`<div class="txHero"><div>Financial Year ${rules.year} | New Tax Regime</div>
      <h2>INCOME TAX CALCULATOR</h2><p>Enter all amounts on an annual basis in Indian Rupees.</p></div>
      <form autocomplete="off" novalidate>
      <section><h3>Employee Details • કર્મચારીની માહિતી <small>Optional</small></h3>
      <div class="txGrid">${employees.map(([key,label])=>`<label>${label}<input name="${key}" maxlength="70" ${key==='pan'?'readonly':''} autocomplete="off"></label>`).join('')}
      <label>Financial Year<input readonly value="FY ${rules.year}"></label><label>Tax Regime<input readonly value="New Regime"></label></div></section>
      <section><h3>A • Salary Income / પગાર</h3><p>Enter employer NPS only in box 10. પગારમાં NPSનો ફાળો બે વાર ન ગણવો.</p>
      ${grid(inputs.slice(0,5))}</section>
      <section><h3>B • Other Income / અન્ય આવક</h3>${grid(inputs.slice(5,9))}
      <div class="txGains" hidden><h4>Capital gains • Split the amount in box 8</h4>${grid(gains)}
      <label class="txCheck"><input name="unsupported" type="checkbox">Other or uncertain category, including property LTCG, losses or special adjustments</label></div></section>
      <section><h3>C • NPS & Tax Paid / ભરેલો કર</h3><div class="txGrid">${inputs.slice(9).map(field).join('')}
      <label>Remaining Salary Months<select name="months">${Array.from({length:12},(_,i)=>`<option ${i===11?'selected':''}>${i+1}</option>`).join('')}</select><small>બાકીના પગારના મહિના • Monthly TDS</small></label></div>
      <h4>Eligibility & surcharge details • જ્યાં લાગુ પડે ત્યાં ભરો</h4>${grid(details)}
      <p>Employer NPS deduction up to 14% × (Basic + eligible DA). No personal investments, HRA exemption or home loan deductions. Enter whole rupees.</p></section>
      <div class="txActions"><button type="submit">Calculate Tax</button><button type="button" data-op="reset">Reset All</button>
      <button type="button" data-op="print">Print Report</button><button type="button" data-op="pdf">Download PDF</button></div>
      </form><div role="alert" hidden></div><div class="txOutput"></div>
      <section class="txNotes"><b>Estimate • અંદાજ</b><p>${disclaimer}</p>
      <p>For ordinary salary and positive taxable income only. Check special cases with a tax professional. This estimate has not been independently verified against every provision of the 2025 Act. Excludes business, agricultural income, loss adjustments, foreign credits, arrears relief, perquisite adjustments and unlisted special-rate cases. Do not use for non-residents.</p>
      <p>Private • ગણતરી આ બ્રાઉઝરમાં જ થાય છે. Logout clears entries. Save downloaded files securely.</p>
      <a href="https://www.incometaxindia.gov.in/income-tax-act-2025" target="_blank" rel="noreferrer">Income-tax Act, 2025</a> ·
      <a href="https://www.indiabudget.gov.in/doc/memo.pdf" target="_blank" rel="noreferrer">Budget 2026–27</a></section>`;
    const form=root.querySelector('form'),f=form.elements,out=root.querySelector('.txOutput'),alert=root.querySelector('[role=alert]');
    window.PortalMenu?.fillIdentity();
    const extra=root.querySelector('.txGains');
    const controls=[...form.querySelectorAll('.txAmount input')];
    const value=el=>Number(el.value.replaceAll(',',''));
    const warn=msg=>{alert.hidden=!msg;alert.textContent=msg};
    function update(){
      extra.hidden=!(value(f.gain)>0);
      const x={months:Number(f.months.value),unsupported:!extra.hidden&&f.unsupported.checked};
      for(const el of controls)x[el.name]=extra.hidden&&extra.contains(el)?0:value(el);
      let r;
      try{
        if(controls.some(el=>!el.closest('[hidden]')&&el.getAttribute('aria-invalid')==='true'))throw Error('Enter non-negative whole rupees, up to 11 digits. અમાન્ય રકમ સુધારો.');
        r=calculate(x);
        warn('');
      }catch(err){warn(err.message);out.replaceChildren()}
      form.querySelectorAll('[data-op=pdf],[data-op=print]').forEach(b=>b.disabled=!r);
      if(!r)return;
      const message=[!r.annual?'Congratulations! Your Income Tax is ZERO.':'',r.refund?'Estimated Refund: '+rs(r.refund):r.payable?'Remaining Tax Payable: '+rs(r.payable):''].filter(Boolean).join(' • ');
      out.innerHTML=`<section><h3>Tax Calculation • કર ગણતરી</h3><table><tbody>
      ${rows.map(([key,label],i)=>`<tr class="${['taxable','annual','payable','refund','monthly'].includes(key)?'txTotal':''}"><th scope="row">${i+1}. ${label}</th><td data-total="${key}">${rs(r[key])}</td></tr>`).join('')}</tbody></table></section>
      <section><h3>Slab-wise Tax • સ્લેબ પ્રમાણે કર</h3><table class="txBands"><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
      <tbody>${r.bands.map(b=>`<tr><td>${range(b)}</td><td>${b.pct}%</td><td>${rs(b.amount)}</td><td>${rs(b.tax)}</td></tr>`).join('')}
      <tr class="txTotal"><th colspan="2">Total</th><td>${rs(r.normal)}</td><td>${rs(r.slab)}</td></tr></tbody></table>
      ${x.gain?`<p>Equity after applicable thresholds • STCG ${rs(r.shortBase)} × 20% · LTCG ${rs(r.longBase)} × 12.5%</p>`:''}</section>
      <section><h3>Annual Summary • સારાંશ</h3><div class="txCards">${cards.map(([k,label,color])=>`<div class="${(k==='annual'||k==='payable')&&!r[k]?'green':color}">${label}<strong>${rs(r[k])}</strong></div>`).join('')}</div>
      <p class="txMessage ${r.payable?'red':'green'}" role="status">${message||'Tax paid in full'}</p></section>`;
      return {r,x,info:employees.map(([key,label])=>[label,f[key].value.trim()||'–'])};
    }
    for(const el of controls){
      el.onfocus=()=>{if(el.getAttribute('aria-invalid')!=='true')el.value=value(el)?el.value.replaceAll(',',''):''};
      el.onblur=()=>{if(el.getAttribute('aria-invalid')!=='true')el.value=money.format(value(el))};
    }
    form.oninput=e=>{
      const el=e.target;
      if(controls.includes(el)){
        const str=el.value.trim().replace(/[૦-૯]/g,d=>'૦૧૨૩૪૫૬૭૮૯'.indexOf(d));
        const ok=/^\d{0,11}$/.test(str)||/^\d{1,3}(,\d\d)*,\d{3}$/.test(str)&&str.replaceAll(',','').length<=11;
        el.setAttribute('aria-invalid',String(!ok));
        if(ok && str.replaceAll(',','')!==el.value)el.value=str.replaceAll(',','');
        if(el===f.gain&&ok&&!value(el)){
          gains.forEach(([k])=>{f[k].value='0';f[k].removeAttribute('aria-invalid')});
          f.unsupported.checked=false;
        }
      }
      update();
    };
    form.onkeydown=e=>{
      if(e.key!=='Enter'||e.target.tagName!=='INPUT'||e.target.type==='checkbox')return;
      e.preventDefault();
      const fields=[...form.elements].filter(el=>!el.readOnly&&el.offsetWidth);
      fields[fields.indexOf(e.target)+1]?.focus();
    };
    form.onsubmit=e=>{e.preventDefault();(update()?out:alert).scrollIntoView({block:'start'})};
    form.querySelector('[data-op=reset]').onclick=()=>{
      if(confirm('Reset all entries? બધી વિગતો સાફ કરવી છે?')){clear();mount();root.scrollIntoView()}
    };
    for(const op of ['print','pdf'])form.querySelector('[data-op='+op+']').onclick=async e=>{
      const snapshot=update();
      if(!snapshot)return;
      const btn=e.currentTarget;
      btn.disabled=true;
      try{await report(op,snapshot,form)}
      catch{warn('Report unavailable. Allow pop-ups for printing or retry the PDF download.')}
      finally{if(form.isConnected)updateButtons()}
    };
    function updateButtons(){form.querySelectorAll('[data-op=pdf],[data-op=print]').forEach(b=>b.disabled=!out.childElementCount)}
    update();
  }
  function clear(){host()?.replaceChildren()}

  // Draw Gujarati with the browser's text shaper. Both actions use identical A4 pages.
  async function report(op,{r,x,info},form){
    const popup=op==='print'?window.open('','_blank'):null;
    if(op==='print'&&!popup)throw Error('Popup blocked');
    const logo=new Image();
    logo.crossOrigin='anonymous';
    logo.src='./print-logo.png';
    await Promise.all([document.fonts.ready,logo.decode().catch(()=>{})]);
    if(!form.isConnected){popup?.close?.();return}
    const date=new Date().toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'});
    function page(num){
      const canvas=document.createElement('canvas');
      canvas.width=1654;canvas.height=2338;
      const ctx=canvas.getContext('2d');
      ctx.scale(2,2);
      const navy='#182c4c';
      function fill(y,h,color){ctx.fillStyle=color;ctx.fillRect(42,y,743,h)}
      function text(value,x,y,size=14,width=700,bold=false,right=false,color=navy){
        ctx.font=(bold?'700 ':'400 ')+size+'px Arial, "Noto Sans Gujarati", sans-serif';
        ctx.textAlign=right?'right':'left';ctx.fillStyle=color;
        ctx.fillText(value,x,y,width);
      }
      ctx.fillStyle='white';ctx.fillRect(0,0,827,1169);
      if(logo.naturalWidth)ctx.drawImage(logo,42,32,65,65);
      text('KAVYAM EDUCATIONAL WORLD',120,54,15,420,true);
      text('Income Tax Calculator • આવકવેરો',120,84,23,460,true);
      text('FY '+rules.year+'  |  New Regime',778,53,14,200,true,true);
      text(date+'    •    '+num+' / 2',778,82,14,200,false,true);
      let y=112;
      function title(s){fill(y,31,navy);text(s,53,y+21,15,710,true,false,'white');y+=31}
      function row(a,b,h=30,bold=false){
        fill(y,h-1,bold?'#e0e7ff':'#f4f7fb');
        text(a,53,y+h/2+5,14,355,bold);
        text(b,773,y+h/2+5,14,354,true,true);
        y+=h;
      }
      if(num===1){
        title('Employee details • કર્મચારીની માહિતી');
        info.forEach(([a,b])=>row(a,b,35));
        title('Annual entries • વાર્ષિક રકમ');
        [...inputs,...details,...(x.gain?gains:[])].forEach(([key,label])=>row(label,rs(x[key]),34));
        row('Remaining salary months',x.months,34);
        row('Gross annual income',rs(r.income),38,true);
        row('Total income tax',rs(r.annual),38,true);
        row('Net payable / Refund',rs(r.payable)+' / '+rs(r.refund),38,true);
        row('Remaining monthly TDS',rs(r.monthly),38,true);
        if(x.gain)text('Equity after thresholds   •   STCG '+rs(r.shortBase)+' × 20%    |    LTCG '+rs(r.longBase)+' × 12.5%',50,y+26,14);
      }else{
        title('Tax computation • કર ગણતરી');
        rows.forEach(([key,label],i)=>row((i+1)+'. '+label,rs(r[key]),28,['taxable','annual','payable','refund','monthly'].includes(key)));
        title('Normal income • Slab-wise tax');
        const bands=[headers,...r.bands.map(b=>[range(b),b.pct+'%',rs(b.amount),rs(b.tax)]),['Total','',rs(r.normal),rs(r.slab)]];
        bands.forEach((values,i)=>{
          fill(y,30,i===0||i===8?'#e0e7ff':'#f4f7fb');
          values.forEach((s,j)=>text(s,[53,389,598,773][j],y+20,14,[230,94,193,160][j],i===0||i===8,j>0));
          y+=31;
        });
      }
      text(disclaimer,42,1126,13,743);
      return canvas;
    }
    const pages=[page(1),page(2)];
    if(popup){
      popup.document.write(`<!doctype html><meta charset="utf-8"><title>Income Tax Report</title>
        <style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:100%;max-width:210mm;margin:auto}img+img{break-before:page}</style>
        ${pages.map(c=>'<img alt="Income tax report" src="'+c.toDataURL()+'">').join('')}
        <script>window.onload=()=>window.print()<\/script>`);
      popup.document.close();
      return;
    }
    if(!window.PDFLib)await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='./vendor/pdf-lib.min.js';script.onload=resolve;script.onerror=reject;document.head.append(script);
    });
    const pdf=await window.PDFLib.PDFDocument.create();
    for(const c of pages){
      const img=await pdf.embedPng(c.toDataURL());
      pdf.addPage([595.28,841.89]).drawImage(img,{x:0,y:0,width:595.28,height:841.89});
    }
    const blob=new Blob([await pdf.save()],{type:'application/pdf'});
    if(!form.isConnected)return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);link.download='Income-Tax-'+rules.year+'.pdf';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  return {mount,clear};
})();
