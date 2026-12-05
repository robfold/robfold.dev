---
title: lane-desk를 실행했는데 창이 보이지 않을 때
date: 2026-12-04
summary: 데모 창, Tally 상태, 세션 의존성을 순서대로 확인하는 macOS 첫 실행 체크리스트.
draft: false
---

여러 계정의 사용량을 보려 lane-desk를 실행했는데 창이 보이지 않는다면, 먼저 메뉴 막대 전용 실행인지 확인한다. 기본 실행은 메뉴 막대에만 표시된다. 메뉴가 노치 뒤에 가려진 경우도 있다.

이 글은 공개 README와 제작자의 수정 기록을 바탕으로 만든 재현 절차다. 고객의 유료 지원 성공 사례가 아니며, 아래 화면 동작은 독자의 Mac에서 확인해야 한다. 이 초안을 작성한 Linux 환경에서는 macOS 화면과 실제 계정 세션을 실행하지 않았다.

## 1. 계정을 연결하기 전에 데모 창 확인

macOS와 Node.js 22.12 이상이 필요하다. 터미널에서 버전을 먼저 기록한다.

```sh
sw_vers -productVersion
node --version
LANE_DESK_DEMO=1 npx lane-desk@0.2.1 --window
```

처음 실행하면 npm 패키지와 Electron을 내려받을 수 있다. 데모는 가상 계정을 쓴다. 기대 결과는 창이 열리고 메뉴 막대 제목이 `Demo`로 시작하는 것이다. 실제 계정 사용량이나 실제 세션 연결 성공을 뜻하지 않는다. 종료할 때 메뉴 막대 제목을 오른쪽 클릭하고 Quit을 선택한다.

창이 열리지 않으면 실행한 명령, 오류의 첫 줄, macOS·Node 버전, 창 표시 여부를 기록한다. 이 단계에서 계정 설정을 계속 바꾸지 않는다.

## 2. 실제 실행과 Tally 연결 구별

[Tally](https://github.com/jettoai/tally)가 실행 중이고 계정이 추가돼 있어야 사용량을 읽을 수 있다.

```sh
npx lane-desk@0.2.1 --window
```

Tally가 없으면 설치 안내가 나타난다. Tally가 있지만 실행이 실패하면 앱이 실행한 명령과 오류가 나온다. `tally`가 PATH에 없어도 앱은 `/Applications/Tally.app/Contents/Helpers/tally`를 찾으므로, `command -v tally` 실패만으로 미설치라고 단정하지 않는다.

| 관측 | 다음 확인 |
|---|---|
| 데모 창도 열리지 않음 | Node 버전과 최초 다운로드/실행 오류 |
| 데모는 열리고 실제 실행은 Tally 안내 | Tally 설치·실행·계정 등록 상태 |
| 실제 계정 카드가 보임 | 계정별 수치와 전체 합산 수치를 구별 |
| 카드가 보이지만 New session이 꺼짐 | tmux 설치 여부 |

카드 전체의 예측과 개별 계정의 잔여량은 같은 값이 아니다. 기록이 부족하면 예측을 기다려야 한다. 화면 표시만으로 새 세션 실행까지 성공했다고 기록하지 않는다.

## 3. 세션 시작을 별도로 확인

New session과 Attach에는 tmux 3.2 이상과 iTerm2가 필요하다.

```sh
tmux -V
```

iTerm2 설치도 확인한다. 실제 계정을 쓰는 단계에서는 본인이 선택한 계정과 작업 폴더를 확인한 뒤 New session을 누른다. 성공 기준은 iTerm 탭이 열리고 의도한 계정의 CLI 세션으로 연결되는 것이다. 데모 화면으로 이 검증을 대체하지 않는다.

## 남길 기록

날짜, lane-desk 실행 버전, macOS·Node·tmux 버전, 데모 창 결과, 실제 계정 카드 결과, 세션 시작 결과를 각각 성공/실패/미실행으로 적는다. 계정 주소·토큰·대화 원문·전체 진단 로그는 공개하지 않는다.

[현재 README](https://github.com/robfold/lane-desk#install)와 [첫 실행 수정 기록](https://github.com/robfold/lane-desk/pull/3), [세션 의존성 수정 기록](https://github.com/robfold/lane-desk/pull/4), [업그레이드 수정 기록](https://github.com/robfold/lane-desk/pull/5)을 참고했다. 과거 수정 기록을 현재의 미해결 결함으로 해석하지 않는다. 이 글은 재현성을 위해 0.2.1을 지정했으며 최신 버전의 동작은 해당 버전 README로 다시 확인한다.

## 내 Mac에서 계속 막힌다면

Mac 1대의 첫 실행 문제 1개를 함께 재현하고, 해결 또는 우회 절차와 확인 체크리스트를 남기는 파일럿을 준비하고 있다. 먼저 환경과 막힌 단계를 알려주면 지원 범위를 확인한다. 비용과 일정은 범위 확인 후 별도로 합의한다.

[파일럿 범위 문의하기](https://github.com/robfold/robfold.dev/issues/new?title=lane-desk%20pilot&body=Source%3A%20blog-lane-desk%0AFirst%20heard%20from%20%28GitHub%20profile%20%2F%20blog%20%2F%20other%20%2F%20unknown%29%3A%20%0AmacOS%20version%3A%20%0ABlocked%20step%3A%20%0APreferred%20schedule%3A%20)

GitHub 로그인 후 작성하는 공개 이슈다. 출처 응답은 선택 사항이다. 비밀값·계정 주소·비공개 저장소·원본 로그는 쓰지 말고, 환경 버전과 막힌 단계만 알려준다.
