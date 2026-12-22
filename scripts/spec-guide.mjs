// Site-specific guidance complements the upstream README without changing its source.
export function specGuide(repo, lang) {
  const related = ["intent-interview", "painless-spec", "user-stories", "one-word-one-thing"];
  if (!related.includes(repo)) return "";
  const ko = lang === "ko";
  const route = name => `/${name}/${ko ? "ko/" : ""}`;
  const labels = ko
    ? ["만들 것을 질문으로 정하기", "기능 명세와 동작 예시 쓰기", "사용자 이야기로 범위 나누기", "계획의 빈틈과 용어 확인하기"]
    : ["Clarify intent before building", "Write functional specs and behavior examples", "Split scope into user stories", "Review a plan and its shared terms"];
  const example = repo === "painless-spec" ? (ko ? `
<section aria-labelledby="spec-example">
<h2 id="spec-example">모호한 요청을 확인 가능한 예시로 바꾸기</h2>
<p>예시 요청: “저장한 글을 빨리 찾고 싶다.” 먼저 누가 찾는지와 검색할 범위를 정합니다. 아직 답이 없으면 결정된 사실처럼 쓰지 않습니다.</p>
<p>다음은 제품 요구사항이 아닌 연습용 가정입니다. 사용자는 자신이 저장한 글의 제목만 검색하고, 검색어 앞뒤 공백은 무시한다고 가정합니다.</p>
<ul><li>저장한 제목이 “회의 메모”이고 검색어가 “ 회의 ”이면 해당 글을 보여줍니다.</li><li>맞는 제목이 없으면 결과가 없다는 안내와 검색어를 바꾸는 방법을 보여줍니다.</li><li>다른 사용자의 저장 목록은 결과에 넣지 않습니다.</li></ul>
<p>미결정: 본문도 검색할지, 대소문자를 구분할지, 결과를 어떤 순서로 보여줄지 확인해야 합니다. 답을 받은 뒤 명세와 검증 예시를 함께 고칩니다.</p>
</section>` : `
<section aria-labelledby="spec-example">
<h2 id="spec-example">Turn a vague request into examples you can verify</h2>
<p>Example request: “Help me find saved articles quickly.” First establish who is searching and what they can search. Record unanswered questions instead of presenting assumptions as decisions.</p>
<p>This exercise uses hypothetical rules, not product requirements: search only titles in the current user's saved articles and ignore surrounding spaces.</p>
<ul><li>Given a saved title “Meeting notes”, searching for “ Meeting ” returns that article.</li><li>If no title matches, show an empty result with guidance to change the search.</li><li>Never include another user's saved articles in the results.</li></ul>
<p>Open questions: should the search include article text, ignore case, or use a particular result order? Update the spec and verification examples together after those decisions are made.</p>
</section>`) : "";
  return example + `<nav aria-label="${ko ? "명세 작성 관련 도구" : "Specification workflow tools"}"><h2>${ko ? "다음 작업에 맞는 도구" : "Choose the next step"}</h2><ul>${related.flatMap((name, i) => name === repo ? [] : [`<li><a href="${route(name)}">${labels[i]}</a></li>`]).join("")}</ul></nav>`;
}
