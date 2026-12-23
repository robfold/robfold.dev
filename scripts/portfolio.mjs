// Static routes keep articles, navigation and examples readable without a client router.
import { action, badge, designGuide } from "./seed.mjs";

export const portfolioPaths = {
  system: { ko: "/ko/design/", en: "/design/" },
  home: { ko: "/ko/", en: "/" },
  story: { ko: "/ste-ko/", en: "/ste-ko/en/" },
  checker: { ko: "/ste-ko-check/", en: "/ste-ko-check/en/" },
};

const specPath = "/blob/v0.8.0/SPEC.md";
const profileKo = {
  bio: "제품을 만들고 알리는 일을 합니다.",
  work: ["누가 무엇에 돈을 내는지 살피고,", "반복되는 일은 AI와 코드로 줄입니다."],
};

const profileProjects = [
  {
    repo: "ste-ko", name: "STE-KO",
    path: specPath + "#62-사실-추론-미확인을-구분한다-필수",
    ko: {
      description: ["기술 문서와 AI 답변을 위한", "한국어 글쓰기 규격입니다."],
      example: [
        "“로그는 아직 못 봤어”를", "“로그를 확인하고 있습니다”로 바꾸면,",
        "시작하지 않은 일을", "진행 중이라고 보고하게 됩니다.", "이런 차이를 예문으로 정리했습니다."
      ],
      link: "규칙 6.2 원문",
    },
    en: {
      description: "A Korean writing guide for technical documentation and AI responses.",
      example: "If “I haven’t checked the logs yet” becomes “I’m checking the logs,” the reader thinks work has started. STE-KO covers distinctions like this.",
      link: "Read rule 6.2 in Korean",
    },
  },
  {
    repo: "intent-interview", name: "intent-interview",
    path: "/blob/main/examples/sales.ko.md",
    ko: {
      description: ["AI가 작업을 시작하기 전에", "객관식 질문을 하나씩 합니다."],
      example: [
        "“영업팀 화면이 필요해”라고 하면,", "담당자가 오늘 연락할 고객을 찾을지,",
        "팀장이 밀린 거래를 살필지 묻습니다."
      ],
      link: "영업팀 대화 예시",
    },
    en: {
      description: "An AI agent skill that asks one multiple-choice question at a time before work starts.",
      example: "Ask for a sales dashboard and it asks who will use it. Does a rep need a list of people to call today, or does a manager need to spot stalled deals in a team meeting?",
      link: "Read the sales interview in Korean",
    },
  },
];

