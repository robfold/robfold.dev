---
title: ‘발행’을 누르면 글 한 줄이 어떻게 웹페이지가 될까?
date: 2026-12-17
summary: 편집기에서 1,200을 1,201로 고쳤다. 자동 저장부터 발행까지 편집기와 독자 화면, SQLite, RSS가 어떻게 달라지는지 비교했다.
draft: false
---
<section class="opening"><div class="intro"><p class="kicker">워드프레스 블로그 하나를 EmDash로 옮겨도 될까?</p>
<h1><span>‘발행’을 누르면</span> <span>글 한 줄이 어떻게</span> <span>웹페이지가 될까?</span></h1>
<p class="deck">EmDash와 Astro에서 숫자 하나를 따라가 봤다</p><p><a href="/ko/notes/emdash-01/">1편</a>에서 빨간 점을 찍은 그림은 가로가 1,200픽셀이다. 이번엔 글에다 일부러 오타를 냈다. 맨 끝의 0을 1로 바꿨다. 그림은 그대로 뒀다.</p>
<p>편집기 아래에 <code>Saved</code>가 떴다. 서버가 돌려준 글의 상태는 <code>published</code>였다. 그 응답 안에 방금 쓴 <strong>1,201</strong>이 들어 있었다.</p>
<p>그럼 지금 독자한테도 오타가 보일까?</p>
<p>로그인하지 않은 새 창에서 같은 글을 열었다. <strong>1,200</strong>이었다.</p>
</div>
<section class="panel" aria-label="실험 단계별 실제 화면과 조회값 비교">
<div class="panel-head"><b>숫자 하나의 행방</b><span>단계를 눌러 비교하기</span></div>
<div class="stages" role="group" aria-label="다섯 시점"><button type="button" data-state="0" aria-pressed="false"><span>01</span>처음</button><button type="button" data-state="1" aria-pressed="true"><span>02</span>자동 저장</button><button type="button" data-state="2" aria-pressed="false"><span>03</span>본문 발행</button><button type="button" data-state="3" aria-pressed="false"><span>04</span>요약 저장</button><button type="button" data-state="4" aria-pressed="false"><span>05</span>요약 발행</button></div>
<div class="results" aria-live="polite">
<div class="pair"><button data-snap="admin" type="button">편집기 본문<b id="admin">1,20<i>1</i></b></button><button data-snap="reader" type="button">독자 본문<b id="reader">1,200</b></button></div>
<div class="trace"><span class="label">글 상태</span><div class="val" id="version">published · 버전 3</div>
<span class="label">SQLite</span><div class="val ids"><span>공개본 <b id="live">1RRSE</b></span> <span>수정본 <b id="draft">P8K88</b></span></div>
<span class="label">편집기<br>요약문</span><div class="val" id="excerpt">EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험.</div>
<span class="label">서버 RSS</span><div class="val" id="rss">EmDash에 글과 그림을 저장한 뒤 서버를 다시 켜 보는 실험.</div></div></div>
<p class="note" id="note">고친 숫자는 수정본에만 있다. 편집기에는 1,201이 보이고 독자는 여전히 1,200을 읽는다.</p><img hidden id="img-0-reader" alt="처음 · 독자 화면" src="/emdash/02/0-reader.png"><img hidden id="img-0-admin" alt="처음 · 편집기" src="/emdash/02/0-admin.png"><img hidden id="img-1-reader" alt="자동 저장 · 독자 화면" src="/emdash/02/0-reader.png"><img hidden id="img-1-admin" alt="자동 저장 · 편집기" src="/emdash/02/1-admin.png"><img hidden id="img-2-reader" alt="본문 발행 · 독자 화면" src="/emdash/02/2-reader.png"><img hidden id="img-2-admin" alt="본문 발행 · 편집기" src="/emdash/02/2-admin.png"><img hidden id="img-3-reader" alt="요약 저장 · 독자 화면" src="/emdash/02/2-reader.png"><img hidden id="img-3-admin" alt="요약 저장 · 편집기" src="/emdash/02/3-admin.png"><img hidden id="img-4-reader" alt="요약 발행 · 독자 화면" src="/emdash/02/4-reader.png"><img hidden id="img-4-admin" alt="요약 발행 · 편집기" src="/emdash/02/4-admin.png"></section></section>

