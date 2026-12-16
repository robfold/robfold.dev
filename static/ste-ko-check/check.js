"use strict";
const vocab = STE.dictionary.map(([rule, word, fix]) => [new RegExp(rule), word, fix]);
const passive = new RegExp(STE.DOUBLE_PASSIVE, "g");
// Python matches Unicode decimal digits with \d. JavaScript needs the Nd property.
const range = new RegExp(STE.TILDE_RANGE.replaceAll("\\d", "\\p{Nd}"), "u");
const ellipsis = new RegExp(STE.ELLIPSIS_END);
const echo = new RegExp(STE.ECHO_OPEN);
const sentences = s => s.split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(Boolean);
const clean = s => s.replace(/`[^`]*`/g," ").replace(/\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/[*_#]/g,"");
function prose(text) {
  let fence = false, front = false;
  const lines = [];
  text.split("\n").forEach((raw, i) => {
    if (raw.startsWith("```")) { fence = !fence; return; }
    if (!i && raw.trim()==="---") { front = true; return; }
    if (front) { if (raw.trim()==="---") front = false; return; }
    if (!fence && raw.trim() && !/^[|>]/.test(raw.trimStart())) lines.push([i+1,raw]);
  });
  return lines;
}
function check(text, surface) {
  const {eojeol,para} = STE.limits[surface];
  const hits = [];
  let last, run=0;
  function add(line,rule,ko,en,location=line) { hits.push({line,rule,ko,en,location}); }
  for (const [line,raw] of prose(text)) {
    const s=clean(raw);
    const list=/^\s*(?:[-*+]|\d+\.)\s/.test(raw);
    for (const sent of sentences(s.replace(/^\s*(?:[-*+]|\d+\.)\s+/,""))) {
      const words=sent.split(/\s+/);
      if (words.length>eojeol) add(line,"4.1",words.length+"어절 · 상한 "+eojeol+"어절",words.length+" words · limit "+eojeol);
      if (!list && !raw.trimStart().startsWith("#")) {
        const tail=words.at(-1).replace(/[.!?]+$/,"");
        run=tail===last ? run+1 : 1;
        last=tail;
        if (run>=3) add(line,"4.8","‘"+tail+"’로 "+run+"번 연속 끝납니다.",run+" sentences end in “"+tail+"”.");
      }
    }
    for (const [match] of s.matchAll(passive)) add(line,"3.2","‘"+match+"’에서 피동 표현을 하나 덜어 보세요.","Simplify the passive form “"+match+"”.");
    if (range.test(s)) add(line,"8.1","범위에 붙은 물결표를 붙임표(-)로 바꿔 보세요.","Use a hyphen for numeric ranges in Markdown.");
    if (ellipsis.test(s.trimEnd())) add(line,"8.5","문장 끝의 말줄임표를 확인하세요.","Check the trailing ellipsis.");
    if (surface==="대화" && echo.test(s.trim())) add(line,"10.4","첫머리를 덜고 답부터 써 보세요.","Try opening with the answer.");
    for (const [pattern,word,fix] of vocab) {
      const m=pattern.exec(s);
      if (m) {
        const hasPeriod=m[0]==="최근" && /최근\s*\d+\s*(일|시간|개월|주|분|년)/.test(s);
        add(line,"1.3",hasPeriod ? "‘최근’ 뒤에 기간이 있다면 그대로 두세요." : "‘"+m[0]+"’ 대안 · "+fix,
          hasPeriod ? "Keep 최근 if the time period is already specified." : "Check “"+m[0]+"” · "+fix);
        break;
      }
    }
  }
  let offset=0;
  for (const block of text.split(/\n\s*\n/)) {
    const start=text.indexOf(block,offset);
    offset=start+block.length;
    if (/^\s*(?:```|\||>|#|[-*+]\s|\d+\.\s)/.test(block)) continue;
    const n=sentences(clean(prose(block).map(x=>x[1]).join(" "))).length;
    if (n>para) add(0,"4.7","한 문단에 "+n+"문장 · 상한 "+para+"문장",n+" sentences · limit "+para+" per paragraph",text.slice(0,start).split("\n").length);
  }
  return hits.sort((a,b)=>a.line-b.line||a.rule.localeCompare(b.rule));
}
const $=id=>document.getElementById(id);
const names={"1.3":["어휘","Vocabulary"],"3.2":["이중피동","Double passive"],"4.1":["문장 길이","Sentence length"],"4.7":["문단 길이","Paragraph length"],"4.8":["종결 반복","Repetition"],"8.1":["숫자 범위","Numeric range"],"8.5":["말줄임표","Ellipsis"],"10.4":["대화 첫머리","Chat opening"]};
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
  const ink="#152136",blue="#244acb",soft="#50607a";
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
  box(0,0,1200,720,"#f8f8f5");
  box(0,0,1200,12,blue);
  label(65,85,"robfold   /   STE-KO",34,750,blue);
  label(65,167,tr("한국어 문장 검사 결과","Korean writing check"),54,760);
  label(65,228,tr(words+"어절   ·   경고 "+total+"건",words+" words   ·   "+total+" flags"),31,550,soft);
  entries.forEach(([id,title],idx)=>{
    const x=65+550*Math.floor(idx/4), y=315+idx%4*79;
    const count=counts[id]||0;
    label(x,y,tr(...title),26,600);
    label(x+446,y,String(count),26,650,blue);
    box(x,y+15,485,7,"#dde2ed");
    box(x,y+15,485*count/max,7,blue);
  });
  box(65,613,1040,1,"#ccd1d9");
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
