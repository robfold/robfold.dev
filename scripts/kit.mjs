// Fill in each public Stripe Payment Link when it is available.
const offers = [
  {
    price: "$29",
    checkoutUrl: "",
    en: ["Kit", "Install the team files yourself.", "Buy the kit"],
    ko: ["키트", "팀 파일을 직접 설치합니다.", "키트 구매"],
  },
  {
    price: "$299",
    checkoutUrl: "",
    en: ["Fixed-price setup", "I install the kit in one repository and adapt the roles and rules to your project, delivered as one pull request within 5 business days of payment. One round of changes. Written messages only, no calls.", "Buy setup"],
    ko: ["고정가 셋업", "저장소 1개에 키트를 깔고 프로젝트에 맞게 역할과 규칙을 고쳐 PR 1개로 드립니다. 결제 뒤 영업일 5일 안에 드리고, 한 번 고쳐 드립니다. 글로만 진행합니다(통화 없음).", "셋업 구매"],
  },
];

function purchaseOptions(lang) {
  const options = offers.map(offer => {
    const [title, description, buy] = offer[lang];
    const button = offer.checkoutUrl
      ? `<a class="buy-button" href="${offer.checkoutUrl}">${buy}</a>`
      : `<a class="buy-button" href="#subscribe-form">${lang === "en" ? "Get notified at launch" : "출시 알림 받기"}</a>`;
    return `<div><h3>${title} · ${offer.price}</h3><p>${description}</p>${button}</div>`;
  });
  return `<div class="kit-options">${options.join("")}</div>`;
}

export const kit = {
  en: `
<section class="kit-hero">
<h1>Role files and team rules for running several coding agents. $29.</h1>
<p class="lede">This is the rules file and the six role files I use to split work between coding agents, with a card template and one filled-in example card. An install script copies them into an agent-team/ folder in your repository. Then you edit them for your project.</p>
<p>Not on sale yet. Leave your email below and I'll send one email when it is.</p>
${purchaseOptions("en")}
</section>

<section class="kit-section">
<h2>What's inside</h2>
<ul class="kit-list">
<li><strong>Shared team rules</strong><p>One file every agent reads first: goals, who does what, what needs a human yes.</p></li>
<li><strong>Six role files</strong><p>Lead, engineer, designer, writer, tester, growth. Each says what the seat owns and what it never touches.</p></li>
<li><strong>Task cards</strong><p>One Markdown file per task, with a status flow and a handoff log, so work survives a lost session.</p></li>
<li><strong>Human check gate</strong><p>A review step asks a person to check a preview before release.</p></li>
<li><strong>One install script</strong><p>Run it in an empty repo and the folders and files are in place.</p></li>
<li><strong>README in English and Korean</strong><p>How to start the first session and hand over the first card.</p></li>
</ul>
</section>

<section class="kit-section">
<h2>Free skills or the kit?</h2>
<p class="lede kit-comparison-intro">The free skills explain how to run the team. The kit gives you the files to install in your repository.</p>
<div class="compare">
<div><h3>Free on GitHub</h3><ul>
<li><a href="https://github.com/robfold/agent-team-roles">agent-team-roles</a> — Choose roles and size your team.</li>
<li><a href="https://github.com/robfold/agent-team-protocol">agent-team-protocol</a> — Use task cards, handoffs, owner approval and reports.</li>
</ul></div>
<div><h3>Kit</h3><ul><li>Install six editable role files, shared rules and a sample card with one command.</li><li>Check the installation using the README.</li></ul></div>
</div>
</section>



<section class="cta" id="buy-bottom">
<h2>Get one email when the kit and setup go on sale.</h2>
${purchaseOptions("en")}
</section>
`,
  ko: `
<section class="kit-hero">
<h1>코딩 에이전트 여럿을 한 팀으로 쓰는 역할 파일과 규칙, $29</h1>
<p class="lede">제가 코딩 에이전트들에게 일을 나눠 맡길 때 쓰는 공통 규칙 파일과 역할 파일 6개, 카드 틀과 채워 둔 예시 카드 1장입니다. 설치 스크립트가 저장소 안 agent-team/ 폴더에 복사합니다. 그다음 프로젝트에 맞게 고쳐 쓰시면 됩니다.</p>
<p>아직 팔지 않습니다. 아래에 메일 주소를 남기시면 판매를 시작할 때 한 번 알려 드립니다.</p>
${purchaseOptions("ko")}
</section>

<section class="kit-section">
<h2>들어 있는 것</h2>
<ul class="kit-list">
<li><strong>팀 공통 규칙</strong><p>모든 에이전트가 먼저 읽는 파일 하나. 목표, 누가 무엇을 하는지, 사람 허락이 필요한 일.</p></li>
<li><strong>역할 파일 6개</strong><p>리드·엔지니어·디자이너·작가·테스터·성장. 자리마다 맡는 일과 손대지 않는 일을 적었습니다.</p></li>
<li><strong>작업 카드</strong><p>일 하나에 마크다운 파일 하나. 상태 흐름과 넘김 기록이 있어 세션이 끊겨도 일이 이어집니다.</p></li>
<li><strong>사람 확인 관문</strong><p>내보내기 전에 사람이 미리보기를 확인하도록 합니다.</p></li>
<li><strong>설치 스크립트 하나</strong><p>빈 저장소에서 한 번 돌리면 폴더와 파일이 자리 잡습니다.</p></li>
<li><strong>영어·한국어 안내서</strong><p>첫 세션을 여는 법과 첫 카드를 넘기는 법.</p></li>
</ul>
</section>

<section class="kit-section">
<h2>무료 스킬과 무엇이 다른가요</h2>
<p class="lede kit-comparison-intro">무료 스킬은 팀 운영 방법을 설명합니다. 키트는 저장소에 설치해 쓰는 파일을 제공합니다.</p>
<div class="compare">
<div><h3>GitHub 무료 스킬</h3><ul>
<li><a href="https://github.com/robfold/agent-team-roles">agent-team-roles</a> — 역할과 팀 규모를 정하는 법을 설명합니다.</li>
<li><a href="https://github.com/robfold/agent-team-protocol">agent-team-protocol</a> — 작업 카드, 인수인계, 책임자 승인과 보고 방법을 설명합니다.</li>
</ul></div>
<div><h3>키트</h3><ul><li>명령 하나로 수정 가능한 역할 파일 6개와 공통 규칙, 예시 카드를 설치합니다.</li><li>안내서의 명령으로 설치 결과를 확인합니다.</li></ul></div>
</div>
</section>



<section class="cta" id="buy-bottom">
<h2>키트와 셋업 판매를 시작하면 메일로 한 번 알려 드립니다.</h2>
${purchaseOptions("ko")}
</section>
`
};
