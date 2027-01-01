---
title: "주방 하나를 차리는 일, Claude 에이전트 구성하기"
description: "Anthropic이 권장하는 방식대로 CLAUDE.md(룰), 스킬, 훅과 권한(하네스), 서브에이전트, 에이전트 팀을 언제 어떻게 나눠 쓰는지, 그리고 하지 말아야 할 것은 무엇인지 식당 주방 비유와 실제 설정 파일로 설명합니다."
pubDatetime: 2026-12-19T11:30:00+09:00
tags:
  - 개발
  - Claude
  - AI 에이전트
---

Claude Code 같은 코딩 에이전트를 쓰다 보면 비슷한 고민이 생깁니다. "테스트는 `./gradlew test`로 돌려"라는 말을 세션마다 다시 하고, 배포 절차를 채팅창에 또 붙여 넣고, 하지 말라고 한 파일을 가끔 고쳐 놓은 걸 발견합니다. 그래서 지시를 한 파일에 몰아 적기 시작하면, 파일은 점점 길어지는데 정작 중요한 줄은 지켜지지 않습니다.

Anthropic은 이 문제를 **지시의 종류에 따라 담는 그릇을 나누는 것**으로 풉니다. 항상 알아야 하는 규칙은 `CLAUDE.md`에, 가끔 필요한 절차는 스킬에, 예외 없이 지켜야 하는 규칙은 훅과 권한 설정에, 결과만 필요한 곁가지 일은 서브에이전트에, 서로 의견을 나눠야 하는 큰일은 에이전트 팀에 맡깁니다. 이 글에서는 Anthropic의 공식 문서와 엔지니어링 블로그를 바탕으로 **각 그릇이 무엇이고, 언제 무엇을 고르며, 무엇을 하지 말아야 하는지**를 차례로 정리합니다.

## 왜 룰·스킬·하네스를 나눠서 쓸까?

**1. 왜 에이전트 설정을 여러 종류로 나눠 쓰나요?**
지시마다 **필요한 시점**과 **지켜져야 하는 강도**가 다르기 때문입니다. 빌드 명령처럼 매번 알아야 하는 것, 배포 절차처럼 가끔만 필요한 것, 비밀 파일 수정 금지처럼 단 한 번도 어기면 안 되는 것을 같은 방식으로 다루면 어느 쪽도 제대로 되지 않습니다.

**2. 왜 같은 방식으로 다루면 안 되나요?**
모델이 한 번에 볼 수 있는 내용(컨텍스트)에 들어간 글은 **모든 작업에서 모델의 주의를 조금씩 차지**합니다. 지금 하는 일과 상관없는 절차가 많이 들어 있을수록 정말 중요한 줄이 묻힙니다. 그리고 모델이 읽는 글은 어디까지나 **부탁**이라서, 아무리 강하게 써도 모델이 따를지는 매번 모델이 판단합니다.

**3. 이렇게 나누기 전에는 어떻게 했나요?**
모든 지시를 **하나의 긴 프롬프트나 설정 파일**에 몰아 적거나, 필요할 때마다 채팅창에 절차를 붙여 넣었습니다. 지켜지지 않는 줄이 있으면 `IMPORTANT`나 대문자로 강조를 덧붙였고, 일이 커지면 한 세션이 파일 탐색, 구현, 검토를 모두 떠안았습니다.

**4. 그 방식의 한계는 무엇이었나요?**
세 가지였습니다. 첫째, **파일이 길어질수록 지시를 따르는 비율이 떨어졌습니다.** 둘째, 강조를 아무리 붙여도 **"반드시"를 보장할 방법이 없었습니다.** 셋째, 탐색 로그와 검토 결과가 한 대화에 쌓여 **작업 맥락이 뒤섞이고**, 자기가 만든 결과를 자기가 검토하니 문제를 놓쳤습니다.

**5. 지금의 구성 방식은 이 한계를 어떻게 극복했나요?**
지시를 **언제 불러오는지**와 **누가 실행을 책임지는지**에 따라 나눴습니다. 항상 필요한 것만 매번 불러오고(`CLAUDE.md`), 나머지는 필요할 때 불러오며(규칙의 경로 조건, 스킬), 예외가 없어야 하는 것은 모델이 아니라 실행 환경이 직접 집행하게 했습니다(훅, 권한). 곁가지 일과 검토는 **별도의 컨텍스트를 가진 다른 에이전트**에게 맡겨 맥락을 분리했습니다.

> 🎯 **사용하는 이유:** 필요한 지시를 필요한 때에만 모델에게 보여 주고, 반드시 지켜야 하는 규칙은 실행 환경이 집행하게 해서, 에이전트가 더 정확하고 예측 가능하게 일하도록 하기 위해서입니다.
>
> 🎯 **극복한 문제:** 모든 지시를 한 프롬프트에 몰아넣어 중요한 규칙이 묻히고, 강조만으로는 준수를 보장할 수 없으며, 한 대화에 모든 작업이 섞이던 문제를, 불러오는 시점과 집행 주체가 다른 여러 층으로 나눠 해결했습니다.

## 기본 개념: 요리사와 주방

> 🍳 **비유: 실력 좋은 요리사를 위한 주방 차리기**
>
> 실력이 아주 좋은 요리사(**모델**)를 새로 모셨다고 해 봅시다. 요리 실력은 이미 충분하지만, 우리 식당의 사정은 모릅니다. 어떤 거래처에서 재료를 받는지, 단골손님이 무엇을 싫어하는지, 가스 밸브는 어디 있는지요.
>
> 그래서 사장님은 **주방**(**하네스**)을 차립니다. 칼과 화구 같은 조리 도구, 벽에 붙은 주방 규칙판, 책장의 레시피 바인더, 요리사가 깜빡해도 알아서 작동하는 가스 차단기까지요. 바쁠 때는 보조 요리사를 부르고, 큰 연회가 잡히면 여러 셰프가 한 팀으로 일합니다.
>
> 좋은 주방은 요리사를 가르치려 들지 않습니다. **요리사가 혼자서는 알 수 없는 것만 알려 주고, 절대 일어나면 안 되는 사고만 장치로 막습니다.**

여기서 **하네스**(harness)는 원래 말에 채우는 마구를 뜻하는 단어입니다. AI 에이전트에서는 모델을 감싸서 도구를 쥐여 주고, 작업 반복(루프)을 돌리고, 권한을 관리하는 실행 환경 전체를 말합니다. Claude Code가 바로 하네스이고, Anthropic은 그 바탕이 되는 Claude Agent SDK를 "범용 에이전트 하네스"라고 부릅니다. **컨텍스트**는 모델이 한 번에 보고 있는 글 전체로, 요리사가 지금 머릿속에 담아 두고 있는 정보에 해당합니다.