const shapes = {
  gh: '<path fill="currentColor" stroke="none" d="M12 .9a11.4 11.4 0 0 0-3.6 22.2c.6.1.8-.2.8-.6v-2.1c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.7 2.7 1.2 3.4.9.1-.7.4-1.2.8-1.5-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11.1 11.1 0 0 1 5.8 0c2.2-1.5 3.1-1.2 3.1-1.2.7 1.6.3 2.8.2 3.1.7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .4.2.7.8.6A11.4 11.4 0 0 0 12 .9Z"/>',
  external: '<path d="M5 19 19 5M6 5h13v13"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
  mail: '<rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="m3 6 9 7 9-7"/>',
  x: '<path fill="currentColor" stroke="none" d="M18.5 2H22l-7.65 8.75L23.3 22h-7.02l-5.48-6.9L4.8 22H1.2l7.9-9.05L.62 2H7.8l4.92 6.44ZM17.5 20h2.05L6.72 4H4.56Z"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2.6"/><path d="M4.5 15.5A2 2 0 0 1 3 13.6V5a2 2 0 0 1 2-2h8.6c1 0 1.7.5 1.9 1.5"/>',
  secure: '<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  minus: '<path d="M5 12h14"/>',
  theme: '<g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></g><path class="moon" d="M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z"/>',
  lines: '<path d="M3 6h18M3 12h18M3 18h18"/>',
};
const mark = '<svg viewBox="0 0 36 40" width="26" height="29" fill="none" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="M1 40V0h18a13.6 13.6 0 0 1 0 27.2h-7V40zM12 9.55v8.1h7a4.05 4.05 0 0 0 0-8.1Z"/><path d="M14 29h5q2.5 0 5.2-.8L35.5 40H21L14 31.2Z" fill="currentColor"/></svg>';
const icon = (name, size = 19) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]}</svg>`;

const examples = [
  ["진행 상태", "Status", "로그는 아직 못 봤어.", "I haven’t checked the logs yet.", "로그를 <del>확인하고 있습니다.</del>", "로그는 아직 <ins>확인하지 못했습니다.</ins>", "‘아직 못 봤다’를 ‘확인 중’으로 바꾸면 시작하지 않은 일이 진행 중인 것처럼 보입니다.", "The first version says work has started. The source only says the logs have not been checked.", "6.2", "L320-L332"],
  ["수량과 시각", "Quantities", "오후 3시 50분에 30상자 중 26상자를 트럭에 실었어.", "At 3:50 p.m., 26 of 30 boxes were loaded.", "<del>대부분</del> 트럭에 실었습니다.", "<ins>오후 3시 50분에 30상자 중 26상자</ins>를 실었습니다.", "‘대부분’으로 줄이면 수량과 시각이 사라집니다. 실은 수와 전체 수를 함께 씁니다.", "The first version loses the time and the counts. Keep the quantity loaded, the total, and the time.", "6.3", "L334-L343"],
  ["이중피동", "Phrasing", "설정이 변경되어졌습니다.", "The setting has changed.", "설정이 <del>변경되어졌습니다.</del>", "설정이 <ins>바뀌었습니다.</ins>", "‘변경되어졌습니다’처럼 피동 표현이 겹치면 한 번만 씁니다. 이 표현은 검사기도 찾습니다.", "Both sentences report the same change. The second removes a double passive that the checker can flag.", "3.2", "L174-L179"]
];

function ext(url, label, cls = "", arrow = true) {
  return `<a href="${url}" class="outside ${cls}" rel="noopener noreferrer" target="_blank">${label}${arrow ? icon("external", 14) : ""}</a>`;
}

export function portfolio({lang, view, site, install, esc, hasReadme, skillLinks = [], hasKoreanNotes, checkerBody, letter}) {
  const other = lang === "ko" ? "en" : "ko";
  const path = portfolioPaths[view][lang];
  const locale = portfolioPaths[view][other];
  const checking = view === "checker";
  const pick = (ko, en) => lang === "ko" ? ko : en;
  const alts = ["ko", "en"].map(l => ({lang:l, path:portfolioPaths[view][l]}));
  alts.push({lang:"x-default", path:portfolioPaths[view].en});
  const gh = site.github;
  const ste = gh + "/ste-ko";
  const spec = ste + specPath;

  if (view === "home") {
    // Prefer breaks between phrases, but allow each phrase to reflow under zoom.
    const phrases = parts => parts.map(part => `<span>${esc(part)}</span>`).join(" ");
    const bio = pick(
      [profileKo.bio, ...profileKo.work],
      ["I build and market products.", "I look at what people pay for", "and use AI and code to automate repetitive work."]
    );
    const paragraph = text => lang === "ko" ? phrases(text) : esc(text);
    const seed = '<a href="https://seed-design.io/">SEED Design</a>';
    const credit = pick(
      `당근의 ${seed}은 <span>한글 본문의 줄 간격을 참 잘 잡았습니다.</span> <span>지금 읽고 계신 이 문장에도 썼습니다.</span>`,
      `I love the line spacing for Korean text <span>in Karrot’s ${seed}.</span> <span>This paragraph uses it too.</span>`
    );
    const projects = profileProjects.map(project => {
      const { repo, name, path } = project;
      const { description, example, link } = project[lang];
      const internal = repo === "ste-ko";
      const href = internal ? portfolioPaths.story[lang] : `${gh}/${repo}`;
      return `<section aria-labelledby="${repo}">
<h2 id="${repo}" class="seed-text seed-text--textStyle_t6Bold"><a href="${href}">${name}${icon(internal ? "arrow" : "external",16)}</a></h2>
<p class="seed-text seed-text--textStyle_articleBody">${paragraph(description)}</p>
<p class="seed-text seed-text--textStyle_articleBody">${paragraph(example)}</p>
<a class="spec seed-text seed-text--textStyle_t4Medium" href="${gh}/${repo}${path}">${link}${icon("external",14)}</a>
</section>`;
    }).join("\n");
    return {path, title: "Rob · Robfold", description: bio.join(" "), alts, body: `<header>
