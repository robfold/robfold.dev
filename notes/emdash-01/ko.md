---
title: Cloudflare는 왜 워드프레스를 다시 만들었을까?
date: 2026-12-17
summary: 공식 Node.js 블로그를 설치하고 첫 글을 옮겼다. 글은 열리는데 그림만 사라진 이유를 SQLite와 파일 저장 코드에서 찾았다.
draft: false
---
<section class="opening"><div class="intro"><p class="kicker">워드프레스 블로그 하나를 EmDash로 옮겨도 될까?</p>
<h1><span>Cloudflare는 왜</span> <span>워드프레스를 다시</span> <span>만들었을까?</span></h1>
<p class="deck">EmDash 설치부터 한글 글 한 편을 옮기기까지</p><p>EmDash를 설치한 날, 블로그를 두 개 만들었다. 첫 번째 블로그에 글을 한 편 쓰고 두 번째 블로그로 옮겼다. 이사할 짐이라곤 한글 두 문장과 빨간 점 하나였다.</p>
<p>두 번째 블로그에서 글을 열었다. 제목도 맞고 두 문장도 그대로였다. 새 글 목록을 보내는 RSS 피드에도 제목이 올라와 있었다.</p>
<p class="lost">빨간 점이 없었다.</p>
<p>그림을 되살린 다음, 깨졌을 때와 고쳤을 때의 HTML을 비교해 봤다. 각각 123,537바이트. 해시까지 같았다. <strong>글 주소만 검사했다면 그림이 깨진 채로 이사를 끝냈을 것이다.</strong></p>
</div>
<figure class="experiment"><div class="switches" role="group" aria-label="블로그 화면 비교"><button type="button" data-photo="db-only" aria-pressed="true">DB만 복사</button><button type="button" data-photo="restored" aria-pressed="false">PNG 추가</button><button type="button" data-photo="restart" aria-pressed="false">원본 재시작</button></div>
<button type="button" class="preview" aria-label="선택한 화면 확대"><img id="db-only" src="/emdash/01/db-only-390.png" alt="그림 칸에 대체 텍스트만 남은 두 번째 블로그" ><img id="restored" src="/emdash/01/restored-390.png" alt="저장 키와 같은 이름으로 PNG를 추가하자 그림이 돌아온 두 번째 블로그" hidden><img id="restart" src="/emdash/01/restored-390.png" alt="재시작 후 점이 보이는 첫 번째 블로그" hidden></button>
<figcaption><span aria-live="polite">글 200　·　그림 <b class="bad" id="status">404</b></span><span class="subtle">실제 캡처 · 눌러서 확대</span></figcaption></figure></section>

<article class="article">

## Cloudflare가 고치고 싶었던 것

워드프레스에서 새 글을 발행할 때마다 채팅방에 제목과 링크를 보내고 싶다고 하자. 플러그인을 하나 깐다. 내가 맡긴 일은 알림 한 줄 보내기다. 그 플러그인이 서버에서 할 수 있는 일도 거기까지일까?