| 구성 요소 | 주방 비유 | 설명 |
| --- | --- | --- |
| 모델 (Claude) | 요리사 | 판단하고 코드를 쓰는 주체입니다 |
| 하네스 (Claude Code) | 주방 전체 | 도구, 작업 루프, 권한, 설정을 갖춘 실행 환경입니다 |
| `CLAUDE.md` | 벽에 붙은 주방 규칙판 | 세션마다 처음부터 끝까지 읽히는 프로젝트 지시입니다 |
| `.claude/rules/` | 코너별 안내문 | 특정 경로의 파일을 다룰 때만 읽히는 규칙입니다 |
| 스킬 | 책장의 레시피 바인더 | 평소엔 표지(설명)만 보이고, 필요할 때 본문을 펼치는 절차입니다 |
| 훅 | 가스 차단기·자동 타이머 | 정해진 시점마다 모델의 판단과 상관없이 실행되는 스크립트입니다 |
| 권한(`deny` 규칙) | 잠긴 창고 | 아예 열 수 없게 막아 둔 파일과 명령입니다 |
| MCP | 거래처 직통 전화 | 외부 서비스(DB, 이슈 트래커 등)에 연결하는 표준 방식입니다 |
| 서브에이전트 | 뒷방 준비실의 보조 요리사 | 자기 컨텍스트에서 일하고 결과 요약만 돌려주는 일꾼입니다 |
| 에이전트 팀 | 연회를 함께 맡은 셰프 팀 | 작업 목록을 공유하고 서로 직접 대화하는 여러 세션입니다 |
| 플러그인 | 프랜차이즈 운영 키트 | 스킬·훅·서브에이전트·MCP를 묶어 다른 저장소에 설치하는 꾸러미입니다 |

### 무엇이 언제 요리사의 머릿속에 들어갈까?

이 구성의 핵심은 **불러오는 시점이 다르다**는 것입니다. 아래 그림에서 세션이 진행되는 동안 오른쪽 상자(컨텍스트)에 무엇이 언제 쌓이는지, 그리고 훅은 왜 상자 밖에 있는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 380" role="img" aria-label="세션 진행에 따라 컨텍스트에 쌓이는 내용. 세션을 시작하면 CLAUDE.md 전체와 스킬의 이름·설명 목록이 들어옵니다. Kotlin 파일을 열면 그 경로에 맞는 규칙 파일이 추가됩니다. 배포를 요청하면 deploy 스킬의 본문이 펼쳐집니다. 파일을 수정하면 훅이 테스트를 실행하지만, 훅은 컨텍스트 바깥에서 돌기 때문에 컨텍스트를 차지하지 않습니다.">
<text class="dg-title" x="8" y="20">세션에서 일어난 일</text>
<text class="dg-title" x="344" y="20">요리사의 머릿속 (컨텍스트)</text>
<rect class="dg-sep" x="340" y="32" width="288" height="252" rx="8" fill="none"/>
<rect class="dg-surface" x="16" y="44" width="280" height="40" rx="6"/><text class="dg-center" x="156" y="64">① 세션 시작</text>
<rect class="dg-surface" x="16" y="104" width="280" height="40" rx="6"/><text class="dg-center" x="156" y="124">② src/main/kotlin/Order.kt 를 엶</text>
<rect class="dg-surface" x="16" y="164" width="280" height="40" rx="6"/><text class="dg-center" x="156" y="184">③ "배포해 줘" 라고 요청</text>
<rect class="dg-surface" x="16" y="224" width="280" height="40" rx="6"/><text class="dg-center" x="156" y="244">④ 파일을 수정함</text>
<g class="dg-on dg-on-15"><rect class="dg-a" x="352" y="44" width="264" height="40" rx="6"/><text class="dg-center dg-a-text" x="484" y="64">CLAUDE.md 전체 (규칙판)</text></g>
<g class="dg-on dg-on-25"><rect class="dg-surface" x="352" y="92" width="264" height="32" rx="6"/><text class="dg-center" x="484" y="108">스킬 이름·설명 목록 (바인더 표지)</text></g>
<g class="dg-on dg-on-45"><rect class="dg-b" x="352" y="134" width="264" height="40" rx="6"/><text class="dg-center dg-b-text" x="484" y="154">rules/kotlin.md (코너 안내문)</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="352" y="184" width="264" height="56" rx="6"/><text class="dg-center dg-b-text" x="484" y="204">deploy 스킬 본문</text><text class="dg-center dg-b-text" x="484" y="224">(바인더를 펼침)</text></g>
<g class="dg-on dg-on-85"><rect class="dg-free" x="352" y="300" width="264" height="56" rx="6"/><text class="dg-center dg-free-text" x="484" y="320">훅: ./gradlew test 실행</text><text class="dg-center dg-free-text" x="484" y="340">(상자 밖, 가스 차단기)</text><line class="dg-line" x1="296" y1="244" x2="340" y2="320"/><polygon class="dg-arrowhead" points="338,310 348,326 334,322"/></g>
</svg>
<figcaption>그림 1. 규칙판은 처음부터, 코너 안내문과 레시피 본문은 필요할 때 들어오고, 훅은 컨텍스트 밖에서 실행됩니다.</figcaption>
</figure>

🍳 규칙판에 적힌 것은 요리사가 매 순간 머릿속에 들고 있어야 하는 내용입니다. 그래서 규칙판은 **짧을수록 좋고**, 가끔 필요한 레시피는 바인더에 넣어 책장에 꽂아 둡니다.

## 무엇을 언제 쓸까: 구성 요소 비교

공식 문서는 각 구성 요소를 "언제 불러오는가"와 "얼마나 강하게 지켜지는가"로 나눕니다. Anthropic 블로그의 한 문장이 이 표를 요약합니다. "각 방식은 컨텍스트 비용과 권위(authority)를 맞바꾼다."

| 구성 요소 | 언제 불러오나 | 컨텍스트 비용 | 지켜지는 강도 | 알맞은 내용 | 비유 |
| --- | --- | --- | --- | --- | --- |
| `CLAUDE.md` | 세션 시작 | 매 요청마다 전부 | 대체로 지킴 (모델이 판단) | 빌드·테스트 명령, 코드만 봐선 모르는 결정 | 규칙판 |
| `.claude/rules/` (`paths`) | 맞는 파일을 다룰 때 | 필요할 때만 | 대체로 지킴 | 특정 디렉터리·언어에만 해당하는 규칙 | 코너 안내문 |
| 스킬 | 설명은 시작 시, 본문은 사용 시 | 낮음 | 대체로 지킴 | 배포·릴리스 절차, 팀의 작업 방식 | 레시피 바인더 |
| 훅 | 정해진 이벤트마다 | 0 (출력을 돌려줄 때만) | **항상 지켜짐** | 수정 후 포맷, 위험 명령 차단, 완료 전 테스트 | 가스 차단기 |
| 권한 `deny` | 도구 호출마다 | 0 | **항상 지켜짐** | 비밀 파일 읽기 금지 | 잠긴 창고 |
| 서브에이전트 | 생성할 때 | 메인과 분리 | 해당 없음 | 많이 읽고 짧게 보고하는 일, 독립 검토 | 보조 요리사 |
| 에이전트 팀 | 생성할 때 | 팀원마다 따로 (가장 큼) | 해당 없음 | 서로 반박하며 조사, 영역이 나뉜 병렬 구현 | 셰프 팀 |

### 언제 무엇을 추가할까