<img src="/rob-r.webp" width="48" height="48" alt="">
<div><h1 class="seed-text seed-text--textStyle_t6Bold">Rob</h1><span class="seed-text seed-text--textStyle_t4Regular">@robfold</span></div>
<nav class="seed-text seed-text--textStyle_t4Medium">
<a href="#skills">${pick("스킬 목록", "Skills")}</a>
<a hreflang="ko" href="/bookclub/">${pick("북클럽", "Book club (Korean)")}</a>
${hasKoreanNotes ? `<a hreflang="ko" href="/ko/notes/">${pick("블로그", "Blog (Korean)")}</a>` : ""}
<a lang="${other}" hreflang="${other}" href="${locale}">${pick("English", "한국어")}</a>
</nav>
</header>
<main>
<p id="work" class="seed-text seed-text--textStyle_articleBody">${phrases(bio)}</p>
<div id="projects">${projects}</div>
<section id="skills" aria-label="${pick("스킬 목록", "Skills")}">
<details>
<summary class="seed-text seed-text--textStyle_t6Bold">${pick("스킬 목록", "Skills")}</summary>
<ul class="seed-text seed-text--textStyle_t4Regular">${skillLinks.map(item => `<li><a href="${item.path}" hreflang="${item.lang}">${esc(item.name)}</a></li>`).join("")}</ul>
</details>
</section>
<section id="explore" aria-labelledby="explore-title">
<h2 id="explore-title" class="seed-text seed-text--textStyle_t6Bold">${pick("더 둘러보기", "Explore more")}</h2>
<ul class="seed-text seed-text--textStyle_t4Regular">
<li><a href="https://muse.robfold.dev/">muse-pool</a></li>
<li><a href="https://lovedbyagents.com/">Loved by Agents</a></li>
</ul>
</section>
${letter}</main>
<footer>
<p class="seed-text seed-text--textStyle_articleBody">${credit}</p>
<a class="seed-text seed-text--textStyle_t4Regular" href="mailto:${site.email}">${site.email}</a>
<a class="seed-text seed-text--textStyle_t4Regular" href="/llms.txt">llms.txt</a>
<a id="log" class="seed-text seed-text--textStyle_t4Medium" href="${gh}">GitHub${icon("external",14)}</a></footer>`};
  }

  // Switching languages in the checker must never clear or send a draft.
  const t = (ko, en) => checking
    ? `<span class="ko" lang="ko">${ko}</span><span class="en" lang="en">${en}</span>`
    : pick(ko, en);
  const link = (name, hash = "") => {
    const route = portfolioPaths[name];
    const swap = checking ? ` data-other="${route[other]}${hash}"` : "";
    return `href="${route[lang]}${hash}"${swap}${name === view && !hash ? ' aria-current="page"' : ""}`;
  };
  const brand = `<a ${link("home")} class="brand" aria-label="Robfold">${mark}robfold</a>`;
  const social = `<div class="links">${ext(gh, icon('gh', 19) + 'GitHub', '', false)}${ext('https://x.com/robfold', icon('x', 16) + '<span class="handle">@robfold</span>', '', false)}<a href="mailto:${site.email}">${icon('mail', 19)}<span>${site.email}</span></a></div>`;
  const header = `<a href="#maincontent" class="skip">${t("본문으로","Skip to content")}</a>
<header><div class="wrap top">${brand}
<nav id="nav">
<a ${link("home", "#work")}>${t("일하는 방식","How I work")}</a>
<a ${link("story")}>STE-KO</a>
<a ${link("checker")}>${t("문장 검사기","Checker")}</a>
<a ${link("home", "#log")}>${t("작업 기록","Updates")}</a>
<a ${link("system")}>${t("디자인 시스템","Design system")}</a>
</nav>
<div class="right">
<button id="theme" class="${action("ghost", "medium", "iconOnly")}" hidden>${icon("theme",20)}</button>
<a id="locale" href="${locale}" hreflang="${other}">${icon("globe",17)}${t("English","한국어")}</a>
<button id="burger" aria-expanded="false" aria-controls="nav">${icon("lines",22)}<span class="sr">${t("메뉴","Menu")}</span></button>
</div></div></header>`;
  const footer = `<footer><div class="wrap base">${brand}${social}</div></footer>`;
  // Keep the title, summary, controls and art on the same grid on every route.
  function intro(title, summary, controls) {
    return `<section class="page-head">
<h1>${title}</h1>
<p class="page-intro">${summary}</p>
<div class="page-controls">${controls}</div>
<div class="art"><img alt="" src="/rob-r.webp" width="1400" height="1250" fetchpriority="high"></div>
</section>`;
  }
  function page(title, description, content) {
    return {path, title: title+" · Robfold", description, alts, body:
      `${header}
<div id="maincontent" tabindex="-1">${content}</div>
${footer}`};
  }

  function compare(full = false) {
    const buttons = examples.map(([ko, en], i) =>
      `<button class="sample" aria-pressed="${i === 0}">${t(ko, en)}</button>`).join("");
    const bodies = examples.map(([, , original, translation, bad, good, note, noteEn, number, lines], i) =>
      `<div class="samplebody"${i ? " hidden" : ""}>