<article class="article">

<figure class="shot"><button aria-label="캡처 확대" class="enlarge"><img alt="편집기에는 1,201이 보인다. 오른쪽에 공개된 글과 발행을 기다리는 수정본이 함께 표시된다." src="/emdash/02/1-admin.png"></button><figcaption>편집기에는 1,201이 보인다. 오른쪽에 공개된 글과 발행을 기다리는 수정본이 함께 표시된다.</figcaption></figure>

## 같은 글에 숫자가 두 개 들어 있었다

서버가 예전 페이지를 잠깐 보여 준 걸까. 브라우저를 한 번 더 새로 고치는 대신 SQLite에서 글을 찾았다. 1편에서 발행한 글의 주소는 `/posts/red-dot`이다. DB에서 이 글을 식별하는 긴 ID는 `KPAA9`로 끝난다.

```sql
SELECT p.status, p.version,
       json_extract(p.content, '$[0].children[0].text') AS public_text,
       json_extract(d.data, '$.content[0].children[0].text') AS draft_text
FROM ec_posts AS p
LEFT JOIN revisions AS d ON d.id = p.draft_revision_id
WHERE p.slug = 'red-dot';
```

한 줄이 나왔다. 공개 본문에는 ‘가로 1,200픽셀’, 수정본에는 ‘가로 1,201픽셀’이 들어 있었다. 둘 다 방금 읽은 DB 안에 있었다.

`ec_posts`는 이 블로그의 글 목록을 담은 테이블이다. 글 한 편에는 지금 공개한 판을 가리키는 `live_revision_id`와 편집 중인 판을 가리키는 `draft_revision_id`가 있다. 실제로 고친 문장은 `revisions` 테이블의 `data`에 들어간다. 이 두 ID를 따라가면 별도의 글을 만들지 않고도 두 문장을 읽을 수 있다.

여기서부터는 편집기의 버튼을 누를 때마다 같은 글 한 편을 조회했다. 표 안의 ID는 끝 다섯 글자만 남겼다.

| 시점 | 버전 | 공개본 ID | 수정본 ID | 독자가 읽은 숫자 |
|:--|--:|:--|:--|--:|
| 처음 | 2 | `1RRSE` | 없음 | 1,200 |
| 본문 자동 저장 | 3 | `1RRSE` | `P8K88` | 1,200 |
| 본문 발행 | 4 | `P8K88` | 없음 | 1,201 |
| 요약문 저장 | 5 | `P8K88` | `JRG3D` | 1,201 |
| 요약문 발행 | 6 | `JRG3D` | 없음 | 1,201 |

다섯 번 모두 글의 상태는 `published`였다. 버전은 네 번 올랐고 독자에게 보이는 본문은 한 번 바뀌었다. **내가 고친 숫자가 공개된 순간은 `P8K88`이 수정본 칸에서 공개본 칸으로 옮겨 간 때다.**

<section class="route"><h3>숫자 하나가 독자에게 보이기까지</h3><div class="steps"><div><span class="label">PUT</span><b>자동 저장</b><small>수정본 P8K88 생성</small><code>revisions.data</code></div><span aria-hidden="true">→</span><div><span class="label">POST</span><b>변경분 발행</b><small>공개 본문에 1,201 반영</small><code>ec_posts.content</code></div><span aria-hidden="true">→</span><div><span class="label">GET</span><b>글 열기</b><small>본문을 문단으로 출력</small><code>PortableText</code></div></div><span class="excerpt">RSS는 별도 경로로 읽는다.　<code>ec_posts.excerpt</code> → <code>&lt;description&gt;</code></span></section>

## 자동 저장이 보낸 뜻밖의 값

본문의 숫자를 고치고 저장 버튼을 누르지 않은 채 기다렸다. 그사이 브라우저가 보낸 요청은 이랬다. 경로에서 글 ID만 줄였다.

