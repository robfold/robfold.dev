"use strict";
const $=id=>document.getElementById(id);
const before="설정이 변경되어졌습니다.\n알림은 3~5분 안에 도착합니다.\n\n연결 상태를 확인하는 중입니다…";
const after="설정이 바뀌었습니다.\n알림은 3-5분 안에 도착합니다.\n\n연결 상태를 확인하고 있습니다.";
const field=$("text");
let english = document.documentElement.lang === "en";
const tr=(ko,en)=>english?en:ko;
const options=[...document.querySelectorAll("[data-en]")];
for (const e of options) e.dataset.ko=e.textContent;
function render() {
  const text=field.value, surface=$("surface").value, hits=check(text,surface);
  $("save").disabled=!text.trim();
  $("length-note").hidden=text.length<field.maxLength;
  $("before").setAttribute("aria-pressed",text===before);
  $("after").setAttribute("aria-pressed",text===after);
  syncSegments($("samples"));
  setBadgeTone($("sum"), text, hits.length);
  const words=text.trim()?text.trim().split(/\s+/).length:0;
  $("count").textContent=tr(words+"어절 · "+text.length+"/12000자",words+" words · "+text.length+"/12000");
  $("limit").textContent=tr("문장당 "+STE.limits[surface].eojeol+"어절",STE.limits[surface].eojeol+" words per sentence");
  $("sum").textContent=tr(hits.length+"건",hits.length+" found");
  const list=$("list");
  list.replaceChildren();
  if (!hits.length) {
    const p=document.createElement("p");
    p.className="blank";
    p.textContent=text.trim()?tr("검사한 규칙에서 경고가 없습니다. 뜻과 사실은 직접 확인하세요.","No flags in these checks. Review the meaning and facts."):tr("글을 입력하면 검사 결과가 여기에 나옵니다.","Enter a Korean sentence to begin.");
    list.append(p);
  }
  for (const hit of hits.slice(0,80)) {
    const btn=document.createElement("button");
    btn.className="hit";
    const a=document.createElement("small"), b=document.createElement("strong"), c=document.createElement("span");
    a.textContent=tr(hit.location+"행","Line "+hit.location)+"  /  "+hit.rule;
    b.textContent=tr(...names[hit.rule]);
    c.textContent=english?hit.en:hit.ko;
    btn.append(a,b,c);
    btn.onclick=()=>{
      const rows=text.split("\n");
      const start=hit.location===1?0:rows.slice(0,hit.location-1).join("\n").length+1;
      field.focus();
      field.setSelectionRange(start,start+rows[hit.location-1].length);
    };
    list.append(btn);
  }
  if(hits.length>80) list.append(tr("처음 80건만 표시합니다.","Showing the first 80 findings."));
}
function sample(value) {
  if (field.value.trim() && ![before,after].includes(field.value) && !confirm(tr("입력한 글을 지울까요?","Discard your text?"))) return;
  field.value=value;
  render();
  if(!value) field.focus();
}
function setLanguage() {
  document.documentElement.lang = tr("ko", "en");
  updateThemeLabel();
  for (const e of options) e.textContent = tr(e.dataset.ko, e.dataset.en);
  field.placeholder = tr("여기에 한국어 문장을 입력하세요.", "Paste Korean text here.");
  render();
}

// Keep the draft and findings in the same document, never in storage or the URL.
$("locale").onclick = (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  const locale = event.currentTarget;
  const other = locale.href;
  locale.href = location.pathname;
  locale.hreflang = document.documentElement.lang;
  history.replaceState(null, "", other);
  for (const a of document.querySelectorAll("a[data-other]")) {
    const current = a.getAttribute("href");
    a.href = a.dataset.other;
    a.dataset.other = current;
  }
  english = !english;
  document.title = tr("한국어 문장 검사기", "Korean writing checker") + " · Robfold";
  document.querySelector('link[rel="canonical"]').href = document.querySelector(`link[hreflang="${tr("ko","en")}"]`).href;
  setLanguage();
};
$("before").onclick=()=>sample(before);
$("after").onclick=()=>sample(after);
$("clear").onclick=()=>sample("");
field.oninput=render;
window.addEventListener("pageshow", render);
$("surface").onchange=render;
setLanguage();

// The exported image must never include the submitted text or matched excerpts.
function summaryImage(words, counts) {
  const canvas=document.createElement("canvas");
  canvas.width=1200;
  canvas.height=720;
  const ctx=canvas.getContext("2d");
  const probe=document.createElement("span");
  document.body.appendChild(probe);
  const paint=name=>{probe.style.color=`var(${name})`;return getComputedStyle(probe).color;};
  const ink=paint("--rf-color-fg-neutral");
  const blue=paint("--rf-color-fg-accent");
  const soft=paint("--rf-color-fg-neutral-muted");
  const paper=paint("--rf-color-bg-layer-default");
  const line=paint("--rf-color-stroke-neutral-muted");
  probe.remove();
  const entries=Object.entries(names);
  const values=Object.values(counts);
  const total=values.reduce((a,b)=>a+b,0);
  const max=Math.max(1,...values);
  function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function label(x,y,text,size,weight,color=ink) {
    ctx.font=weight+" "+size+"px -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif";
    ctx.fillStyle=color;
    ctx.fillText(text,x,y);
  }
  box(0,0,1200,720,paper);
  box(0,0,1200,12,blue);
  label(65,85,"robfold   /   STE-KO",34,750,blue);
  label(65,167,tr("한국어 문장 검사 결과","Korean writing check"),54,760);
  label(65,228,tr(words+"어절   ·   경고 "+total+"건",words+" words   ·   "+total+" flags"),31,550,soft);
  entries.forEach(([id,title],idx)=>{
    const x=65+550*Math.floor(idx/4), y=315+idx%4*79;
    const count=counts[id]||0;
    label(x,y,tr(...title),26,600);
    label(x+446,y,String(count),26,650,blue);
    box(x,y+15,485,7,line);
    box(x,y+15,485*count/max,7,blue);
  });
  box(65,613,1040,1,line);
  label(65,668,"github.com/robfold/ste-ko",25,650,blue);
  label(660,668,tr("경고는 문맥에 따라 판단하세요.","Review each flag in context."),22,500,soft);
  return canvas;
}
$("save").onclick=()=>{
  const s=field.value.trim();
  if (!s) return;
  const counts={};
  for (const {rule} of check(field.value,$("surface").value)) counts[rule]=(counts[rule]||0)+1;
  const link=document.createElement("a");
  link.download="robfold-ste-ko.png";
  link.href=summaryImage(s.split(/\s+/).length,counts).toDataURL("image/png");
  link.click();
};