공식 문서는 처음부터 모든 것을 갖추지 말고, **신호가 보일 때 하나씩 추가하라**고 권합니다. 아래는 문서의 표를 옮기고 비유를 붙인 것입니다.

| 이런 일이 생기면 | 이것을 추가 | 비유 |
| --- | --- | --- |
| 같은 규칙이나 명령을 두 번 틀림 | `CLAUDE.md`에 한 줄 | 규칙판에 적기 |
| 같은 시작 프롬프트를 계속 입력함 | 사용자가 부르는 스킬 | 자주 쓰는 레시피를 바인더로 |
| 같은 절차를 세 번째 붙여 넣음 | 스킬 | 구두 설명을 레시피로 |
| 모델이 못 보는 시스템의 데이터를 계속 복사해 줌 | MCP 서버 | 거래처 직통 전화 개통 |
| 곁가지 작업의 출력이 대화를 뒤덮음 | 서브에이전트 | 손질은 뒷방에서 |
| 부탁하지 않아도 매번 일어나야 함 | 훅 | 자동 타이머 설치 |
| 두 번째 저장소에도 같은 설정이 필요함 | 플러그인 | 프랜차이즈 키트로 묶기 |

> 💡 처음 시작한다면 `CLAUDE.md` 하나로 충분합니다. 공식 문서도 "먼저 CLAUDE.md로 시작하고, 다른 확장은 구체적인 계기가 생길 때 추가하라"고 안내합니다.

## 동작 순서: 세션 하나에서 일어나는 일

1. **세션 시작:** Claude Code가 `CLAUDE.md`(조직 → 사용자 → 프로젝트 → 로컬 순서), 경로 조건이 없는 규칙, 스킬의 이름과 설명, MCP 도구 이름을 불러옵니다.
2. **작업 이해:** 모델이 요청을 읽고 코드를 탐색합니다. 특정 경로의 파일을 열면 그 경로에 맞는 규칙과 하위 디렉터리의 `CLAUDE.md`가 그때 추가됩니다.
3. **스킬 선택:** 요청이 어떤 스킬의 설명과 맞으면 모델이 그 스킬의 본문을 불러옵니다. 사용자가 `/스킬이름`으로 직접 부를 수도 있습니다.
4. **도구 호출:** 파일 수정이나 명령 실행 직전에 `PreToolUse` 훅과 권한 규칙이 검사합니다. 막히면 그 이유가 모델에게 돌아갑니다.
5. **위임:** 많이 읽어야 하는 조사나 독립적인 검토는 서브에이전트에게 맡기고, 요약만 돌려받습니다.
6. **도구 실행 후:** `PostToolUse` 훅이 포맷터나 린터를 돌립니다.
7. **종료 시도:** 모델이 끝내려 하면 `Stop` 훅이 테스트를 돌리고, 실패하면 모델을 다시 일하게 돌려보냅니다.

🍳 요리사가 판단하는 단계(2, 3, 5)와 주방 장치가 알아서 작동하는 단계(4, 6, 7)가 번갈아 나옵니다. 판단은 요리사에게, 사고 방지는 장치에게 맡기는 것이 이 구조의 요점입니다.

## 실전 준비물

이제부터는 개발자를 위한 실전 설정입니다. **2026년 12월 기준 Claude Code 공식 문서**를 따랐고, 예시 프로젝트는 Kotlin + Spring Boot + Gradle Kotlin DSL 프로젝트입니다. 이 글의 예제는 프로그램 코드가 아니라 **설정 파일**(Markdown, JSON, 셸 스크립트)이라 Kotlin이 아닌 각 파일 형식으로 표기했습니다.

설정이 놓이는 위치부터 봅니다.

```text
my-shop/
├── CLAUDE.md                     # 규칙판: 팀이 공유하는 프로젝트 지시
├── CLAUDE.local.md               # 나만의 메모 (.gitignore에 추가)
├── .claude/
│   ├── settings.json             # 훅과 권한 (하네스 설정, 팀 공유)
│   ├── rules/
│   │   └── kotlin.md             # 코너 안내문: Kotlin 파일을 다룰 때만
│   ├── skills/
│   │   └── deploy/
│   │       └── SKILL.md          # 레시피 바인더: /deploy
│   ├── agents/
│   │   └── code-reviewer.md      # 보조 요리사 정의
│   └── hooks/
│       └── protect-files.sh      # 가스 차단기 스크립트
├── build.gradle.kts
└── src/main/kotlin/...
```

개인용 설정은 `~/.claude/` 아래에 같은 구조(`~/.claude/CLAUDE.md`, `~/.claude/skills/`, `~/.claude/agents/`)로 둡니다.

## 기본: 규칙판과 코너 안내문

### CLAUDE.md는 짧게, 코드에 없는 것만

공식 문서의 기준은 분명합니다. **"코드를 읽어서 찾을 수 있고, 실제로 찾아볼 것이라면 적지 말라."** 디렉터리 구조나 아키텍처 설명은 모델이 직접 읽어서 알아냅니다. 적어야 할 것은 검증 명령, 코드가 오해를 부르는 곳, 회의에서 정한 결정, 두 번 이상 고쳐 준 것입니다. 파일 길이는 **200줄 이하**를 목표로 합니다.

```markdown
# Commands
- Build: ./gradlew build
- Run one test class: ./gradlew test --tests "com.myshop.order.OrderServiceTest"
- Lint: ./gradlew ktlintCheck

# Conventions
- 예외는 com.myshop.common.error 의 BusinessException 으로 던진다. 문자열 예외 금지
- legacy/ 패키지는 아직 운영 중이지만 새 코드에서 그 패턴을 따라 하지 않는다

# Gotchas
- 통합 테스트는 Docker가 필요하다 (Testcontainers)
```

테스트 명령이 맨 위에 있는 이유가 있습니다. 모델은 **자기가 한 일을 확인할 방법**이 있어야 스스로 고치며 끝까지 갑니다. 공식 문서는 "저장소에 이미 검사 도구가 있다면, `CLAUDE.md`에서 가장 쓸모 있는 한 줄은 그것을 실행하는 명령"이라고 말합니다.

| 넣을 것 | 뺄 것 |
| --- | --- |
| 테스트·린트·빌드 명령, 테스트 하나만 돌리는 법 | 디렉터리 구조, 아키텍처 설명 (모델이 읽어서 앎) |
| 따라 하면 안 되는 옛 패턴, 안 쓰는 것 같지만 쓰는 디렉터리 | 일반적인 코딩 상식 ("깔끔하게 작성") |
| 저장소에 없는 팀의 결정 | 가끔만 필요한 긴 절차 (스킬로) |
| 두 번 이상 고쳐 준 것 | 예외가 없어야 하는 금지 사항 (훅·권한으로) |
| | 개인 취향 (`CLAUDE.local.md`나 `~/.claude/CLAUDE.md`로) |

> 💡 `/init`을 실행하면 코드베이스를 분석해 첫 `CLAUDE.md`를 만들어 줍니다. 공식 문서 표현대로 그다음 일은 "대부분 줄을 지우는 것"입니다. 다른 파일을 `@docs/conventions.md`처럼 불러올 수도 있지만, 불러온 파일도 함께 로드되므로 컨텍스트 비용은 줄지 않습니다.