워드프레스 플러그인은 워드프레스와 같은 PHP 환경에서 돈다. 새 글이 올라왔다는 [신호를 받아 함수를 실행](https://developer.wordpress.org/plugins/hooks/)할 수 있다. 이 신호는 **언제** 함수를 부를지 정한다. 그 함수가 데이터베이스에서 **무엇을** 읽어도 되는지까지 정해 주지는 않는다.

Cloudflare가 [EmDash를 발표하며](https://blog.cloudflare.com/emdash-wordpress/) 꺼낸 문제다. 워드프레스처럼 누구나 자기 서버에 사이트를 올리고 기능을 덧붙일 수 있게 하면서, 플러그인마다 허용할 일을 따로 정하고 싶었다. 그래서 Astro와 TypeScript로 새 CMS를 만들었다. 서버를 계속 켜 두지 않아도 요청이 들어오면 코드를 실행하는 Cloudflare의 호스팅 방식도 염두에 뒀다.

다만 플러그인 설치 방식에 따라 이 약속의 범위가 달라진다. EmDash의 [샌드박스 플러그인](https://docs.emdashcms.com/plugins/creating-plugins/choosing-a-format/)은 별도 환경에서 실행되고, 외부 통신도 허용한 범위로 제한할 수 있다. 네이티브 플러그인은 사이트와 같은 프로세스에서 돈다. 플러그인 하나를 직접 만들어 이 차이를 확인하는 건 4편의 몫이다.

내가 먼저 확인하고 싶었던 건 호스팅 쪽이었다. **Cloudflare 계정 없이도 내 컴퓨터에서 글을 쓰고, 발행하고, 그 글을 통째로 꺼내 갈 수 있을까?**

## EmDash 설치부터 첫 글까지

맥에서 설치했다. 아래 절차를 다시 확인할 때는 Node.js 22.23.5와 npm 10.9.9로 고정했다. [공식 시작 안내](https://docs.emdashcms.com/getting-started/)는 Node.js 22.23.4 이상을 안내한다. 예제에선 범용 템플릿을 쓰는데, 나는 글 목록과 상세 페이지가 갖춰진 `node:blog`를 골랐다.

```sh
npm create --yes emdash@1.8.0 rob-blog -- \
  --template node:blog --pm npm --yes --no-install
cd rob-blog
npm install --no-fund --no-audit
npm run dev
```

처음엔 디스크 여유 공간이 부족해 `ENOSPC`에서 멈췄다. 다시 시도하던 중에는 작업 폴더가 사라져 새로 시작했다. 마지막에 빈 폴더에서 성공한 기록을 보면 프로젝트 생성에 0.85초, 패키지 645개 설치에 9.77초가 걸렸다. 이때 설치된 버전은 EmDash 1.8.0, Astro 7.5.2다. 이미 받은 패키지가 캐시에 남아 있었다. 설정을 마치고 그림을 만들어 첫 글을 발행하기까지 합쳐서 약 3분. 앞서 실패한 시간은 빠져 있다.

`http://localhost:4321/_emdash/admin/`을 열자 사이트 이름을 물었다. 이름은 Robfold, 시작 방식은 **Empty site**를 골랐다. 글이 딱 한 편이면 나중에 DB를 열었을 때 어느 행을 봐야 할지 헷갈릴 일이 없다.

<figure class="shot"><button type="button" aria-label="그림 확대"><img alt="첫 설정 화면. Empty site를 고르면 글과 페이지의 구조만 가져온다." src="/emdash/01/01-setup.png"></button><figcaption>첫 설정 화면. Empty site를 고르면 글과 페이지의 구조만 가져온다.</figcaption></figure>

이름과 이메일을 적고 `Create passkey`를 눌러 패스키를 등록했다. 이 실험에서는 자동화 브라우저의 임시 가상 인증기를 썼다. 직접 설치할 때는 평소 쓰는 기기에서 브라우저의 패스키 등록 절차를 따르면 된다. Cloudflare 로그인 화면은 한 번도 나오지 않았다.

그런데 프로젝트의 `src/pages` 폴더를 열어 보면 방금 다녀온 관리자 페이지가 없다. `/_emdash/admin`을 패키지 소스에서 찾았다. [Astro 설정을 읽을 때](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/astro/integration/index.ts#L821-L829) EmDash가 [이 주소와 `admin.astro`를 직접 연결한다](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/astro/integration/routes.ts#L106-L114). 내가 고칠 블로그 화면은 프로젝트 안에, 관리자 화면은 설치한 패키지 안에 있다.

빈 사이트가 얼마나 비었는지 궁금해서 프로젝트 폴더에서 SQLite를 열어 봤다.

```sh
sqlite3 -readonly data.db 'SELECT count(*) FROM ec_posts;'
# 0
sqlite3 -readonly data.db 'SELECT count(*) FROM _emdash_migrations;'
# 101
```

글은 0편인데 DB 구조를 바꾼 이력은 벌써 101건이었다. [DB 초기화 코드](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/database/migrations/runner.ts#L628-L655)는 아직 적용하지 않은 변경을 순서대로 실행한다. [설정 화면의 요청을 받는 코드](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/astro/routes/api/setup/index.ts#L101-L120)에는 예제 글까지 넣을지 정하는 `includeContent`가 따로 있다. 그래서 빈 사이트에도 글을 쓸 자리는 이미 마련돼 있다.

## ‘서버를 다시 켜도 빨간 점은 남을까?’

이게 첫 글 제목이다. 파란 모눈 위에 빨간 점을 하나 찍어 `red-dot.png`라는 이름으로 저장했다. 그림이 잘리면 위치를 알 수 있게 점을 오른쪽으로 치우치게 놓았다. 이 파일을 `Featured Image`에 올리고 글 주소 끝에 들어갈 슬러그를 `red-dot`으로 정했다.

> 가로 1,200픽셀, 세로 630픽셀인 모눈종이에 빨간 점을 하나 찍었다. 서버를 껐다 켜고 이 문장과 그림을 다시 찾기로 했다.

<figure class="shot"><button type="button" aria-label="그림 확대"><img alt="대표 이미지와 한글 본문을 넣은 뒤 초안을 저장한 화면. 오른쪽에는 Draft version이라고 적혀 있다." src="/emdash/01/03-draft-saved.png"></button><figcaption>대표 이미지와 한글 본문을 넣은 뒤 초안을 저장한 화면. 오른쪽에는 Draft version이라고 적혀 있다.</figcaption></figure>

<a class="download" download="red-dot.png" href="/emdash/01/red-dot.png">실험에 쓴 빨간 점 그림 받기 ↓</a>

`Save draft`를 누른 다음 터미널에서 글을 요청했다. 관리자 브라우저의 로그인 정보가 따라가지 않도록 `curl`을 썼다.

```sh
curl -s -o /dev/null -w '%{http_code}\n' \
  http://localhost:4321/posts/red-dot
```

처음엔 `404`. 관리자 화면에서 `Publish now`를 누르고 확인 창에서도 발행을 선택했다. 똑같은 명령을 다시 실행하니 `200`이 나왔다. DB에서 이 글의 상태는 `draft`에서 `published`로, 버전은 1에서 2로 바뀌었다.

서버를 완전히 껐다가 같은 폴더에서 다시 켰다. 이번에 설치된 Astro 7.5.2는 개발 서버가 백그라운드에서 돌아서 이렇게 멈췄다. 터미널에서 직접 실행 중이면 그 창에서 `Ctrl+C`로 멈추면 된다.

```sh
./node_modules/.bin/astro dev stop
npm run dev -- --port 4321
```

로그인하지 않은 새 브라우저에서 같은 주소를 열었다. 빨간 점은 제자리에 있었다. 390픽셀 너비로 찍은 재시작 전후의 화면은 파일까지 똑같았다.

<figure class="shot narrow"><button type="button" aria-label="그림 확대"><img alt="서버를 다시 켠 뒤 로그인하지 않고 연 글. 오른쪽에 빨간 점이 보인다." src="/emdash/01/restored-390.png"></button><figcaption>서버를 다시 켠 뒤 로그인하지 않고 연 글. 오른쪽에 빨간 점이 보인다.</figcaption></figure>

이제 폴더를 통째로 옮기면 될까? 폴더 안에는 다시 설치할 수 있는 패키지만 수백 개다. 내가 만든 두 문장과 그림 한 장은 어디에 있을까?

## `red-dot.png`는 어디에 저장됐을까?

`uploads`를 열었다. `red-dot.png`가 없다. 대신 이름에 점이 두 개나 들어간 파일 한 개가 보였다.

```text
01MA2011ERWK4KA2VGK3N2D6TH.01MA2011F1SD0PB1HBEW8V24CY.png
```

설치할 때 생긴 [astro.config.mjs](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/astro.config.mjs#L28-L35)를 열면 이 블로그가 데이터를 두 군데에 나눠 보관하는 걸 볼 수 있다.

```js
emdash({
  database: sqlite({ url: "file:./data.db" }),
  storage: local({
    directory: "./uploads",
    baseUrl: "/_emdash/api/media/file",
  }),
})
```

[SQLite를 여는 함수](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/db/sqlite.ts#L16-L24)는 주소 앞의 `file:`을 떼고 `./data.db`를 연다. 이 안에 글과 함께 그림 정보도 들었다. 다음 쿼리는 첫 글의 대표 이미지 ID를 따라가서 그 그림을 찾는다.

```sql
SELECT p.slug, m.filename, m.storage_key, m.size
FROM ec_posts AS p
JOIN media AS m
  ON m.id = json_extract(p.featured_image, '$.id')
WHERE p.slug = 'red-dot';
```

한 줄이 나왔다. `filename`은 내가 붙인 이름인 `red-dot.png`, `storage_key`는 아까 폴더에서 본 긴 이름, 크기는 21,968바이트였다.

[로컬 저장소의 upload 함수](https://github.com/emdash-cms/emdash/blob/9787470108ded8a82d9a10b15e5953044ea48c46/packages/core/src/storage/local.ts#L73-L108)를 보면 이 긴 이름을 어디에 쓰는지 알 수 있다. `getFilePath(options.key)`로 최종 경로를 정한 뒤 임시 파일에 그림을 다 쓰고 나서 `fs.rename`으로 그 자리에 옮긴다. 관리자는 원래 이름을 보여 주고, 서버는 저장 키로 파일을 찾는다.

그러면 DB만 가져가도 EmDash는 그림의 이름과 크기, 심지어 어느 경로에서 찾아야 하는지까지 알 것이다. **정작 그 자리에 파일이 없다면 어떻게 될까?**

## 글은 200, 그림은 404

같은 템플릿으로 두 번째 블로그를 만들었다. 첫 번째 블로그의 `package-lock.json`을 가져와 `npm ci`로 같은 버전의 패키지를 설치했다. SQLite의 `.backup`으로 DB 복사본을 만들어 넣었다. `uploads`는 비워 뒀다. 두 번째 서버는 포트 4322에서 켰다.

첫머리에서 본 장면이 여기서 나왔다. DB 무결성 검사도 `ok`, 첫 화면도 정상, 글도 정상, RSS에서도 제목이 검색됐다. 그림이 들어갈 칸에만 ‘파란 모눈 위 오른쪽에 찍은 빨간 점’이라는 대체 텍스트가 남았다.

서버를 켜 둔 채로 첫 번째 블로그의 `uploads`에서 긴 이름을 가진 PNG 한 장을 가져와 두 번째 블로그의 같은 위치에 넣었다. 글은 다시 저장하지 않았다.

| 로그인 없이 확인한 대상 | 원본 재시작 후 | DB만 복사 | PNG 추가 |
|:--|--:|--:|--:|
| 글 `/posts/red-dot` | 200 | 200 | 200 |
| 피드 `/rss.xml` | 200 | 200 | 200 |
| 원본 PNG | 200 | 404 | 200 |
| 브라우저가 요청한 그림 | 200 | 404 | 200 |

<figure class="shot narrow"><button type="button" aria-label="그림 확대"><img alt="두 번째 블로그에 PNG 한 장을 넣은 뒤 같은 주소를 다시 연 화면." src="/emdash/01/restored-390.png"></button><figcaption>두 번째 블로그에 PNG 한 장을 넣은 뒤 같은 주소를 다시 연 화면.</figcaption></figure>

왜 HTML은 한 글자도 바뀌지 않았을까? [블로그 템플릿의 글 페이지](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/posts/%5Bslug%5D.astro#L184-L198)는 `post.data.featured_image` 값이 있으면 이미지 컴포넌트를 넣는다. DB를 복사하면서 그 값도 따라왔다.

브라우저는 페이지를 받아서 읽다가 그림 주소를 만나면 그 주소로 다시 요청을 보낸다. **그림이 깨져 있던 동안에도 HTML은 정확한 주소를 가리키고 있었다.** 그 주소에서 돌려줄 파일 한 장이 빠졌을 뿐이다.

브라우저가 실제로 받은 그림은 화면 폭에 맞춘 WebP였다. 그래서 원본이 온전히 돌아왔는지는 별도로 확인했다. 올리기 전 PNG, 재시작 뒤 서버에서 받은 PNG, 두 번째 블로그에서 받은 PNG의 SHA-256이 모두 같았다.

```text
a1a74c67875bb2a0a345fb6ba324d44cf1eb5e5e615c918b32a6f812aa6d285c
```

첫 실험의 재시작과 복사 과정은 Node.js 26.7.0에서 돌았다. 버전을 22.23.5로 고정하고 새 폴더에 다시 옮겨 봤다. 이번에도 그림을 넣기 전과 후의 HTML은 같았다. 둘 다 123,506바이트였다. 앞선 실험과 31바이트 차이가 난 이유도 찾았다. 개발 서버가 HTML에 넣은 폴더 이름이 한 글자 짧아졌고, 그 이름이 정확히 31번 나왔다.

## 내 블로그를 옮긴다면

Cloudflare에 가입하지 않고 첫 글을 쓰고 발행했다. 개발 서버를 다시 켜도 글이 남았다. 두 번째 블로그에선 DB와 그림 한 장을 챙기자 독자에게 보이는 페이지까지 돌아왔다.

사이트 전체를 복구하려면 같은 버전의 앱과 설정, 관리자 로그인도 점검해야 한다. 암호화한 플러그인 설정이 있다면 [공식 백업 안내](https://docs.emdashcms.com/guides/backups/)에 따라 암호화 키도 따로 보관해야 한다. 아직 워드프레스에서 옮겨 온 글은 한 편도 없다.

이번에 내 이사 점검표에는 한 줄이 늘었다.

> 글이 열리면, 그 글의 첫 번째 그림도 열어 본다.

직접 해보려면 새 폴더에 EmDash를 설치하고, 한눈에 알아볼 그림을 붙여 글 한 편을 발행해 보자. 서버를 껐다 켠 뒤 새 시크릿 창에서 글 주소를 연다. 그림을 새 탭으로 따로 열어 보는 데까지가 첫 실험이다.

한 가지가 남았다. 지금 공개된 첫 문장의 ‘1,200’을 ‘1,201’로 고치고 초안만 저장하면, 글을 읽는 사람은 어느 숫자를 보게 될까? [RSS를 만드는 코드](https://github.com/emdash-cms/templates/blob/97f59b299a35a4459b2a3ede6d34243d1ab44070/blog/src/pages/rss.xml.ts#L20-L31)는 본문 대신 요약문을 읽는다. 요약문만 고치면 피드도 바로 바뀔까?

<p class="closing"><strong><a href="/ko/notes/emdash-02/">2편 · ‘발행’을 누르면 글 한 줄이 어떻게 웹페이지가 될까? →</a></strong></p>

</article>
