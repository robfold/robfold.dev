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
const names={"1.3":["어휘","Vocabulary"],"3.2":["이중피동","Double passive"],"4.1":["문장 길이","Sentence length"],"4.7":["문단 길이","Paragraph length"],"4.8":["종결 반복","Repetition"],"8.1":["숫자 범위","Numeric range"],"8.5":["말줄임표","Ellipsis"],"10.4":["대화 첫머리","Chat opening"]};