### 일부 경로에만 해당하면 rules로

Kotlin 파일에만 해당하는 규칙을 `CLAUDE.md`에 두면 문서 작업을 할 때도 매번 읽힙니다. `.claude/rules/`에 `paths`를 붙이면 맞는 파일을 읽거나 수정할 때만 불러옵니다.

```markdown
---
paths:
  - "src/main/kotlin/**/*.kt"
  - "src/test/kotlin/**/*.kt"
---
- 서비스 클래스의 public 함수에는 KDoc을 단다
- 테스트 이름은 백틱 문장으로 쓴다 (예: `주문이 없으면 예외를 던진다`)
```

| 항목 | 하는 일 | 비유 |
| --- | --- | --- |
| 파일 위치 `.claude/rules/*.md` | 하위 폴더까지 모두 찾아 규칙으로 등록 | 주방 곳곳에 붙인 안내문 |
| `paths` 없음 | 세션 시작 시 `CLAUDE.md`처럼 항상 로드 | 입구에 붙인 안내문 |
| `paths` 있음 | 맞는 파일을 다룰 때만 로드 | 튀김 코너에 서야 보이는 안내문 |

## 기본: 레시피 바인더, 스킬

스킬은 `SKILL.md` 하나와 필요하면 참고 파일, 스크립트를 담은 폴더입니다. 평소에는 **이름과 설명만** 컨텍스트에 있고, 요청이 설명과 맞거나 사용자가 `/deploy`처럼 부르면 그때 본문을 불러옵니다. 이것을 **점진적 공개**(progressive disclosure)라고 합니다. Claude Code의 스킬은 여러 AI 도구가 함께 쓰는 공개 표준인 **Agent Skills**를 따릅니다.

배포처럼 부작용이 있는 절차는 모델이 스스로 시작하지 못하게 막아 둡니다.

```markdown
---
name: deploy
description: 스테이징에 배포한다. 버전을 올리고 태그를 푸시하면 CI가 배포한다.
disable-model-invocation: true
---
1. main 브랜치이고 작업 트리가 깨끗한지 확인한다. 아니면 멈추고 묻는다.
2. ./gradlew build 가 통과하는지 확인한다.
3. 지난 태그 이후 머지된 PR을 CHANGELOG.md 에 한 줄씩 요약한다.
4. v<새 버전> 태그를 만들어 푸시한다. 로컬에서 직접 배포하지 않는다.
```

| frontmatter 필드 | 하는 일 | 비유 |
| --- | --- | --- |
| `name` | `/` 메뉴에 보이는 이름 (생략하면 폴더 이름) | 바인더 이름표 |
| `description` | 모델이 이 스킬을 언제 쓸지 판단하는 근거 | 바인더 표지의 한 줄 소개 |
| `disable-model-invocation: true` | 모델이 스스로 불러오지 못하고 사용자만 `/deploy`로 실행 | 사장님 허락이 있어야 펼치는 바인더 |
| `allowed-tools` | 스킬 실행 중 승인 없이 쓸 수 있는 도구 | 이 레시피용으로 미리 꺼내 둔 도구 |
| `context: fork` | 스킬을 별도 서브에이전트 컨텍스트에서 실행 | 레시피를 들고 뒷방에 가서 만들어 오게 함 |

> 💡 공식 문서는 `SKILL.md`를 **500줄 이하**로 유지하고, 긴 참고 자료는 `reference.md` 같은 별도 파일로 빼서 본문에서 링크하라고 권합니다. 그러면 참고 파일은 모델이 필요하다고 판단할 때만 읽힙니다. `description`은 목록에서 1,536자에서 잘리므로 **핵심 용도를 앞에** 씁니다.

## 심화 1: 하네스로 집행하기 (훅과 권한)

`CLAUDE.md`에 "`.env`는 절대 수정하지 말 것"이라고 적으면 모델은 거의 언제나 지킵니다. 하지만 공식 문서의 표현대로 "**아무리 강하게 써도, 그 줄을 따를지는 여전히 Claude의 판단**"입니다. 예외가 하나도 없어야 하는 규칙은 하네스가 직접 집행하게 옮깁니다.

아래 그림에서 같은 수정 요청이 훅이라는 관문을 지날 때, 일반 파일은 통과하고 `.env`는 막혀서 **막힌 이유가 모델에게 되돌아가는** 흐름을 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 300" role="img" aria-label="PreToolUse 훅이 수정 요청을 검사하는 흐름. 위쪽에서는 Order.kt 수정 요청이 훅을 지나 exit 0으로 통과하고 파일이 수정됩니다. 아래쪽에서는 .env 수정 요청이 훅에서 exit 2로 막히고, 막힌 이유가 stderr로 Claude에게 되돌아갑니다. CLAUDE.md의 한 줄은 부탁이고 훅은 잠금장치입니다.">
<text class="dg-label" x="81" y="30" text-anchor="middle">요리사 (Claude)</text>
<text class="dg-label" x="320" y="30" text-anchor="middle">PreToolUse 훅</text>
<text class="dg-label" x="552" y="30" text-anchor="middle">실제 파일</text>
<rect class="dg-surface" x="16" y="52" width="130" height="44" rx="6"/><text class="dg-center" x="81" y="74">Edit Order.kt</text>
<rect class="dg-surface" x="250" y="52" width="140" height="44" rx="6"/><text class="dg-center" x="320" y="74">경로 검사</text>
<rect class="dg-surface" x="480" y="52" width="144" height="44" rx="6"/><text class="dg-center dg-label" x="552" y="74">대기</text>
<g class="dg-on dg-on-15"><line class="dg-line" x1="146" y1="74" x2="240" y2="74"/><polygon class="dg-arrowhead" points="240,68 250,74 240,80"/></g>
<g class="dg-on dg-on-25"><rect class="dg-b" x="250" y="52" width="140" height="44" rx="6"/><text class="dg-center dg-b-text" x="320" y="74">✓ exit 0</text><line class="dg-line" x1="390" y1="74" x2="470" y2="74"/><polygon class="dg-arrowhead" points="470,68 480,74 470,80"/></g>
<g class="dg-on dg-on-35"><rect class="dg-b" x="480" y="52" width="144" height="44" rx="6"/><text class="dg-center dg-b-text" x="552" y="74">수정됨</text></g>
<line class="dg-sep" x1="0" y1="124" x2="640" y2="124"/>
<rect class="dg-surface" x="16" y="152" width="130" height="44" rx="6"/><text class="dg-center" x="81" y="174">Edit .env</text>
<rect class="dg-surface" x="250" y="152" width="140" height="44" rx="6"/><text class="dg-center" x="320" y="174">경로 검사</text>
<rect class="dg-surface" x="480" y="152" width="144" height="44" rx="6"/><text class="dg-center dg-label" x="552" y="174">대기</text>
<g class="dg-on dg-on-45"><line class="dg-line" x1="146" y1="174" x2="240" y2="174"/><polygon class="dg-arrowhead" points="240,168 250,174 240,180"/></g>
<g class="dg-on dg-on-55"><rect class="dg-bad" x="250" y="152" width="140" height="44" rx="6"/><text class="dg-center dg-bad-text" x="320" y="174">✗ exit 2</text><rect class="dg-cancel" x="480" y="152" width="144" height="44" rx="6"/><text class="dg-center dg-cancel-text" x="552" y="174">손대지 않음</text></g>
<g class="dg-on dg-on-65"><path class="dg-line-bad" d="M320 196 L320 226 L81 226 L81 206"/><polygon class="dg-arrowhead" points="75,208 81,198 87,208"/><text class="dg-label dg-center" x="200" y="242">막힌 이유(stderr)가 Claude에게 전달됨</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="282" text-anchor="middle">CLAUDE.md의 "건드리지 마"는 부탁, 훅은 잠금장치</text></g>
</svg>
<figcaption>그림 2. 훅은 모델이 기억하든 말든 매번 실행되고, exit 2로 막으면 이유가 모델에게 돌아가 다른 방법을 찾게 합니다.</figcaption>
</figure>