```http
PUT /_emdash/api/content/posts/{id}
```

요청에 `skipRevision: true`가 들어 있었다. 이름대로 읽으면 수정 이력을 건너뛴다는 뜻 같은데, 방금 DB에서 본 `P8K88`은 어디서 생겼을까?

관리자 패키지의 소스맵에서 [자동 저장 함수](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/admin/src/router.tsx#L1924-L1941)를 찾았다. 자동 저장은 `updateContent`에 이 값을 넘기고, [관리자 API 코드](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/admin/src/lib/api/content.ts#L324-L341)가 `PUT`으로 보낸다. [요청을 받은 서버](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/astro/routes/api/content/%5Bcollection%5D/%5Bid%5D.ts#L90-L109)는 [saveContent](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/api/content-save.ts#L134-L145)를 거쳐 `handleContentUpdate`로 들어간다.

[서버가 그 값을 읽는 줄](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/emdash-runtime.ts#L5156-L5174)에서 이름과 동작의 차이가 풀렸다.

```ts
autosave: bodyWithoutRev.skipRevision === true,
```

바로 아래에서 `revisionRepo.create`가 수정본을 만들고, `stageDraftRevision`이 그 ID를 글에 적는다. [자동 저장을 처리하는 분기](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/emdash-runtime.ts#L825-L845)는 직전의 자동 저장본을 새것으로 대체할 수 있게 한다. 이번처럼 처음 고친 문장은 남는다. DB에서 `P8K88`의 종류를 읽었더니 실제로 `autosave`였다.

[글 테이블을 갱신하는 SQL](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/database/repositories/content.ts#L3123-L3137)도 짧다. 변경할 값은 두 개다. `draft_revision_id`에 새 ID를 넣고 `version`을 1 올린다. 공개 본문 `content`는 건드리지 않는다.

그러고는 [편집기에 돌려줄 데이터에 수정본을 반영한다](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/emdash-runtime.ts#L5286-L5294). 그래서 자동 저장 응답 하나에 ‘이 글은 공개 중’이라는 상태와 ‘이게 방금 고친 문장’이라는 내용이 같이 들어 있었다.

## 발행을 누르면 P8K88이 옆 칸으로 간다

편집기 오른쪽 위에서 `Publish changes`를 누르고 확인 창에서 한 번 더 눌렀다. 이미 자동 저장이 끝난 상태였다.

```http
POST /_emdash/api/content/posts/{id}/publish
```

[발행 버튼 코드](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/admin/src/router.tsx#L2355-L2367)는 저장할 내용이 남아 있으면 먼저 저장한다. 그 뒤 [발행 요청](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/admin/src/lib/api/content.ts#L535-L550)에 본문을 다시 싣지 않는다. 어느 버전을 보고 눌렀는지 확인할 값인 `_rev`를 보낸다.

[발행 경로](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/astro/routes/api/content/%5Bcollection%5D/%5Bid%5D/publish.ts#L87-L98)에서 [실행 코드](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/emdash-runtime.ts#L6189-L6193)와 [발행 처리 함수](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/api/handlers/content.ts#L2678-L2688)를 따라가면 마침내 `ContentRepository.publish`가 나온다. [여기서 공개할 판을 고른다](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/database/repositories/content.ts#L2834-L2841). 수정본이 있으면 그 판이 먼저다.

그리고 [같은 UPDATE 문](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/database/repositories/content.ts#L2881-L2914)에서 세 가지 일이 일어난다.

1. 수정본에 든 본문과 요약문 같은 필드를 글 테이블에 쓴다.
2. `live_revision_id`에 그 수정본의 ID를 넣는다.
3. `draft_revision_id`를 비운다.

저장할 때 생긴 `P8K88`이 그대로 공개본 ID가 됐다. 발행 전후에 이 글의 수정 이력은 두 건으로 같았다. 독자 화면에서 마지막 0이 1로 바뀐 건 이때다.

<figure class="shot narrow"><button aria-label="캡처 확대" class="enlarge"><img alt="발행 직후 새 브라우저로 연 글. 본문은 1,201픽셀이고 원본 그림은 그대로다." src="/emdash/02/2-reader.png"></button><figcaption>발행 직후 새 브라우저로 연 글. 본문은 1,201픽셀이고 원본 그림은 그대로다.</figcaption></figure>

## 테마를 고칠 때는 26행과 237행을 먼저 본다

이제 반대로 독자가 주소를 열었을 때를 보자. 공식 블로그 템플릿의 `src/pages/posts/[slug].astro`를 열었다.

[26행](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/posts/%5Bslug%5D.astro#L20-L29)에서 주소 끝의 `red-dot`으로 글 한 편을 찾는다.

```ts
const { entry: post, error, cacheHint } = await getEmDashEntry("posts", slug);
```

`getEmDashEntry`는 [일반 독자의 요청](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/query.ts#L1429-L1449)에 `publishedOnly: true`를 붙인다. [Astro에 연결된 로더](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/live.config.ts#L8-L13)는 [글 테이블에서 공개 중인 행을 읽는다](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/loader.ts#L2236-L2255). 독자가 이 주소를 열 때마다 가장 최근에 저장한 수정본을 찾아오는 구조라면 아까 오타가 보였을 것이다.

[237행](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/posts/%5Bslug%5D.astro#L235-L239)은 받아 온 글에서 본문을 꺼내 화면에 그린다.

```astro
<PortableText value={post.data.content} />
```

처음 SQL에서 `children[0].text`까지 들어간 이유가 여기 있다. 이 글의 본문은 문단 안에 텍스트 조각을 넣어 저장한다. `PortableText`가 그 구조를 읽어 문단을 만든다. 제목 밑의 짧은 소개 문장은 따로 [163행에서 `post.data.excerpt`를 읽는다](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/posts/%5Bslug%5D.astro#L160-L165).

그런데 본문을 발행한 직후에도 RSS에는 1,201이 없었다.

## RSS가 그대로인 데는 두 가지 이유가 있었다

처음에는 RSS 파일 전체를 비교했다. 저장만 했는데도 해시가 달라졌다. [44행](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/rss.xml.ts#L39-L46)을 보니 요청할 때마다 `lastBuildDate`에 현재 시각을 넣고 있었다. 시계가 움직이는 걸 글이 바뀐 걸로 셀 뻔했다.

이번에는 `red-dot` 글에 해당하는 `<item>`만 잘라 비교했다. 본문을 고치기 전과 발행한 뒤의 SHA-256이 `c9696fa3…`로 같았다. [피드를 만드는 23행](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/rss.xml.ts#L11-L31)에 이유가 있었다.

```ts
const description = escapeXml(post.data.excerpt || "");
```

이 템플릿은 RSS의 설명에 요약문을 넣는다. 지금까지 내가 고친 건 본문이었다.

그래서 편집기 아래쪽 `Excerpt` 칸에 한 문장을 썼다.

> 본문은 1,201픽셀, 원본 그림은 1,200픽셀이다.

이번엔 직접 `Save`를 눌렀다. 새 문장은 편집기에만 보였다. 다시 `Publish changes`를 누르자 제목 밑의 소개 문장이 바뀌었고, 서버에서 새로 받은 RSS 항목도 `3229b970…`으로 바뀌었다. 글 주소와 최초 발행 시각은 그대로였다.

그런데 아까부터 피드를 열어 둔 브라우저 한 곳에서만 예전 문장이 나왔다.

| 요약문 발행 직후 같은 브라우저에서 한 일 | 받은 문장 | 전송량 |
|:--|:--|--:|
| 평소처럼 다시 요청 | EmDash에 글과 그림을… | 0바이트 |
| 캐시를 무시하고 새로 요청 | 본문은 1,201픽셀… | 1,101바이트 |
| 다시 평소처럼 요청 | 본문은 1,201픽셀… | 0바이트 |

[52행](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/rss.xml.ts#L49-L54)에서 응답에 `Cache-Control: public, max-age=3600`을 붙이고 있었다. 브라우저가 한 시간 동안 저장해 둔 응답을 다시 쓸 수 있다는 뜻이다. 발행 직후 첫 요청은 캐시에서 왔고, `fetch`에 `cache: "reload"`를 주자 새 응답을 받았다. 이 실험으로 특정 RSS 앱의 갱신 주기까지 알 수는 없다.

앞에서 본 두 장면은 겉보기에 같다. 본문만 고쳤을 때는 **서버가 만든 RSS 항목 자체가 같았다.** 요약문까지 고쳤을 때는 **서버의 항목이 바뀐 뒤에도 브라우저가 예전 응답을 썼다.**

## 이번엔 글을 그대로 두고 코드를 고쳤다

그렇다면 RSS에 본문을 넣는 데 발행 버튼이 필요할까?

블로그 템플릿 안에서 쓸 만한 함수를 하나 찾았다. 읽는 시간을 계산하려고 문단에서 글자만 뽑는 [`extractText`](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/utils/reading-time.ts#L34-L46)다. 실험용 블로그의 `src/pages/rss.xml.ts`에서 이 함수를 불러오고 설명을 만드는 한 줄을 바꿨다.

```diff
+ import { extractText } from "../utils/reading-time";

- const description = escapeXml(post.data.excerpt || "");
+ const description = escapeXml(extractText(post.data.content));
```

개발 서버에서 피드를 새로 요청했다. 방금 쓴 요약문 자리에 1편의 첫 문장이 나타났다.

> 가로 1,201픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다.

코드를 원래대로 되돌리자 요약문이 돌아왔다. 세 번 모두 글의 버전은 6, 공개본 ID는 `JRG3D`로 끝났다. 글 페이지의 HTML도 한 바이트도 달라지지 않았다.

이 함수는 글자만 꺼낸다. 그림과 서식을 보존하는 피드가 필요하면 그 부분은 따로 구현해야 한다.

## 내 테마에서 찾아볼 두 줄

이 템플릿으로 만든 글 한 편을 열어 두고 테마 소스에서 `getEmDashEntry(`와 `<PortableText`를 차례로 찾아보자. 첫 번째 줄에서 찾은 글이 두 번째 줄의 `value`에 어떻게 들어가는지 따라가면 된다. 그리고 RSS에서 다른 문장이 보인다면 피드가 어느 필드를 읽는지부터 확인하자.

내가 이 글에서 따라간 숫자 하나는 편집기에서 수정본으로, 발행 뒤 공개 본문으로, 거기서 다시 화면의 문단으로 옮겨 갔다. 1편의 빨간 점 그림은 그동안 계속 가로 1,200픽셀이었다.

다음에는 워드프레스에서 쓴 글을 가져온다. 사진 여러 장을 한데 묶어 둔 갤러리는 EmDash에서 어떤 데이터로 남을까?

**3편 · 워드프레스 글을 옮기면 갤러리까지 따라올까?**

---

### 실험 기록

EmDash 1.8.0과 Astro 7.5.2, Node.js 22.23.5, SQLite를 썼다. 1편의 글과 수정 이력, 이미지 정보를 두 개의 새 로컬 설치본에 각각 복사했다. 1편의 글 ID와 PNG를 유지하고 작성자는 각 설치본에서 만든 테스트 계정으로 연결했다. 관리자 등록에는 임시 가상 패스키를 썼다. 글 수정과 발행은 두 번 모두 관리자 화면에서 했다.

다섯 단계마다 관리자 응답과 SQLite, 비로그인 화면, 서버에서 새로 받은 RSS를 대조했다. 캐시 비교에는 같은 브라우저 세션을 유지했다. 표의 ID는 첫 실험 값이다. 두 번째 실험에서 새로 생긴 ID는 달랐고 화면과 피드가 바뀌는 순서는 같았다. 수정 이력을 쓰는 공식 블로그 템플릿을 기준으로 했다. [EmDash의 콘텐츠 상태 문서](https://docs.emdashcms.com/reference/content-lifecycle/)에서도 설정에 따른 차이를 확인할 수 있다.

<p class="back"><a href="/ko/notes/emdash-01/">← 1편 · Cloudflare는 왜 워드프레스를 다시 만들었을까?</a></p>

</article>
