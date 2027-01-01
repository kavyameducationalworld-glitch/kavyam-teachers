const portalPrintCredit = "By: Manish Sir (Bai Avabai Highschool, Valsad) | Kavyam Classes | Mob: 9099883075 | Created with Kavyam Educational World";
const portalBrandHTML = '<div class="portalBrand" style="display:none"><img alt="" src="'+new URL("./print-logo.png",document.baseURI).href+'"><div>'+portalPrintCredit+'</div></div>';
const portalPrintFooterCSS = `
  @page {
    margin: 7mm 7mm 16mm;
    @bottom-left {content:" "}
    @bottom-center {
      content:"◆   ${portalPrintCredit}   ◆";
      margin:2mm 0 4mm; padding:0 4mm;
      white-space:nowrap; font:bold 8.4pt "Times New Roman",serif;
      color:#172c55; border:1mm double #23416c; border-radius:2mm;
      background:#f4f9ff; print-color-adjust:exact;
    }
    @bottom-right {content:" "}
  }
  html body:has(> .portalBrand) > .portalBrand {
    display:block!important; visibility:visible!important; height:0!important;
    pointer-events:none; print-color-adjust:exact; -webkit-print-color-adjust:exact;
  }
  .portalBrand img,.portalBrand div {
    visibility:visible!important; position:fixed; z-index:2147483646;
  }
  .portalBrand img {
    width:96mm; height:96mm; left:50%; top:50%; transform:translate(-50%,-50%);
    opacity:.085;
  }
  .portalBrand div {
    display:${"CSSMarginRule" in window ? "none" : "block"}; bottom:-11mm; left:1%; right:1%; text-align:center; white-space:nowrap;
    color:#172c55; font:bold 8.4pt/7mm "Times New Roman",serif;
    border:1mm double #23416c; border-radius:2mm; background:#f4f9ff;
  }
  .portalBrand div:before,.portalBrand div:after {
    content:"◆"; color:#984414; position:absolute; left:2.5mm;
  }
  .portalBrand div:after {left:auto;right:2.5mm}
`;
const footerStyle = document.createElement("style");
footerStyle.media = "print";
footerStyle.textContent = portalPrintFooterCSS;
document.head.append(footerStyle);
document.body.insertAdjacentHTML("beforeend",portalBrandHTML);
const portalLogo = document.querySelector(".portalBrand img");

function drawPrintBrand(ctx,x,y,w,h,page) {
  ctx.save();
  const size=Math.min(w,y)*.48;
  if(portalLogo.naturalWidth){
    ctx.globalAlpha=.085;
    ctx.globalCompositeOperation="multiply";
    ctx.drawImage(portalLogo,x+(w-size)/2,(y-size)/2,size,size);
    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=1;
  }
  ctx.translate(x,y);
  ctx.fillStyle="#f4f9ff";ctx.fillRect(0,0,w,h);
  ctx.strokeStyle="#23416c";ctx.lineWidth=h*.05;ctx.strokeRect(0,0,w,h);
  ctx.lineWidth=h*.025;ctx.strokeRect(3,3,w-6,h-6);
  ctx.textBaseline="middle";ctx.textAlign="center";ctx.fillStyle="#172c55";
  ctx.font="bold "+h*.4+"px Times New Roman";
  ctx.fillText(portalPrintCredit,w/2,h/2,w*.78);
  ctx.font="bold "+h*.31+"px Arial";ctx.fillText(page,w*.944,h/2,w*.084);
  ctx.fillStyle="#984414";ctx.fillText("◆",w*.055,h/2);
  ctx.restore();
}

// School marksheets and results have no portal logo or promotional footer.
const schoolCredit = "Created with Kavyam Educational World";
const schoolCreditHTML = "CSSMarginRule" in window ? "" : '<div class="schoolCredit">'+schoolCredit+'</div>';
const schoolCreditCSS = `
  @page {
    margin:7mm 7mm 16mm;
    @bottom-left {content:" "}
    @bottom-center {content:" "}
    @bottom-right {
      content:"${schoolCredit}";
      text-align:right; white-space:nowrap;
      font:italic 7pt "Times New Roman",serif; color:#666; print-color-adjust:exact; -webkit-print-color-adjust:exact;
    }
  }
  .schoolCredit {display:none}
  @media print {
    .schoolCredit {display:block;position:fixed;bottom:-9mm;right:0;
      font:italic 7pt "Times New Roman",serif;color:#666;print-color-adjust:exact}
  }
`;