### 위험한 수정 막기: PreToolUse 훅

공식 문서의 예제를 이 프로젝트에 맞게 보호 대상만 바꿨습니다. 훅은 도구 호출 정보를 JSON으로 표준 입력에 받고, **exit 2로 끝나면 호출을 막고 stderr 내용을 모델에게 전달**합니다.

```bash
#!/bin/bash
# .claude/hooks/protect-files.sh
INPUT=$(cat)

# jq가 입력을 못 읽으면 막고, file_path가 없으면 빈 문자열로 통과시킨다
FILE_PATH=$(echo "$INPUT" | jq -er '.tool_input.file_path // ""') || { echo "Blocked: can't read hook input" >&2; exit 2; }
FILE_PATH="${FILE_PATH//\\//}"

PROTECTED_PATTERNS=(".env" "gradle/wrapper/" ".git/")

for pattern in "${PROTECTED_PATTERNS[@]}"; do
  if [[ "$FILE_PATH" == *"$pattern"* ]]; then
    echo "Blocked: $FILE_PATH matches protected pattern '$pattern'" >&2
    exit 2
  fi
done

exit 0
```

`chmod +x .claude/hooks/protect-files.sh`로 실행 권한을 주고, `.claude/settings.json`에 등록합니다. 같은 파일에 **완료 전 테스트 강제**(`Stop` 훅)와 **권한 규칙**도 함께 둡니다.

```json
{
  "permissions": {
    "allow": ["Bash(./gradlew test *)"],
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Read(./secrets/**)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh" }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "./gradlew test 1>&2 || exit 2" }
        ]
      }
    ]
  }
}
```

| 설정 | 하는 일 | 비유 |
| --- | --- | --- |
| `PreToolUse` + `matcher: "Edit\|Write"` | 파일 수정·작성 직전에 스크립트 실행, exit 2면 차단 | 냉장고 문을 열기 전에 확인하는 잠금 센서 |
| `PostToolUse` | 도구가 성공한 뒤 실행 (이미 실행됐으므로 막지는 못함) | 조리 후 자동으로 도는 환풍기 |
| `Stop` | 모델이 끝내려 할 때 실행, exit 2면 다시 일하게 함 | 손님상에 내기 전 마지막 검수대 |
| `permissions.deny` | 모든 권한 모드에서 해당 도구 호출 차단 | 열쇠를 아예 치운 창고 |
| `permissions.ask` | 실행 전 사람에게 묻기 | "이건 사장님께 여쭤보고" |
| `1>&2 \|\| exit 2` | 테스트 출력을 stderr로 보내 실패 이유를 모델이 읽게 함 | 검수표에 어디가 문제인지 적어 돌려보냄 |

`$CLAUDE_PROJECT_DIR`은 Claude Code가 훅에 넘겨주는 프로젝트 루트 경로입니다. 위 보호 스크립트는 `.env` 경로를 주면 exit 2와 차단 메시지를, `Order.kt` 경로를 주면 exit 0을, 잘못된 입력을 주면 exit 2를 내는 것을 직접 실행해 확인했습니다. Claude Code에 등록해서 실제 세션으로 돌려 보지는 못했습니다.

> 💡 `Stop` 훅이 연속으로 여덟 번 막으면, 그 사이에 도구 호출이 없을 경우 Claude Code가 다음 차단을 무시하고 턴을 끝냅니다. 무한히 돌지 않도록 하는 안전장치입니다. 또 훅은 `Edit`·`Write` 도구만 막으므로, 셸 명령으로 파일을 바꾸는 경로까지 막으려면 `deny` 규칙과 샌드박스를 함께 씁니다.

## 심화 2: 보조 요리사, 서브에이전트

> 🍳 **비유: 뒷방 준비실**
>
> 양파 스무 개를 까는 일을 헤드 셰프가 직접 하면, 조리대가 껍질로 뒤덮이고 정작 메인 요리에 집중하지 못합니다. 그래서 보조 요리사에게 뒷방에서 손질을 맡기고, 헤드 셰프는 **손질이 끝난 양파 한 그릇**만 받습니다. 보조 요리사가 깐 껍질은 뒷방에 남습니다.

서브에이전트는 **자기만의 컨텍스트**에서 일하고 **요약만** 메인 대화로 돌려줍니다. 파일 수십 개를 뒤지는 조사, 긴 로그 분석, 그리고 내 추론 과정을 보지 않은 **독립적인 검토**에 알맞습니다. Claude Code에는 읽기 전용 탐색용 `Explore`, 계획 수립용 `Plan`, 범용 `general-purpose` 같은 기본 서브에이전트가 들어 있고, 직접 정의할 수도 있습니다.

```markdown
---
name: code-reviewer
description: Kotlin 코드 변경을 검토한다. 코드를 작성하거나 수정한 직후에 사용한다.
tools: Read, Grep, Glob, Bash
model: inherit
---
너는 Kotlin + Spring Boot 프로젝트의 시니어 리뷰어다.

1. git diff 로 최근 변경을 확인한다.
2. 정확성, 예외 처리, 트랜잭션 경계, 테스트 누락을 본다.
3. 스타일 지적은 하지 않는다.
4. 반드시 고칠 것 / 고치면 좋은 것으로 나눠 보고한다.
```

| frontmatter 필드 | 하는 일 | 비유 |
| --- | --- | --- |
| `name`, `description` | 이름과 위임 기준. 모델은 `description`을 보고 이 일꾼을 부를지 정함 | 보조 요리사의 명찰과 담당 업무 |
| `tools` | 쓸 수 있는 도구를 제한 (리뷰어는 `Edit` 없이) | 손질 담당에게는 불을 맡기지 않음 |
| `model` | `haiku`, `sonnet`, `opus`, `inherit` 등 실행 모델 | 일의 난이도에 맞는 사람 배정 |
| `skills` | 시작할 때 미리 불러올 스킬 | 들고 들어갈 레시피 |
| 본문 | 서브에이전트의 시스템 프롬프트 | 뒷방 벽의 작업 지시서 |