<p class="given"><span class="mini">${t("원문","Source")}</span><span lang="ko">“${original}”</span></p>
${full && lang === "en" ? `<p class="meaning">${translation}</p>` : ""}
<p class="bad">${icon("minus")}<span class="sr">${t("고치기 전","Before")}</span><span lang="ko">${bad}</span></p>
<p class="good">${icon("check")}<span class="sr">${t("고친 뒤","After")}</span><span lang="ko">${good}</span></p>
${full ? `<div class="explain">${t(note,noteEn)} ${ext(spec+"#"+lines,t("규칙 "+number,"Rule "+number))}</div>` : ""}
</div>`).join("\n");
    return `<div class="example ${full ? "wide":"sheet"}" data-rf-mode="light"><div class="chooser" role="group" aria-label="STE-KO">${buttons}</div>
<div class="examples" aria-live="polite">${bodies}</div></div>`;
  }

  if (view === "system") {
    return page(t("디자인 시스템", "Design system"),
      t("롭폴드 공통 토큰과 STE-KO 문장 검사를 살펴보세요.",
        "Explore Robfold’s shared tokens and try the STE-KO Korean writing checker."),
      designGuide({ t, link, icon, intro }));
  }

  if (checking) {
    return page(pick("한국어 문장 검사기", "Korean writing checker"), pick("기술 문서와 AI 답변의 한국어 표현을 브라우저에서 검사합니다.", "Check Korean writing locally in your browser with STE-KO."), `
<main id="check" class="wrap">
${intro(t("문장 검사기", "Checker"), t(
    "한국어 문장을 입력하면 바로 검사합니다.<br>결과를 누르면 해당 줄이 선택됩니다.",
    "Type Korean text to check it as you write.<br>Select a finding to highlight its line."
  ), `<p class="privacy">${icon('secure', 16)}${t('입력한 글은 브라우저 안에서만 검사합니다. 저장하거나 전송하지 않습니다.', 'Your text stays in this browser. The checker doesn’t save or send it.')}</p>`)}
<div class="checker">
${checkerBody}
<p class="limits">${t("사실관계는 원문과 대조하세요.", "Compare facts with your original source.")}</p>
<noscript>${pick("검사하려면 자바스크립트를 켜세요.", "Enable JavaScript to check Korean text.")}</noscript><div class="actions"><a class="${action("neutralOutline")}" ${link("story")}>${t('STE-KO 사례 읽기', 'Read the STE-KO case')}</a><a class="${action("neutralOutline")}" ${link("story", "#install")}>${t('AI에 적용하기', 'Use with AI')}</a></div></div></main>`);
  }

  function command(value) {
    return `<div class="cmd"><code>${esc(value)}</code><button class="copy ${action("neutralWeak","small")}" type="button">${icon("copy",16)}<span aria-live="polite">${t("복사","Copy")}</span></button></div>`;
  }
  const claude = "claude plugin marketplace add robfold/ste-ko\nclaude plugin install ste-ko@ste-ko --scope user";
  return page(t("STE-KO 한국어 글쓰기 규격", "STE-KO Korean writing specification"),
    t("AI가 작성한 보고서와 원문을 비교합니다. 규격과 문장 검사기의 차이, Codex와 Claude Code에 적용하는 방법을 확인하세요.", "Compare Korean status reports with the source, see what the checker misses, and install STE-KO for Codex or Claude Code."), `
<main class="wrap" id="case">
${intro("STE-KO", t(
    "AI가 보고서를 쓸 때 원문의 뜻을 지키도록<br>한국어 글쓰기 규칙을 만들었습니다.",
    "I wrote rules to help AI keep the meaning<br>of the original text in Korean reports."
  ), `<div class="actions"><a ${link("story", "#install")} class="${action()}">${t('AI에 적용하기', 'Use with AI')}${icon('arrow', 17)}</a>${ext(spec, t('규격 원문', 'Spec'), action('neutralOutline'))}</div>`)}
