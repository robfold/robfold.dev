---
title: 글이 네 개인데 왜 느릴까? EmDash에서 새로고침이 놓친 0.3초
date: 2026-12-18
summary: 같은 글을 새로고침하면 0.31초, 목록에서 누르면 0.58초였다. Cloudflare에 올린 작은 블로그에서 접속 지점과 첫 응답, 데이터베이스 조회 횟수를 비교했다.
draft: false
---
<section class="opening">
<div class="intro">
<p class="kicker">EmDash와 Cloudflare Workers에서 글 읽는 속도 재기</p>
<h1><span>글이 네 개인데</span> <span>왜 느릴까?</span></h1>
<p class="deck">EmDash에서 새로고침이 놓친 0.3초</p>
<p>글 하나를 열어 두고 새로고침을 열다섯 번 했다. 로드 시간의 중앙값은 <strong>0.31초</strong>였다. 꽤 빨랐다.</p>
<p>글 목록으로 돌아가 방금 읽은 글의 제목을 눌렀다. 목록과 본문을 오가며 열 번 쟀다. 이번엔 <strong>0.58초</strong>가 걸렸다.</p>
<p>글을 고친 사람은 같은 페이지를 여러 번 새로고침한다. 글을 읽는 사람은 목록에서 제목을 누른다. 처음에 잰 건 첫 번째 동작이었다.</p>
</div>
<figure class="experiment">
<fieldset class="comparison">
<legend>같은 글을 두 가지 방법으로 열었을 때</legend>
<input type="radio" name="host" id="custom" checked><label for="custom">추가한 도메인</label>
<input type="radio" name="host" id="default"><label for="default">기본 주소</label>
<div class="chart" aria-live="polite">
<div class="bar"><span>새로고침 · 15회</span><strong>0.31초</strong><progress aria-label="추가한 도메인 새로고침 시간(초)" max="1" value="0.31"></progress></div>
<div class="bar"><span>목록에서 클릭 · 10회</span><strong>0.58초</strong><progress aria-label="추가한 도메인 링크 이동 시간(초)" max="1" value="0.58"></progress></div>
</div>
<div class="chart" aria-live="polite">
<div class="bar"><span>새로고침 · 15회</span><strong>0.32초</strong><progress aria-label="기본 주소 새로고침 시간(초)" max="1" value="0.32"></progress></div>
<div class="bar"><span>목록에서 클릭 · 10회</span><strong>0.77초</strong><progress aria-label="기본 주소 링크 이동 시간(초)" max="1" value="0.77"></progress></div>
</div>
</fieldset>
<figcaption>로그인 후 로드 시간 중앙값 <span>눈금 0~1초</span></figcaption>
</figure>
</section>

<article class="article">

## 엣지는 어디였나

발행한 글이 네 편인 블로그였다. EmDash로 글을 관리하고 Astro가 HTML을 만들었다. Cloudflare Workers에서 실행했고, 글을 저장한 D1 데이터베이스는 도쿄에 있었다. 관리자 화면을 처리하는 코드는 데이터베이스 가까이에 두고, 글을 읽는 요청은 엣지에서 처리하도록 했다.