> 💡 "검토는 하되 스타일은 건너뛰라"는 줄을 빼지 마세요. 공식 문서는 "문제를 찾으라는 요청을 받은 리뷰어는 언제나 무언가를 찾아낸다"고 경고합니다. 모든 지적을 고치다 보면 불필요한 추상화와 일어날 수 없는 경우의 테스트가 쌓입니다.

## 심화 3: 셰프 팀, 에이전트 팀

> 🍳 **비유: 연회를 함께 맡은 셰프들**
>
> 백 명짜리 연회가 잡히면 헤드 셰프 혼자서는 안 됩니다. 전채, 메인, 디저트를 각자 맡은 파트 셰프들이 **주방 게시판의 주문표**를 하나씩 가져가 처리하고, "소스가 늦어지니 메인 내는 시간을 미뤄 주세요" 같은 쪽지를 **서로 직접** 주고받습니다. 보조 요리사가 헤드 셰프에게만 보고하는 것과 다릅니다.

에이전트 팀은 여러 Claude Code 세션이 한 팀으로 일하는 기능입니다. **리드**(team lead) 세션이 팀원을 만들고 작업을 나누며, 팀원들은 **공유 작업 목록**에서 일을 가져가고 **메일박스**로 서로 메시지를 주고받습니다. 아래 그림에서 왼쪽 서브에이전트는 결과가 위로만 올라가고, 오른쪽 팀원들은 작업 목록을 공유하며 옆으로도 대화하는 차이를 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="서브에이전트와 에이전트 팀의 비교. 왼쪽의 서브에이전트 두 개는 각자 파일을 많이 읽은 뒤 요약만 메인에게 돌려주고, 서로 대화하지 않습니다. 오른쪽의 에이전트 팀은 리드 아래 팀원 세 명이 공유 작업 목록에서 일을 가져가고, 팀원끼리 직접 쪽지를 주고받은 뒤 리드가 결과를 종합합니다.">
<text class="dg-title" x="8" y="20">① 서브에이전트: 결과만 위로</text>
<text class="dg-title" x="332" y="20">② 에이전트 팀: 옆으로도 대화</text>
<line class="dg-sep" x1="320" y1="0" x2="320" y2="330"/>
<rect class="dg-a" x="90" y="40" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="160" y="60">메인 (헤드 셰프)</text>
<rect class="dg-surface" x="20" y="200" width="124" height="40" rx="6"/><text class="dg-center" x="82" y="220">보조 요리사 A</text>
<rect class="dg-surface" x="176" y="200" width="124" height="40" rx="6"/><text class="dg-center" x="238" y="220">보조 요리사 B</text>
<line class="dg-line" x1="130" y1="80" x2="88" y2="194"/><line class="dg-line" x1="190" y1="80" x2="232" y2="194"/>
<g class="dg-on dg-on-25"><text class="dg-label dg-center" x="82" y="258">파일 40개 읽는 중</text><text class="dg-label dg-center" x="238" y="258">로그 분석 중</text></g>
<g class="dg-on dg-on-45"><rect class="dg-b" x="34" y="120" width="96" height="30" rx="6"/><text class="dg-center dg-b-text" x="82" y="135">요약 3줄</text><rect class="dg-b" x="190" y="120" width="96" height="30" rx="6"/><text class="dg-center dg-b-text" x="238" y="135">요약 3줄</text></g>
<g class="dg-on dg-on-65"><text class="dg-center" x="160" y="290">메인은 요약만 받고, 껍질은 뒷방에</text><text class="dg-label dg-center" x="160" y="312">A와 B는 서로 대화하지 않음</text></g>
<rect class="dg-a" x="410" y="40" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="480" y="60">리드</text>
<rect class="dg-surface" x="400" y="110" width="160" height="40" rx="6"/><text class="dg-center" x="480" y="130">📋 공유 작업 목록</text>
<line class="dg-line" x1="480" y1="80" x2="480" y2="110"/>
<rect class="dg-surface" x="334" y="220" width="90" height="40" rx="6"/><text class="dg-center" x="379" y="240">팀원 1</text>
<rect class="dg-surface" x="435" y="220" width="90" height="40" rx="6"/><text class="dg-center" x="480" y="240">팀원 2</text>
<rect class="dg-surface" x="536" y="220" width="90" height="40" rx="6"/><text class="dg-center" x="581" y="240">팀원 3</text>
<g class="dg-on dg-on-25"><line class="dg-line" x1="379" y1="220" x2="440" y2="150"/><line class="dg-line" x1="480" y1="220" x2="480" y2="150"/><line class="dg-line" x1="581" y1="220" x2="520" y2="150"/><text class="dg-label" x="566" y="186">작업 가져감</text></g>
<g class="dg-on dg-on-45"><path class="dg-line-cancel" d="M424 250 L435 250"/><path class="dg-line-cancel" d="M525 250 L536 250"/><path class="dg-line-cancel" d="M379 260 Q480 300 581 260"/><text class="dg-label dg-center" x="480" y="318">✉ 팀원끼리 직접 쪽지</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="410" y="40" width="140" height="40" rx="6"/><text class="dg-center dg-b-text" x="480" y="60">리드: 결과 종합</text></g>
</svg>
<figcaption>그림 3. 서브에이전트는 메인에게만 보고하고, 에이전트 팀은 작업 목록을 공유하며 팀원끼리 직접 대화합니다.</figcaption>
</figure>

에이전트 팀은 **실험 기능이라 기본으로 꺼져 있습니다.** `settings.json`의 `env`에 켜는 값을 넣고, 자연어로 팀을 요청합니다.

```json
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  }
}
```

```text
주문 API가 메시지 하나 처리 후 연결을 끊는다는 제보가 있다.
팀원 3명을 만들어 각자 다른 가설을 조사하고, 서로의 가설을 반박하게 해 줘.
살아남은 결론을 findings.md 에 정리해 줘.
```

공식 문서가 꼽는 팀이 잘 맞는 일은 **여러 관점의 조사와 리뷰**, **영역이 나뉜 새 기능**, **경쟁하는 가설로 디버깅**, **프론트엔드·백엔드·테스트처럼 층이 나뉜 변경**입니다. 특히 디버깅에서는 한 에이전트가 그럴듯한 설명 하나를 찾으면 멈추는 경향이 있는데, 서로 반박하게 하면 살아남은 가설이 진짜 원인일 가능성이 높아진다고 설명합니다.

| 항목 | 서브에이전트 | 에이전트 팀 |
| --- | --- | --- |
| 컨텍스트 | 자기 컨텍스트, 결과는 호출한 쪽으로 | 자기 컨텍스트, 완전히 독립 |
| 소통 | 호출한 쪽에 결과 반환 | 팀원끼리 직접 메시지 |
| 조율 | 메인이 모든 일을 관리 | 공유 작업 목록으로 스스로 조율 |
| 알맞은 일 | 결과만 중요한 집중 작업 | 토론과 협업이 필요한 복잡한 작업 |
| 토큰 비용 | 낮음 (요약만 돌아옴) | 높음 (팀원마다 별도 인스턴스) |
| 비유 | 뒷방 보조 요리사 | 연회를 함께 맡은 셰프 팀 |