<article class="detail">
<section class="page-row"><h2>${t('‘아직 못 봤다’와 <br>‘확인 중’ 사이', '“Not checked yet” or “checking now”?')}</h2>
<div class="prose">
<p>${t('“로그는 아직 못 봤어.” 보고서에 이 말을 “로그를 확인하고 있습니다”라고 옮기면 뜻이 달라집니다. 읽는 사람은 누군가 이미 확인을 시작했다고 생각합니다.', 'A teammate says they haven’t checked the logs. If the report says the team is checking them, the reader has every reason to think the work has started.')}</p>
<p>${t('이런 차이를 놓치지 않으려고 한국어 기술 문서와 AI 답변에 쓰는 작성 규격 STE-KO를 만들었습니다. 누가 무엇을 했고, 무엇이 아직 확인되지 않았는지 구분해서 씁니다.', 'I created STE-KO, a writing specification for Korean technical documentation and AI responses, to make it clear who did what and what remains unverified.')}</p>
</div></section>
<section class="compare page-row"><div class="spec-heading"><h2>${t('같은 사실을 어떻게 옮길까', 'How to preserve the facts')}</h2>
<p>${t('규격과 검사기 예문을 바탕으로 세 가지 표현을 비교했습니다.', 'These three examples draw on the specification and the checker’s sample text.')}</p>
</div>${compare(true)}</section>
<section class="page-row"><h2>${t('문장 검사기가 놓치는 것', 'What the checker misses')}</h2>
<div class="prose"><p>${t('위의 진행 상태 예문 두 개를 ‘대화’로 검사했습니다. 둘 다 경고가 0건이었습니다. 원문과 답변을 대조해야 뜻이 달라졌다는 사실을 알 수 있습니다.', 'I ran both Korean status reports through the checker in Chat mode. Neither triggered a warning. Only a comparison with the source reveals the change in meaning.')}</p>
<div class="experiment"><div><b>${t('이중피동 예문은 다릅니다.', 'A double passive is different.')}</b><p lang="ko">설정이 변경되어졌습니다. ${badge(t("경고 1건", "1 flag"), "critical")}</p><p lang="ko">설정이 바뀌었습니다. ${badge(t("경고 0건", "0 flags"), "positive")}</p></div><a class="${action("neutralOutline")}" ${link("checker")}>${t('문장 검사하기', 'Open checker')}${icon('arrow', 17)}</a></div>
<p class="fine">${t('웹 검사기는 STE-KO 0.6.0을 바탕으로 표현과 길이 등 8개 항목을 검사합니다. 0.8.0에서는 보고 규칙을 다듬었고 검사기 동작은 그대로입니다.', 'The web checker covers eight checks based on STE-KO 0.6.0. Release 0.8.0 revised the writing guidance without changing the checker.')}</p></div></section>
<section id="install" class="page-row"><h2>${t('AI에 적용하기', 'Use STE-KO with AI')}</h2>
<div class="prose"><div class="seed-segmented-control__root" role="group" aria-label="AI">
<button class="seed-segmented-control__item" data-tool="codex" data-checked aria-pressed="true">Codex</button>
<button class="seed-segmented-control__item" data-tool="claude" aria-pressed="false">Claude Code</button>
<span class="seed-segmented-control__indicator" aria-hidden="true"></span></div>
<div id="codex"><h3>${t('터미널에서 스킬 설치', 'Install the skill in a terminal')}</h3>${install ? command(install) : ext(ste, "GitHub")}
<h3>${t('새 대화에서 한 번 써 보기', 'Try it in a new conversation')}</h3>
${command('$ste-ko 대화 다음 내용을 보고 문장으로 바꿔 줘. 로그는 아직 못 봤어.')}
<p>${t('스킬을 부른 요청에만 적용됩니다. 결과에서 아직 확인하지 않은 일을 진행 중이라고 쓰지 않았는지 확인하세요.', 'The skill applies only to the request that calls it. Check whether the reply still says the logs have not been checked.')}</p></div>
<div id="claude" hidden><h3>${t('터미널에서 플러그인 설치', 'Install the plugin in a terminal')}</h3>${command(claude)}
<h3>${t('Claude Code를 다시 시작하고 한 번 써 보기', 'Restart Claude Code and try it once')}</h3>${command('/ste-ko:ste-ko 대화 다음 내용을 보고 문장으로 바꿔 줘. 로그는 아직 못 봤어.')}
<p>${t('계속 쓰려면 <code>/output-style ste-ko:STE-KO</code>를 선택하세요. 기본 문체로 돌아가려면 <code>/output-style default</code>를 실행하세요.', 'For ongoing use, select <code>/output-style ste-ko:STE-KO</code>. To restore the default style, run <code>/output-style default</code>.')}</p></div>
</div></section>
<section class="page-row"><h2>${t('코드와 규격', 'Code and specification')}</h2>
<div class="sources">${ext(ste, icon('gh', 19) + t('STE-KO 저장소', 'STE-KO repository'))}${ext(spec, t('작성 규칙 73개', '73 writing rules in Korean'))}${ext(ste + '/releases/tag/v0.8.0', t('0.8.0 변경 내역', '0.8.0 release notes'))}
${hasReadme ? `<a class="outside" href="/ste-ko/readme/" hreflang="ko">${t("저장소 설명서","README in Korean")}${icon("arrow",17)}</a>` : ""}</div></section>
</article></main>`);
}
