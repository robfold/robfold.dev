// These are the static HTML classes emitted by the recipes in @seed-design/css.
export function action(variant = "neutralSolid", size = "medium", layout = "withText") {
  return `seed-action-button seed-action-button--variant_${variant} seed-action-button--size_${size} seed-action-button--size_${size}-layout_${layout}`;
}

export function badge(label, tone = "neutral") {
  return `<span class="seed-badge__root seed-badge__root--size_large seed-badge__root--tone_${tone}-variant_weak"><span class="seed-badge__label">${label}</span></span>`;
}

const colors = [
  ["bg-layer-default", "바탕", "Canvas"], ["bg-neutral-weak", "보조 배경", "Surface"],
  ["fg-neutral-muted", "설명", "Secondary"], ["fg-neutral", "본문", "Text"],
  ["fg-critical", "경고", "Warning"], ["fg-positive", "경고 없음", "No flags"],
];
const types = [
  [0, "페이지 제목", "Page title", "STE-KO", "STE-KO"],
  [12, "섹션 제목", "Section", "일하는 방식", "How I work"],
  [7, "소제목", "Subheading", "고객은 어느 지점에서 멈출까?", "Where do people stop?"],
  [6, "사례 본문", "Case study", "규격과 검사기 예문을 바탕으로 세 가지 표현을 비교했습니다.", "These examples draw on the specification and the checker."],
  [5, "교정 예문", "Example", "로그는 아직 확인하지 못했습니다.", "I haven’t checked the logs yet."],
  [4, "보조 설명", "Caption", "입력한 글은 브라우저 안에서만 검사합니다.", "Your text stays in this browser."],
];

export function designGuide({t, link, icon, intro}) {
  const swatches = colors.map(([key,ko,en]) => `<div class="swatch">
<div class="swatch-${key}"></div><b>${t(ko,en)}</b><code data-swatch="${key}"></code><small>${key}</small></div>`).join("\n");
  const samples = types.map(([n,ko,en,a,b]) => `<div class="type-row">
<p class="${n ? "type-t"+n : "type-title"}">${t(a,b)}</p><span>${t(ko,en)}<code>${n ? "T" + n + " · " : ""}<span data-type></span></code></span></div>`).join("\n");
  const spaces = [1,2,3,4,6,8,12,16].map(n =>
    `<div><i class="space-x${n}"></i><code>x${n}</code><span>${n*4}px</span></div>`).join("\n");

  return `<main id="system" class="wrap">
${intro(t("디자인 시스템","Design system"), t(
    "홈과 STE-KO에 쓰는 색상과 글자, 간격과 버튼을<br>롭폴드 공통 토큰으로 맞췄습니다.",
    "Explore the type, colors and buttons<br>Robfold and STE-KO share from the token standard."
  ), `<div class="actions"><a class="${action()}" ${link("home")}>${t("홈 보기","View home")}${icon("arrow",18)}</a>
<a class="${action("neutralOutline")}" ${link("story")}>${t("STE-KO 사례","STE-KO case")}</a></div>`)}
<section class="page-row live">
<div class="spec-heading"><h2>${t("문장 검사기","Writing checker")}</h2>
<p>${t("원래 예문과 고친 예문의 경고 수를 비교하세요. 직접 쓴 문장도 검사할 수 있습니다.","Switch examples or type in Korean to see the flag count change.")}</p>
<a class="sys-link" ${link("checker")}>${t("검사기 열기","Open checker")}${icon("arrow",18)}</a></div>
<div class="playground">
<div class="play-head">
<div class="seed-segmented-control__root" id="demo-switch" role="group" aria-label="${t("예문 선택","Sample text")}">
<button class="seed-segmented-control__item" aria-pressed="true" data-checked>${t("원래 예문","Original")}</button>
<button class="seed-segmented-control__item" aria-pressed="false">${t("고친 예문","Edited")}</button>
<span class="seed-segmented-control__indicator" aria-hidden="true"></span></div>
<output class="seed-badge__root seed-badge__root--size_large" aria-live="polite" id="demo-result"></output></div>
<div class="seed-text-input__root seed-text-input__root--variant_outline seed-text-input__root--variant_outline-size_large">
<textarea class="seed-text-input__value seed-text-input__value--size_large seed-text-input__value--variant_outline-size_large" maxlength="12000" id="demo-text" aria-label="${t("검사할 글","Korean text to check")}" lang="ko" spellcheck="false" autocomplete="off" rows="2">설정이 변경되어졌습니다.</textarea></div>
<div class="demo-note" id="demo-note"></div>
</div>
<noscript>${t("검사하려면 자바스크립트를 켜세요.","Enable JavaScript to check Korean text.")}</noscript>
</section>
<section class="page-row">
<div class="spec-heading"><h2>${t("색상","Color")}</h2><p>${t("기본은 시스템 화면을 따르고, 상단의 해와 달 아이콘으로 밝기를 바꿀 수 있습니다.","The page follows the system appearance. Use the sun and moon control to switch.")}</p></div>
<div class="swatches">${swatches}</div>
</section>
<section class="page-row">
<div class="spec-heading"><h2>${t("글자","Typography")}</h2><p>Pretendard Variable</p><p>${t("글자 크기와 줄 높이는 px 단위입니다.","Font size and line height in px.")}</p></div>
<div class="type-system">${samples}</div>
</section>
<section class="page-row">
<div class="spec-heading"><h2>${t("간격","Spacing")}</h2><p>${t("기본 단위는 4px입니다.","The base unit is 4px.")}</p></div>
<div class="space-system">${spaces}</div>
</section>
<section class="page-row credits">
<div class="spec-heading"><h2>${t("구현 자료","Resources")}</h2><div class="sys-source"><a href="/tokens/robfold-tokens.css">robfold tokens v0.2</a>${badge("warm-ink")}</div></div>
<div><p>${t("색과 간격은 --rf-* 토큰을 씁니다. 버튼, 선택 탭, 입력창, 상태 배지는 SEED CSS를 유지하고 색만 토큰에 맞춥니다.","Color and spacing use --rf-* tokens. Buttons, segmented controls, text fields and badges keep SEED CSS, with colors mapped onto the tokens.")}</p>
<details><summary>${t("오픈소스 고지와 라이선스","Open source notices and licenses")}</summary>
<p><a href="/tokens/robfold-tokens.json">tokens JSON</a> · <a href="/seed-notice.txt">SEED Design · NOTICE</a> · <a href="/seed-license.txt">Apache 2.0</a> · <a href="/fonts/pretendard/LICENSE.txt">Pretendard · OFL</a> · <a href="https://github.com/robfold/robfold.dev/blob/main/LICENSE">Robfold · MIT</a></p></details></div>
</section>
</main>`;
}