> 💡 팀 규모는 **3~5명**으로 시작하고, 팀원 한 명당 **작업 5~6개**가 적당하다고 문서는 권합니다. "집중한 3명이 흩어진 5명보다 나은 경우가 많다"는 설명도 덧붙입니다. 처음이라면 코드를 쓰지 않는 **조사나 리뷰**부터 맡겨 보세요.

## 심화 4: 오래 걸리는 일을 위한 하네스 설계

몇 시간, 며칠에 걸친 작업은 세션 하나로 끝나지 않습니다. Anthropic 엔지니어링 블로그의 "Effective harnesses for long-running agents"(2025년 11월 26일)는 이 문제를 **교대 근무 인수인계**로 풉니다. 새 세션은 이전 세션의 기억이 없기 때문입니다.

> 🍳 **비유: 교대 근무하는 주방**
>
> 저녁 조 요리사는 점심 조가 무엇을 했는지 기억하지 못합니다. 그래서 잘 돌아가는 주방에는 세 가지가 있습니다. 오늘 낼 **메뉴 체크리스트**, 무엇을 어디까지 했는지 적는 **인수인계 노트**, 그리고 출근하자마자 화구와 냉장고를 점검하는 **영업 준비 순서**입니다.

글에서 소개한 구성은 다음과 같습니다.

- **초기화 에이전트**(첫 세션만): 기능 목록, 진행 기록 파일, 개발 서버를 띄우는 `init.sh`, 첫 git 커밋을 만듭니다. 예시 프로젝트에서는 기능 200개 이상을 모두 "실패" 상태로 적어 두었습니다.
- **코딩 에이전트**(이후 매 세션): `init.sh`로 서버를 띄우고 기본 동작을 먼저 확인한 뒤, **기능 하나씩** 구현하고, 직접 테스트해서 통과한 것만 표시하고, 커밋과 진행 기록을 남깁니다.
- 기능 목록은 Markdown이 아니라 **JSON**으로 둡니다. 글에 따르면 모델이 JSON 파일은 Markdown보다 함부로 고치거나 덮어쓰는 일이 적었습니다.

| 실패 유형 | 해결 | 비유 |
| --- | --- | --- |
| 일을 너무 일찍 끝났다고 선언 | 기능 목록 JSON, 세션마다 기능 하나 | 메뉴 체크리스트에 남은 칸이 보임 |
| 버그나 기록 없는 진행을 남김 | git 커밋과 진행 기록, 시작과 끝에 점검 | 인수인계 노트 |
| 기능을 너무 일찍 완료 처리 | 사람처럼 직접 써 보는 테스트 후에만 표시 | 맛보기 전엔 내보내지 않음 |
| 앱 실행 방법을 찾느라 시간 낭비 | `init.sh` | 영업 준비 순서표 |

2026년 3월 24일 글 "Harness design for long-running apps"는 여기서 한 걸음 더 나가 **계획(planner)·생성(generator)·평가(evaluator)** 에이전트를 나눴습니다. 에이전트는 자기 결과물을 후하게 평가하는 경향이 있어서, 생성자를 비판적으로 만들기보다 **별도의 평가자를 깐깐하게 조율하는 편이 훨씬 다루기 쉬웠다**고 합니다. 그리고 모델이 좋아지면서 맥락 초기화, 작업 쪼개기 같은 장치를 하나씩 걷어 냈습니다. 글의 한 문장이 하네스 설계의 원칙을 요약합니다. **"하네스의 모든 구성 요소는 모델이 혼자서는 못 하는 것에 대한 가정을 담고 있다."** 모델이 바뀌면 그 가정도 다시 검증해야 합니다.

> 💡 이런 패턴들의 뿌리는 2024년 12월 19일 글 "Building effective agents"입니다. 이 글은 정해진 코드 경로로 모델을 조율하는 **워크플로**와 모델이 스스로 과정을 정하는 **에이전트**를 구분하고, 프롬프트 체이닝·라우팅·병렬화·오케스트레이터-워커·평가자-최적화자 다섯 가지 패턴을 소개했습니다. 결론은 지금도 같습니다. **"가장 단순한 해법을 찾고, 필요할 때만 복잡도를 높여라."**

## 하지 말아야 할 것

공식 문서에는 "이제 그만해도 되는 것" 목록이 따로 있습니다. 예전 모델에서는 좋은 조언이었지만 지금은 오히려 해가 되는 습관들입니다. 여기에 각 문서의 경고를 더해 정리했습니다.

> 🍳 **비유: 실력 좋은 요리사를 망치는 사장님**
>
> 칼질을 다 아는 요리사에게 칼 잡는 법을 벽에 써 붙이고, 중요하다며 빨간 글씨로 "절대!"를 열 번 적고, 정작 가스 밸브에는 잠금장치를 달지 않는 주방. 손이 모자란다고 보조를 다섯 명 불렀는데 모두 같은 냄비를 젓고 있는 주방. 이런 주방에서는 요리사가 아무리 뛰어나도 실수가 납니다.

