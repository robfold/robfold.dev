import {readFileSync} from "node:fs";
const {stages,books,debates} = JSON.parse(readFileSync(new URL("./club.json",import.meta.url)));
const root="/bookclub/";
const num=i=>String(i+1).padStart(2,"0");
const book=b=>root+b.slug+"/";
const issue=i=>root+"issues/"+num(i)+"/";
const stage=i=>root+"marketing/#m"+num(i);
export function clubPages(esc) {
  const pages=[];
  function page(path,title,description,body){
    pages.push({path,title:title+" · Rob",description,body:'<article class="club">'+body+'</article>'});
  }
  const breadcrumb='<a href="/bookclub/">북클럽</a>';
  const row=(ref,href,title,note)=>`<a class="cl-row" href="${href}"><small>${ref}</small><strong>${esc(title)}</strong><span>${esc(note)}</span></a>`;
  const issues=debates.map((d,i)=>row("ISSUE-"+num(i),issue(i),d.question,d.topic)).join("");
  const toc=stages.map(([name],i)=>row("M"+num(i),stage(i),name,books.filter(b=>b.stage===i).length+"권")).join("");
  page(root,"북클럽","마케팅 책 33권에서 서로 다른 답을 내놓는 여덟 가지 질문을 골랐습니다.",`
    <h1>북클럽</h1>
    <nav class="cl-nav"><a href="#fiction">픽션</a><a href="#nonfiction">논픽션</a><a href="#debates">논쟁 8</a></nav>
    <section id="nonfiction"><h2>논픽션</h2>
    <h3><a href="/bookclub/marketing/">마케팅</a> <small>33권</small></h3>
    <div class="cl-toc">${toc}</div>
    <h3>개발 <small>준비 중</small></h3></section>
    <section id="fiction"><h2>픽션</h2><h3>문학 <small>준비 중</small></h3></section>
    <section id="debates"><h2>논쟁</h2>${issues}</section>`);
  page(root+"marketing/","마케팅 읽기 순서","마케팅 책 33권을 질문에 따라 열두 단계로 묶었습니다.",`
    <div>${breadcrumb} / 논픽션</div><h1>마케팅</h1>
    <nav class="cl-nav"><a href="/bookclub/#debates">논쟁 8</a><a href="#editions">판본과 서점</a></nav>
    ${stages.map(([name,q,prompt],i)=>`<section id="m${num(i)}"><small>M${num(i)} / ${esc(name)}</small><h2>${esc(q)}</h2><p>${esc(prompt)}</p>
    ${books.map((b,k)=>b.stage===i?row(num(k),book(b),b.title,b.author):"").join("")}</section>`).join("")}
    <section id="editions"><h2>판본과 서점</h2>${books.map((b,i)=>row(num(i),book(b)+"#edition",b.title,b.editions.map(e=>e.lang).join(" · "))).join("")}</section>`);
  books.forEach((b,k)=>{
    const related=debates.map((d,i)=>d.sides.some(([j])=>j===k)?row("ISSUE-"+num(i),issue(i),d.question,d.topic):"").join("");
    page(book(b),b.title,b.context,`
    <div>${breadcrumb} / <a href="${stage(b.stage)}">M${num(b.stage)} · ${esc(stages[b.stage][0])}</a></div>
    <h1>${esc(b.title)}</h1><div>${esc(b.author)} · ${esc(b.alt)}</div>
    <section><h2>${esc(b.concept)}</h2><p>${esc(b.context)}</p><ol>${b.claims.map(c=>'<li>'+esc(c)+'</li>').join("")}</ol></section>
    <section><h2>같이 읽을 질문</h2><p>${esc(b.question)}</p>${related}</section>
    <section id="edition"><h2>판본과 서점</h2>${b.editions.map(e=>`<div>${esc(e.lang)} · ISBN ${esc(e.isbn)}</div>`).join("")}
    ${b.links.filter(l=>l.url).map(l=>row("↗",esc(l.url),l.store,l.kind)).join("")}</section>
    <nav class="cl-nav">${k?'<a href="'+book(books[k-1])+'">이전 책</a>':''}<a href="/bookclub/marketing/">전체 목록</a>${books[k+1]?'<a href="'+book(books[k+1])+'">다음 책</a>':''}</nav>`);
  });
  debates.forEach((d,i)=>page(issue(i),d.question,d.scenario,`
    <div>${breadcrumb} / <a href="/bookclub/#debates">논쟁</a> / ISSUE-${num(i)}</div>
    <h1>${esc(d.question)}</h1><p>${esc(d.scenario)}</p>
    ${d.sides.map(([k,c,choice,action,evidence],j)=>`<section><small>${j?"B":"A"} / ${esc(books[k].author)}</small><h2>${esc(choice)}</h2>
    <p>${esc(action)}</p><p>${esc(books[k].claims[c])} <a href="${book(books[k])}">《${esc(books[k].title)}》</a></p><h3>이 선택을 뒷받침하는 단서</h3><p>${esc(evidence)}</p></section>`).join("")}
    <section><h2>어떻게 확인할까?</h2><p>${esc(d.test)}</p></section>
    <nav class="cl-nav"><a href="/bookclub/#debates">논쟁 목록</a><a href="${issue((i+1)%debates.length)}">다음 논쟁</a></nav>`));
  return pages;
}