한국에서 접속하니까 서울에서 요청을 받을 거라고 생각했다. 확인하는 데는 주소 끝에 [`/cdn-cgi/trace`](https://developers.cloudflare.com/fundamentals/reference/cdn-cgi-endpoint/)를 붙이면 됐다. 여러 줄 가운데 두 줄이 눈에 띄었다.

```text
loc=KR
colo=LAX
```

접속 국가는 한국이었다. 이 진단 요청을 받은 곳은 [로스앤젤레스](https://developers.cloudflare.com/network-interconnect/locations/)였다.

기본 주소인 `workers.dev` 때문일까 싶어 같은 Worker에 도메인을 하나 더 연결했다. 같은 브라우저에서 두 주소를 번갈아 열었다. 속도를 재기 전에도, 다 잰 뒤에도 양쪽 모두 `LAX`가 찍혔다.

터미널에서 새 IPv4 연결을 맺어 보니 추가한 도메인은 시애틀로 갔다. 진단 페이지에서 확인한 지점을 다른 요청에 그대로 붙일 수 없는 이유다. 이 회선에서 브라우저로 확인한 범위까지는 도메인을 바꿔도 서울로 연결되지 않았다.

## 글은 빨라지고 목록은 느려졌다

두 주소에 같은 버전의 코드를 배포해 두고 같은 계정으로 로그인했다. 목록에서 글 제목을 누른 뒤 본문의 목록 링크로 돌아왔다. 브라우저의 뒤로 가기 버튼은 쓰지 않았다.

| 동작 | 기본 주소 | 추가한 도메인 |
|:--|--:|--:|
| 목록에서 글 열기 | 0.77초 | 0.58초 |
| 본문에서 목록 열기 | 0.49초 | 0.56초 |
| 글 새로고침 | 0.32초 | 0.31초 |
| 목록 새로고침 | 0.32초 | 0.30초 |

글을 열 때는 추가한 도메인 쪽이 0.19초 빨랐다. 하지만 다음 글을 고르려고 목록을 열 때는 0.07초가 더 걸렸다. 새로고침으로 비교했다면 두 화면 모두 조금씩 빨라졌다고 썼을 것이다.

그중 차이가 가장 궁금했던 건 같은 도메인, 같은 글에서 나온 0.31초와 0.58초였다. 브라우저가 HTML의 첫 바이트를 받기까지 얼마나 걸렸는지 따로 봤다.

| 추가한 도메인의 같은 글 | 첫 바이트 | 로드 완료 |
|:--|--:|--:|
| 새로고침 | 0.29초 | 0.31초 |
| 목록에서 클릭 | 0.55초 | 0.58초 |

**첫 바이트가 도착할 때 이미 두 중앙값은 0.26초 벌어져 있었다.** 글꼴이나 본문의 이미지를 줄여도 이 차이를 설명하기는 어렵다. 브라우저가 응답을 기다리는 동안 서버에서 무슨 일을 했는지 확인했다.

## 글 한 편을 열면 DB를 몇 번 읽을까

[2편](/ko/notes/emdash-02/)에서 숫자 한 자리를 고치면서 편집기에 보이는 문장과 독자에게 나가는 문장이 다를 수 있다는 걸 확인했다. 읽을 때도 구분이 필요하다. 지금 공개해도 되는 글인지 확인하고, 글 제목과 본문을 가져오고, 다른 글 목록도 채워야 한다. 어느 결과를 다시 쓸 수 있느냐에 따라 같은 화면을 만드는 데 드는 일이 달라진다.

두 주소에서 글과 목록을 오간 기록 40건을 DB 호출 횟수로 나눴다. 새로고침은 뺐다.

| 응답에 기록된 DB 호출 | 이동 횟수 | 로드 시간 중앙값 |
|:--|--:|--:|
| 1번 | 11회 | 0.32초 |
| 2번 이상 | 29회 | 0.68초 |

반면 새로고침 60건 중 **55건**은 DB를 한 번만 호출했다. 링크를 따라가면 네 번에 한 번꼴로 나타나던 경우가 새로고침에서는 열 번에 아홉 번을 넘었다.

이 표만으로 DB를 한 번 더 읽으면 0.36초씩 늘어난다고 계산할 수는 없다. 여러 조회가 동시에 끝날 수도 있고, 캐시에 필요한 결과가 없어서 조회와 다른 초기화 작업이 같이 늘었을 수도 있다. 각 요청에서 어떤 조회가 끝나길 기다렸는지는 이번 기록에 없다.

이번 구성에서는 [D1 읽기 복제](https://developers.cloudflare.com/d1/best-practices/read-replication/)를 쓰지 않았다. 그래서 다음에 비교할 대상은 발행할 때 본문 HTML을 미리 만든 버전이다. 같은 인증 절차를 거친 뒤 저장해 둔 본문을 보내고, 댓글과 편집 도구는 따로 불러오는 방식이다. 발행 취소 직후 옛 글이 보이지 않는지도 같이 확인해야 한다. 이 방식으로 얼마나 줄어드는지는 아직 재지 않았다.

## 내 블로그에서 확인하는 순서

새 문서를 여는 블로그라면 목록에서 제목을 누른 뒤 페이지가 다 열린 시점에 개발자 도구 콘솔에서 아래 코드를 실행한다. 같은 글에서 새로고침한 뒤 한 번 더 실행한다.

```js
const [page] = performance.getEntriesByType("navigation")
console.table({
  "이동 방식": page.type,
  "첫 바이트(ms)": Math.round(page.responseStart),
  "로드 완료(ms)": Math.round(page.loadEventEnd)
})
```

[첫 바이트](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/responseStart)와 [로드 완료](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceNavigationTiming/loadEventEnd)는 모두 문서 이동을 시작한 시점부터 잰 값이다. 본문이 처음 눈에 들어온 시각과는 차이가 있다. 화면만 교체하는 앱이라면 이전 문서의 값이 남으므로 이 방법을 그대로 쓰면 안 된다.

1. 로그인 상태를 맞추고 글과 목록을 열 번씩 오간다. 글을 열 때와 목록으로 돌아올 때의 값을 따로 적는다.
2. 두 화면을 각각 새로고침해 같은 항목을 적는다. 첫 방문 한 번의 기록은 따로 둔다.
3. 첫 바이트부터 차이가 난다면 서버가 보낸 [`Server-Timing`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Server-Timing)과 대조한다. DB 호출 횟수는 서버에서 직접 기록해야 한다. 브라우저가 알아서 세어 주지는 않는다.

이 블로그에서 한 가지만 다시 잰다면 목록에서 글을 열고, 다 읽은 다음 목록으로 돌아오는 시간을 잰다. 도메인을 바꿨을 때 두 방향의 결과가 정확히 반대로 나왔기 때문이다.

---

### 측정 조건

한 회선과 한 브라우저에서 두 주소의 순서를 바꿔 가며 쟀다. 주소와 화면별로 링크 이동 10회, 새로고침 15회의 중앙값을 구하고 0.01초 단위로 반올림했다. 로그인에 든 시간은 제외했다. 이 결과는 해당 블로그에 적용한 인증과 캐시 설정을 포함한다. EmDash 기본 설치의 성능이나 다른 지역의 접속 속도는 이 실험으로 판단할 수 없다.

<section aria-labelledby="verdict">
<h2 id="verdict">EmDash, 지금 쓸 만한가?</h2>

**새 CMS를 직접 뜯어 보고 싶은 개발자라면 써 볼 만하다. 혼자 꾸준히 글을 쓰려고 블로그를 새로 연다면, 지금은 EmDash를 첫 번째로 고르지 않겠다.**

글을 쓰고 고치는 일은 편했다. 특히 발행한 글을 수정할 때 독자에게는 이전 문장을 그대로 보여 주면서 새 문장을 초안으로 남길 수 있었다. 수정 이력을 확인하기도 쉬웠고, 독자가 보는 화면은 Astro로 원하는 만큼 바꿀 수 있었다.

시간이 많이 든 쪽은 글을 읽는 화면이었다. 관리자와 본문을 처리하는 Worker를 나누고, 로그인 상태를 확인하는 동안 CMS가 글을 미리 읽도록 고쳤다. 어디에서 기다리는지 알아내려고 응답에 측정값도 붙였다. 그렇게 손본 뒤에도 같은 글을 목록에서 열 때와 새로고침할 때 약 0.3초 차이가 났다.

한국에서 보낸 진단 요청을 LA에서 받은 건 Cloudflare의 접속 경로 문제다. 이 결과만으로 EmDash가 느리다고 단정할 수는 없다. 다만 글 네 편을 올린 블로그에서 이만큼 직접 손볼 일이 생긴 건, 다음에 쓸 도구를 고를 때 꽤 중요한 기준이다.

지금 새로 시작한다면 혼자 마크다운으로 쓰는 블로그에는 Astro를, 웹에서 편집하고 뉴스레터까지 보내는 매체에는 Ghost를 고르겠다. 계정과 권한을 업무 시스템에 맞춰 직접 설계해야 한다면 Rails와 PostgreSQL을 먼저 검토하겠다.

**이번에 측정한 블로그는 당분간 EmDash로 유지한다.** 편집기는 그대로 두고 발행할 때 본문 HTML을 미리 만들어 두면, 목록에서 제목을 누를 때도 0.31초에 가까워질까? 그 결과를 보고 CMS를 바꿀지 결정하겠다.

</section>

<p class="back"><a href="/ko/notes/emdash-01/">1편 · EmDash 설치와 이미지 복구</a>　·　<a href="/ko/notes/emdash-02/">2편 · 글을 발행하는 과정</a></p>

</article>