| 하지 말 것 | 왜 | 대신 이렇게 |
| --- | --- | --- |
| `CLAUDE.md`에 디렉터리 구조·아키텍처 설명을 길게 적기 | 모델이 코드를 읽어 스스로 알아냄. 매 요청마다 주의를 빼앗아 중요한 줄이 묻힘 | 코드에 없는 것만 200줄 이하로. `/init` 후 줄을 지우기 |
| 안 지켜지는 줄에 `IMPORTANT`, 대문자, "절대"를 덧붙이기 | 현재 모델은 평범한 문장을 잘 따르고, 강조를 쌓으면 그 규칙을 지나치게 적용함 | 파일이 길면 줄이고, 예외 없는 규칙이면 훅이나 `deny`로 |
| 꼭 막아야 할 것을 `CLAUDE.md`나 스킬에만 적기 | 글로 된 지시는 부탁이지 보장이 아님 | `PreToolUse` 훅, `permissions.deny`, 샌드박스, 조직 관리 설정 |
| 취향 수준의 규칙까지 훅으로 만들기 | 훅과 `deny`는 가끔 엉뚱하게 걸리고 유지 비용이 듦. "named export 선호"처럼 예외가 많은 규칙은 모델 판단이 나음 | 훅은 예외가 0인 규칙에만. 수십 개가 됐다면 대부분 취향이라는 신호 |
| 배포처럼 부작용 있는 스킬을 모델이 스스로 부르게 두기 | 요청이 설명과 비슷하면 의도치 않게 실행될 수 있음 | `disable-model-invocation: true`로 사용자만 실행 |
| 스킬 설명을 모호하게, 서로 겹치게 쓰기 | 모델이 설명으로 스킬을 고르므로 엉뚱한 스킬을 불러오거나 놓침 | 핵심 용도를 첫 문장에, 스킬마다 구별되게 |
| `SKILL.md`에 모든 참고 자료를 넣기 | 한 번 불러오면 대화 내내 컨텍스트에 남아 비용이 반복됨 | 500줄 이하로, 긴 자료는 별도 파일로 빼고 링크 |
| "더 좋은 답을 얻으려고" 서브에이전트에게 같은 일을 맡기기 | 같은 일을 넘긴다고 답이 좋아지지 않고 토큰만 더 듦 | 병렬 작업, 시끄러운 출력 격리, 독립 검토에만 위임 |
| 큰 결과를 돌려주는 서브에이전트를 여러 개 돌리기 | 돌아온 결과도 결국 메인 컨텍스트를 차지함 | 요약 형식을 정해 짧게 받기 |
| 순차 작업이나 같은 파일 수정에 에이전트 팀 쓰기 | 조율 비용이 이득보다 크고, 같은 파일을 고치면 서로 덮어씀 | 단일 세션이나 서브에이전트. 팀이라면 팀원마다 파일 영역을 나눔 |
| 팀을 오래 방치하기 | 헛수고가 쌓이고, 리드가 팀원을 기다리지 않고 직접 일하거나 너무 일찍 끝내기도 함 | 중간에 확인하고 방향을 잡아 주기 |
| `think hard`, "끝까지 해, 게으름 피우지 마"를 프롬프트에 넣기 | 생각의 깊이는 effort 설정이 조절함. 재촉하는 문구는 과잉 작업을 부르기 쉬움 | effort 조정, 통과·실패로 답하는 검사(테스트, `Stop` 훅) 제공 |
| 리뷰어 서브에이전트에게 "문제를 찾아라"만 시키기 | 언제나 무언가를 찾아내고, 다 고치면 불필요한 추상화가 쌓임 | 범위를 정하고 "스타일은 건너뛰라"고 명시 |
| 검증 수단 없이 "다 됐어요"를 믿기 | 모델은 겉보기에 끝나면 멈춤. 검사할 게 없으면 사람이 테스트 역할을 하게 됨 | 실행한 명령과 출력을 증거로 요구 |
| 처음부터 모든 구성 요소를 갖추기 | 쓰지 않는 스킬·MCP도 설명과 도구 이름이 컨텍스트를 차지함 | 신호가 보일 때 하나씩 추가, 안 쓰는 MCP 서버는 끄기 |

> 💡 공식 문서의 판별 기준을 기억해 두면 편합니다. `CLAUDE.md`의 한 줄에 강조를 계속 붙이는데도 안 지켜진다면 그 줄은 **훅으로 가야 할 신호**이고, 반대로 취향일 뿐인 것을 훅으로 막고 있다면 **지우고 모델에게 판단을 맡기라**고 합니다.

## 알아둘 점

- **에이전트 팀은 실험 기능입니다.** 세션을 다시 이어 열면 진행 중이던 팀원이 멈춰 있고, 작업 상태 표시가 늦게 반영되기도 합니다. 세션당 팀은 하나이고, 팀원은 다시 팀을 만들 수 없으며, 리드는 바꿀 수 없습니다.
- **같은 이름이 겹칠 때 우선순위가 다릅니다.** `CLAUDE.md`와 훅은 모든 위치의 것이 함께 적용됩니다. 스킬은 개인 스킬이 프로젝트 스킬보다, 서브에이전트는 프로젝트 정의가 개인 정의보다 우선합니다.
- **`.claude/settings.json`은 팀 전체에 적용됩니다.** `deny` 규칙은 커밋하는 즉시 모두에게 적용되고, 훅은 각자 그 폴더를 신뢰하겠다고 승인한 뒤부터 실행됩니다. 남의 저장소를 받았다면 훅과 스킬의 `allowed-tools`부터 읽어 보세요.
- **기능 이름과 동작은 빠르게 바뀝니다.** 이 글은 2026년 12월의 공식 문서를 기준으로 했습니다. 하네스 설계 글의 교훈처럼, 오늘의 우회책이 다음 모델에서는 필요 없어질 수 있습니다.
- **검증 범위:** 훅 스크립트는 샘플 입력으로 직접 실행해 exit 코드를 확인했지만, 이 글의 설정 파일 전체를 실제 Claude Code 세션에 넣어 돌려 보지는 못했습니다. 필드 이름과 수치는 아래 참고 자료의 공식 문서에서 확인했습니다.

## 정리

Claude 에이전트를 구성하는 일은 **실력 좋은 요리사에게 맞는 주방을 차리는 일**입니다.

- **CLAUDE.md(룰):** 코드에 없는 것만, 짧게. 일부 경로에만 해당하면 `.claude/rules/`의 `paths`로.
- **스킬:** 가끔 필요한 절차와 팀의 지식. 설명만 상주하고 본문은 필요할 때. 부작용이 있으면 사용자만 실행.
- **하네스(훅·권한):** 예외가 없어야 하는 규칙만 집행. 나머지는 모델의 판단에 맡김.
- **서브에이전트:** 많이 읽고 짧게 보고하는 일, 독립 검토.
- **에이전트 팀:** 서로 반박하고 협업해야 하는 큰일. 3~5명, 파일 영역을 나눠서.
- **하지 말 것:** 길게 쓰기, 강조로 버티기, 글로만 금지하기, 무턱대고 위임하기, 처음부터 다 갖추기.

> 🎯 **사용하는 이유:** 필요한 지시를 필요한 때에만 모델에게 보여 주고, 반드시 지켜야 하는 규칙은 실행 환경이 집행하게 해서, 에이전트가 더 정확하고 예측 가능하게 일하도록 하기 위해서입니다.
>
> 🎯 **극복한 문제:** 모든 지시를 한 프롬프트에 몰아넣어 중요한 규칙이 묻히고, 강조만으로는 준수를 보장할 수 없으며, 한 대화에 모든 작업이 섞이던 문제를, 불러오는 시점과 집행 주체가 다른 여러 층으로 나눠 해결했습니다.

더 나아가 보고 싶다면, 여러 저장소에 같은 설정을 배포하는 **플러그인과 마켓플레이스**, 수많은 서브에이전트를 스크립트로 돌리는 **동적 워크플로**, 그리고 에이전트의 품질을 숫자로 재는 **에이전트 평가(evals)** 를 이어서 살펴보세요.

### 참고 자료

- [Extend Claude Code](https://code.claude.com/docs/en/features-overview) (구성 요소 비교와 컨텍스트 비용)
- [Best practices for Claude Code](https://code.claude.com/docs/en/best-practices) (하지 말아야 할 것, 결정적·비결정적 지시)
- [How Claude remembers your project](https://code.claude.com/docs/en/memory) (`CLAUDE.md`, `.claude/rules/`)
- [Extend Claude with skills](https://code.claude.com/docs/en/skills)
- [Automate actions with hooks](https://code.claude.com/docs/en/hooks-guide), [Hooks reference](https://code.claude.com/docs/en/hooks)
- [Create custom subagents](https://code.claude.com/docs/en/sub-agents)
- [Orchestrate teams of Claude Code sessions](https://code.claude.com/docs/en/agent-teams)
- [Steering Claude Code: when to use CLAUDE.md, skills, hooks, and subagents](https://claude.com/blog/steering-claude-code-skills-hooks-rules-subagents-and-more)
- [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
