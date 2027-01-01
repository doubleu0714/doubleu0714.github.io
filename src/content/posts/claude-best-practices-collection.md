---
title: "유명한 주방 견학하기: Claude 룰·스킬·훅·에이전트·하네스 모범 사례 모음집"
description: "Claude Code 팀이 실제로 쓰는 설정과 GitHub에서 널리 쓰이는 설정을 룰, 스킬, 훅, 에이전트, 하네스로 나눠 15가지 사례로 모았습니다. 영어 원문은 한글로 옮기고, 사례마다 배울 점과 그대로 가져오면 안 되는 점을 함께 적었습니다."
pubDatetime: 2027-01-01T16:00:00+09:00
tags:
  - 개발
  - Claude
  - AI 에이전트
---

`CLAUDE.md`를 어떻게 쓰는지, 훅이 무엇인지 알아도 막상 빈 파일을 열면 첫 줄부터 막힙니다. 이럴 때 가장 도움이 되는 것은 잘 쓰는 사람의 실제 파일입니다.

이 글은 그런 파일을 모은 사례집입니다. Claude Code(Anthropic의 AI 코딩 도구)를 만드는 팀이 공개한 것과 GitHub에서 별을 많이 받은 것을 골라, 영어 원문을 한글로 옮기고 **배울 점**과 **주의할 점**을 붙였습니다. 처음부터 읽지 않아도 됩니다. 아래 [한눈에 보기](#한눈에-보기-15가지-사례) 표에서 필요한 사례로 바로 가세요.

> 💡 각 설정이 무엇인지는 [Claude 에이전트 구성하기](/posts/claude-agent-setup/), 직접 쓰는 법은 [스킬·하네스 작성법](/posts/claude-skill-harness-authoring/), 이미 쓴 것을 점검하는 법은 [설정 점검하기](/posts/claude-config-audit/)에서 다뤘습니다.

## 왜 남의 설정을 참고할까?

**1. 왜 다른 사람의 설정을 찾아보나요?**
에이전트(파일을 고치고 명령을 실행하며 스스로 일하는 AI)가 어디서 자주 틀리는지는 **많이 써 봐야 알 수 있기** 때문입니다. 널리 쓰이는 설정에는 먼저 겪은 사람들의 실패와 해결책이 담겨 있습니다.

**2. 왜 직접 겪으며 만드는 것만으로는 부족한가요?**
겪어 본 실패만 막을 수 있기 때문입니다. 저장소 기록을 지우는 명령이나 비밀 키 유출처럼 **한 번만 일어나도 되돌리기 어려운 사고**는 겪기 전에 막아야 합니다.

**3. 공개된 사례가 없을 때는 어떻게 했나요?**
각자 프롬프트(모델에게 주는 지시문)를 고쳐 가며 감으로 익혔습니다. 잘 된 문장은 개인의 채팅 기록에 남았고, 팀이나 다른 프로젝트로 전해지지 않았습니다.

**4. 그 방식의 한계는 무엇이었나요?**
같은 시행착오를 사람마다 반복했습니다. 효과가 있었던 이유도 남지 않아서, 다른 사람이 문장만 베끼면 자기 프로젝트에서는 맞지 않는 경우가 많았습니다.

**5. 지금의 공유 방식은 이 한계를 어떻게 극복했나요?**
룰, 스킬, 훅, 에이전트를 모두 **저장소에 넣을 수 있는 파일**로 만들었습니다. 파일이라서 읽고, 비교하고, 고쳐 쓸 수 있습니다. 플러그인으로 묶으면 설치와 업데이트도 됩니다.

> 🎯 **사용하는 이유:** 먼저 겪은 사람들의 해결책을 출발점으로 삼아, 시행착오를 줄이고 큰 사고를 미리 막기 위해서입니다.
>
> 🎯 **극복한 문제:** 개인의 채팅 기록에만 남아 전해지지 않던 사용법을, 누구나 읽고 고쳐 쓸 수 있는 파일로 바꿔 해결했습니다.

## 기본 개념: 주방 견학

> 🍳 **비유: 유명한 식당의 주방 견학하기**
>
> 식당을 막 연 사장님이 이름난 식당 몇 곳의 주방을 견학합니다. 벽의 규칙판, 레시피 카드, 가스 차단기, 보조 요리사가 일하는 방식을 하나씩 살펴봅니다.
>
> 좋은 사장님은 주방을 통째로 베끼지 않습니다. 초밥집의 칼을 국밥집에 들여놓아 봐야 쓸 일이 없으니까요. 대신 **왜 저 자리에 저 물건이 있는지** 묻고, 우리 주방에도 같은 문제가 있을 때만 하나씩 들여옵니다.

견학할 다섯 구역은 이렇습니다.

| 구역 | 주방 비유 | 하는 일 |
| --- | --- | --- |
| 룰 (`CLAUDE.md`, `.claude/rules/`) | 벽의 규칙판, 코너별 안내문 | 모델(Claude)이 읽는 프로젝트 지시 |
| 스킬 | 레시피 카드 | 필요할 때 펼쳐 보는 작업 절차 |
| 훅 | 가스 차단기 | 정해진 시점에 모델의 판단과 상관없이 실행되는 스크립트 |
| 에이전트 (서브에이전트) | 보조 요리사 | 따로 일하고 결과만 돌려주는 일꾼 |
| 하네스 | 주방 전체의 운영 방식 | 위의 것들을 엮어 모델이 끝까지 일하게 하는 실행 환경 |

### 한눈에 보기: 15가지 사례

| 사례 | 구역 | 출처 | 해결하는 문제 |
| --- | --- | --- | --- |
| [1. 틀릴 때마다 한 줄](#사례-1-틀릴-때마다-한-줄-claude-code-팀) | 룰 | Claude Code 팀 | 같은 실수를 반복함 |
| [2. 네 가지 행동 원칙](#사례-2-네-가지-행동-원칙-andrej-karpathy-skills) | 룰 | andrej-karpathy-skills | 시키지 않은 것까지 고침 |
| [3. 언어별로 나눈 룰](#사례-3-언어별로-나눈-룰-ecc) | 룰 | ECC | 규칙 파일이 너무 길어짐 |
| [4. 커밋부터 PR까지 한 번에](#사례-4-커밋부터-pr까지-한-번에-claude-code-팀) | 스킬 | Claude Code 팀 | 매일 같은 지시를 입력함 |
| [5. Anthropic 내부 스킬 목록](#사례-5-anthropic-내부-스킬-목록) | 스킬 | Anthropic | 무엇을 스킬로 만들지 모름 |
| [6. 만들기 전에 캐묻기](#사례-6-만들기-전에-캐묻기-mattpocockskills) | 스킬 | mattpocock/skills | 엉뚱한 것을 만듦 |
| [7. 증거 없이 완료라고 하지 않기](#사례-7-증거-없이-완료라고-하지-않기-superpowers) | 스킬 | superpowers | 확인 없이 "다 됐습니다" |
| [8. 수정하면 자동 정리](#사례-8-수정하면-자동-정리-claude-code-팀) | 훅 | Claude Code 팀 | 코드 모양 때문에 자동 검사(CI) 실패 |
| [9. 테스트가 통과해야 끝내기](#사례-9-테스트가-통과해야-끝내기-claude-공식-블로그) | 훅 | Claude 공식 블로그 | 테스트를 건너뛰고 끝냄 |
| [10. 위험한 git 명령 막기](#사례-10-위험한-git-명령-막기-mattpocockskills) | 훅 | mattpocock/skills | 작업 내용이 날아감 |
| [11. 핑계 잡아내기](#사례-11-핑계-잡아내기-trail-of-bits) | 훅 | Trail of Bits | 일을 남겨 두고 끝냄 |
| [12. 찾는 쪽과 확인하는 쪽 나누기](#사례-12-찾는-쪽과-확인하는-쪽-나누기-anthropic-공식-플러그인) | 에이전트 | Anthropic 공식 플러그인 | 리뷰에 틀린 지적이 많음 |
| [13. 한 가지만 보는 전문가](#사례-13-한-가지만-보는-전문가-anthropic-공식-플러그인) | 에이전트 | Anthropic 공식 플러그인 | 조용히 묻히는 오류 |
| [14. 작업마다 새 에이전트](#사례-14-작업마다-새-에이전트-superpowers) | 에이전트 | superpowers | 긴 작업에서 맥락이 섞임 |
| [15. 감독을 세 층으로 나누기](#사례-15-감독을-세-층으로-나누기-claude-공식-블로그) | 하네스 | Claude 공식 블로그 | 사람이 매번 승인해야 함 |

## 어떤 사례를 골랐나: 출처 비교

"높게 평가받는다"는 기준으로는 GitHub 별 수를 썼습니다. 아래 수치는 2027년 1월 1일에 GitHub에서 조회한 값입니다.

| 출처 | 만든 곳 | 별 수 | 라이선스 | 특징 |
| --- | --- | --- | --- | --- |
| [mattpocock/skills](https://github.com/mattpocock/skills) | 개발자 Matt Pocock | 약 36만 4천 | MIT | 작고 고쳐 쓰기 쉬운 스킬 |
| [superpowers](https://github.com/obra/superpowers) | 개발자 Jesse Vincent | 약 34만 7천 | MIT | 설계부터 리뷰까지 묶은 개발 방법론 |
| [ECC](https://github.com/affaan-m/ECC) | 개발자 Affaan Mustafa | 약 33만 3천 | MIT | 룰·스킬·훅·에이전트를 모두 담은 대형 모음 |
| [andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) | multica-ai | 약 24만 4천 | MIT (README 표기) | `CLAUDE.md` 파일 하나 |
| [anthropics/skills](https://github.com/anthropics/skills) | Anthropic | 약 21만 4천 | 대부분 Apache 2.0 | 공식 스킬 예제 |
| [anthropics/claude-code](https://github.com/anthropics/claude-code) | Anthropic | 약 16만 1천 | 모든 권리 보유 | Claude Code 저장소에서 쓰는 설정 |
| [claude-plugins-official](https://github.com/anthropics/claude-plugins-official) | Anthropic | 약 5만 1천 | Apache 2.0 | 공식 플러그인 모음 |
| [trailofbits/claude-code-config](https://github.com/trailofbits/claude-code-config) | 보안 회사 Trail of Bits | 약 2천 2백 | 표기 없음 | 회사에서 쓰는 보안 중심 설정 |

별 수는 관심의 크기이지 **효과를 잰 값이 아닙니다.** 이 글에서도 사례마다 효과를 따로 재지는 않았습니다. 그래서 들여온 뒤에는 [직접 재 봐야](/posts/claude-config-audit/) 합니다.

> 💡 라이선스가 허용하는 자료만 본문을 번역해 실었습니다. 권리가 제한된 자료와 라이선스 표기가 없는 자료, 블로그 글은 내용을 요약하고 짧게만 인용했습니다. 번역은 이해를 위해 일부를 줄였으니 실제로 쓸 때는 원문을 확인하세요.

## 동작 순서: 사례를 우리 주방에 들이는 법

1. **문제를 먼저 적습니다.** "테스트를 안 돌리고 끝낸다"처럼 우리에게 실제로 일어난 일이어야 합니다.
2. **맞는 사례를 하나만 고릅니다.** 여러 개를 한꺼번에 넣으면 무엇이 효과를 냈는지 알 수 없습니다.
3. **원문을 끝까지 읽습니다.** 훅과 플러그인은 내 컴퓨터에서 내 권한으로 명령을 실행합니다.
4. **우리 말로 고칩니다.** `npm test`를 `./gradlew test`로 바꾸고, 필요 없는 줄을 지웁니다.
5. **일부러 걸려 봅니다.** 막아야 할 명령을 시켜 보고 정말 막히는지 확인합니다.
6. **한동안 써 보고 남길지 정합니다.** 차이가 없으면 지웁니다.

🍳 새 칼을 들이면 먼저 무 하나를 썰어 봅니다. 손님상에 낼 생선은 그다음입니다.

## 실전 준비물

이제부터는 개발자를 위한 실전 설정입니다. **2027년 1월 1일 기준 Claude Code 공식 문서**를 따랐고, 예시 프로젝트는 Kotlin + Gradle Kotlin DSL 기준입니다. 사례 대부분이 프로그램 코드가 아니라 **설정 파일**(Markdown, JSON, 셸 스크립트)입니다.

훅 예제는 JSON을 읽는 도구 `jq`가 필요합니다. 공식 플러그인은 Claude Code 안에서 `/plugin install 이름@claude-plugins-official`로 설치합니다.

## 룰: 규칙판에 무엇을 적을까

### 사례 1. 틀릴 때마다 한 줄 (Claude Code 팀)

Claude Code를 만든 Boris Cherny는 2026년 1월 2일 자기 팀의 사용법을 공개했습니다. 팀은 `CLAUDE.md` 하나를 저장소에 넣어 함께 쓰고, 원칙은 단순합니다.

> "Claude가 뭔가 잘못하는 것을 볼 때마다 `CLAUDE.md`에 추가합니다. 그러면 다음에는 하지 말아야 한다는 것을 압니다."

동료의 PR(코드 변경 요청)을 리뷰할 때도 `@claude`를 불러 배운 점을 `CLAUDE.md`에 넣게 합니다. 당시 이 파일의 크기는 약 2,500토큰(모델이 글을 세는 단위)이라고 InfoQ가 전했습니다. 계속 더하기만 하지는 않습니다. 같은 달 31일에 공유한 팀의 팁에는 `CLAUDE.md`를 **가차 없이 다듬으라**는 말도 있습니다.

Claude Code 공개 저장소의 [`CLAUDE.md`](https://github.com/anthropics/claude-code/blob/main/CLAUDE.md)는 더 좁은 일만 다룹니다. GitHub Actions에서 Claude를 부르는 작업이 지켜야 할 보안 장치 세 가지입니다. 이 파일에서 눈여겨볼 점은 세 가지입니다.

- 규칙마다 **무엇을 막기 위한 것인지**가 붙어 있습니다.
- 규칙을 어기면 **실패하는 CI 검사**(코드를 올리면 자동으로 도는 검사)가 따로 있고, 그 파일 이름을 적어 두었습니다.
- 그 검사가 **못 잡는 경우**까지 적고, 그때는 직접 확인하라고 합니다.

이 구조를 우리 프로젝트에 옮기면 이런 모양이 됩니다.

```markdown
# DB 마이그레이션
- 이미 main에 들어간 마이그레이션 파일은 고치지 않는다.
  운영 DB에 적용된 뒤라서, 고치면 새로 만든 DB와 구조가 달라진다.
- `scripts/check-migrations.sh`가 CI에서 이 규칙을 검사한다.
  파일 이름을 바꾼 경우는 잡지 못하므로 직접 확인한다.
```

- **배울 점:** 규칙에 이유를 붙이면 모델이 적혀 있지 않은 상황에서도 판단할 수 있습니다.
- **주의:** 2026년 12월 Claude 공식 블로그에 나온 새 글은 `IMPORTANT` 같은 강조가 최신 모델에서는 오히려 역효과를 낼 수 있다고 합니다. 모델을 바꿨다면 `/doctor prompt-audit`으로 낡은 줄을 찾아보세요.

### 사례 2. 네 가지 행동 원칙 (andrej-karpathy-skills)

AI 연구자 Andrej Karpathy가 X에 올린 글을 바탕으로 **다른 개발자가 정리한** `CLAUDE.md`입니다. Karpathy 본인이 쓴 파일이 아닙니다. 글의 요지는 모델이 멋대로 가정하고, 코드를 부풀리고, 상관없는 부분까지 고친다는 것입니다. 아래는 본문을 번역한 것입니다.

```markdown
# CLAUDE.md

LLM이 코딩할 때 흔히 하는 실수를 줄이기 위한 행동 지침입니다.
**대가:** 이 지침은 속도보다 신중함을 택합니다. 사소한 일에는 알아서 판단하세요.

## 1. 코딩하기 전에 생각하기
**가정하지 말 것. 헷갈리는 것을 숨기지 말 것. 장단점을 드러낼 것.**
- 가정한 것을 분명히 말한다. 확실하지 않으면 묻는다.
- 해석이 여러 가지면 모두 보여 준다. 말없이 하나를 고르지 않는다.
- 더 간단한 방법이 있으면 말한다. 필요하면 반대 의견을 낸다.
- 불분명하면 멈춘다. 무엇이 헷갈리는지 짚고 묻는다.

## 2. 단순함이 먼저
**문제를 푸는 최소한의 코드. 미리 짐작해서 넣지 않는다.**
- 요청하지 않은 기능은 넣지 않는다.
- 한 번만 쓰는 코드를 추상화하지 않는다.
- 요청하지 않은 "유연성"이나 "설정 옵션"을 넣지 않는다.
- 일어날 수 없는 상황의 오류 처리는 넣지 않는다.
- 200줄을 썼는데 50줄로 될 것 같으면 다시 쓴다.

## 3. 외과 수술처럼 고치기
**꼭 필요한 곳만 건드린다. 내가 어지른 것만 치운다.**
- 옆에 있는 코드, 주석, 서식을 "개선"하지 않는다.
- 고장 나지 않은 것을 리팩터링하지 않는다.
- 내 취향과 달라도 기존 스타일을 따른다.
- 관련 없는 죽은 코드를 보면 알리기만 하고 지우지 않는다.
- 내 변경 때문에 안 쓰게 된 import, 변수, 함수는 지운다.

판단 기준: 바뀐 모든 줄이 사용자의 요청과 바로 연결되어야 한다.

## 4. 목표를 정하고 실행하기
**성공 기준을 정한다. 확인될 때까지 반복한다.**
- "검증 추가" → "잘못된 입력에 대한 테스트를 쓰고 통과시킨다"
- "버그 수정" → "버그를 재현하는 테스트를 쓰고 통과시킨다"
- "X 리팩터링" → "전과 후에 모두 테스트가 통과하는지 확인한다"
```

- **배울 점:** 4번이 가장 쓸모 있습니다. "되게 해 줘"를 **통과와 실패가 갈리는 문장**으로 바꾸면 모델이 혼자서도 끝까지 갈 수 있습니다.
- **주의:** 파일 스스로 밝히듯 속도를 희생합니다. 또 일반적인 원칙이라서, 최신 모델이 이미 잘 지키는 줄이 섞여 있을 수 있습니다. 통째로 넣기보다 **우리 팀에서 실제로 어긴 항목만** 가져오는 편이 낫습니다.

### 사례 3. 언어별로 나눈 룰 (ECC)

ECC는 룰을 `common/`(모든 언어에 공통)과 `kotlin/`, `python/`, `typescript/` 같은 언어별 폴더로 나눕니다. 언어별 파일 맨 위에는 `paths`가 있어서 **그 언어의 파일을 다룰 때만** 읽힙니다. 다음은 Kotlin 룰의 일부를 번역한 것입니다.

```markdown
---
paths:
  - "**/*.kt"
  - "**/*.kts"
---
# Kotlin 코딩 스타일

## 불변성
- `var`보다 `val`을 쓴다. 기본은 `val`이고, 꼭 바뀌어야 할 때만 `var`를 쓴다
- 공개 API에서는 변경할 수 없는 컬렉션(`List`, `Map`, `Set`)을 쓴다

## 널 안전성
- `!!`는 쓰지 않는다. `?.`, `?:`, `requireNotNull()`, `checkNotNull()`을 쓴다

## sealed 타입
- sealed 타입을 쓰는 `when`은 모든 경우를 적는다. `else`를 두지 않는다
```

같은 파일의 오류 처리 항목에는 서로 부딪히는 두 줄이 있습니다. "예외가 나는 코드는 `runCatching {}`으로 감싼다"와 "`CancellationException`은 잡지 말고 항상 다시 던진다"입니다. `runCatching`은 모든 예외를 잡기 때문에 코루틴의 취소 신호인 `CancellationException`까지 삼킵니다.

```kotlin
// 취소 신호까지 삼킨다: 코루틴이 취소돼도 0을 돌려주고 계속 실행된다
suspend fun pointOrZero(): Int = runCatching { loadPoint() }.getOrDefault(0)

// 취소는 다시 던지고 나머지 오류만 처리한다
suspend fun pointOrZeroSafe(): Int = try {
    loadPoint()
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    0
}
```

- **배울 점:** 룰을 언어별로 나누고 `paths`를 붙이면, 문서를 고칠 때 Kotlin 규칙이 읽히지 않습니다.
- **주의:** 별이 33만 개인 저장소의 룰에도 이런 모순이 있습니다. 통째로 설치하지 말고 **한 줄씩 읽고** 가져오세요. 취소가 왜 중요한지는 [코루틴 글](/posts/kotlin-coroutines/)을 참고하세요.

## 스킬: 어떤 레시피 카드를 만들까

### 사례 4. 커밋부터 PR까지 한 번에 (Claude Code 팀)

Boris Cherny는 `/commit-push-pr`을 매일 수십 번 쓴다고 했습니다. Claude Code 저장소의 `.claude/commands/`에 실제로 들어 있고, 같은 내용이 공식 플러그인 `commit-commands`로도 나와 있습니다. 플러그인 쪽을 번역하면 이렇습니다.

```markdown
---
allowed-tools: Bash(git checkout --branch:*), Bash(git add:*), Bash(git status:*), Bash(git push:*), Bash(git commit:*), Bash(gh pr create:*)
description: 커밋하고, 푸시하고, PR을 연다
---

## 상황
- 현재 git 상태: !`git status`
- 현재 변경 내용: !`git diff HEAD`
- 현재 브랜치: !`git branch --show-current`

## 할 일
위 변경 내용을 바탕으로:
1. main에 있다면 새 브랜치를 만든다
2. 알맞은 메시지로 커밋 하나를 만든다
3. 브랜치를 origin에 푸시한다
4. `gh pr create`로 PR을 만든다
5. 위의 일을 한 번의 응답에서 모두 처리한다. 다른 도구를 쓰거나 다른 일을 하지 않는다.
```

| 부분 | 하는 일 | 비유 |
| --- | --- | --- |
| `` !`git status` `` | 모델에게 보내기 전에 명령을 실행해 결과로 바꿔 넣음 | 재료를 미리 꺼내 놓은 조리대 |
| `allowed-tools` | 적힌 도구는 승인을 묻지 않고 씀 | 이 레시피용으로 미리 허락한 도구 |
| "다른 일을 하지 않는다" | 하려던 일만 하고 끝냄 | 주문받은 요리만 내기 |

- **배울 점:** 모델이 `git status`부터 하나씩 실행하며 알아낼 내용을 **미리 넣어 주면** 오가는 횟수가 줄어듭니다.
- **주의:** `allowed-tools`는 **허락 목록이지 제한 목록이 아닙니다.** 공식 문서에 따르면 적지 않은 도구도 평소 권한대로 쓸 수 있습니다. 막으려면 `disallowed-tools`나 권한 `deny`를 쓰세요. 또 `.claude/commands/`는 예전 형식이라, 새로 만든다면 `.claude/skills/commit-push-pr/SKILL.md`를 권합니다.

### 사례 5. Anthropic 내부 스킬 목록

Claude Code 팀의 글 "How we use skills"는 Anthropic 안에서 쓰는 스킬을 아홉 종류로 나누고 예를 듭니다. 무엇을 스킬로 만들지 막막할 때 좋은 목록입니다. 종류마다 하나씩 골라 옮겼습니다.

| 종류 | 스킬 예 | 하는 일 |
| --- | --- | --- |
| 라이브러리·API 안내 | `billing-lib` | 사내 결제 라이브러리의 예외 상황과 실수하기 쉬운 곳 |
| 제품 검증 | `signup-flow-driver` | 가입 → 이메일 인증 → 첫 안내를 브라우저로 직접 거치며 단계마다 상태 확인 |
| 데이터 조회·분석 | `funnel-query` | 가입 → 활성화 → 결제를 보려면 어떤 이벤트를 이어야 하는지 |
| 업무 자동화 | `standup-post` | 이슈, GitHub 활동, 지난 슬랙 글을 모아 달라진 것만 정리 |
| 코드 뼈대 만들기 | `new-migration` | 마이그레이션 파일 틀과 흔한 함정 |
| 코드 품질·리뷰 | `adversarial-review` | 처음 보는 에이전트에게 비판을 맡기고, 사소한 지적만 남을 때까지 수정 반복 |
| CI/CD·배포 | `babysit-pr` | PR을 지켜보며 불안정한 CI 재시도, 충돌 해결, 자동 병합 설정 |
| 장애 대응 절차 | `oncall-runner` | 경보를 가져와 흔한 원인부터 확인하고 결과 정리 |
| 인프라 운영 | `cost-investigation` | 저장소나 전송 비용이 왜 갑자기 늘었는지 조사 |

같은 글에는 **부를 때만 켜지는 훅**을 담은 스킬도 나옵니다.

* **`/careful`:** `rm -rf`, `DROP TABLE`, 강제 푸시, `kubectl delete`를 막습니다. 운영 환경을 만질 때만 켭니다.
* **`/freeze`:** 정한 폴더 밖의 파일은 고치지 못하게 막습니다. 로그만 추가하려는데 엉뚱한 코드까지 고치는 일을 막을 때 씁니다.

- **배울 점:** 눈에 띄는 것은 코딩 상식이 아니라 **회사 안에서만 아는 것**입니다. 새로 온 동료에게 두 번 이상 설명한 것이 첫 스킬 후보입니다.
- **주의:** 이 스킬들은 이름과 설명만 공개됐습니다. 본문은 우리 상황에 맞게 직접 써야 합니다.

### 사례 6. 만들기 전에 캐묻기 (mattpocock/skills)

Matt Pocock은 에이전트가 실패하는 가장 흔한 이유로 **서로 다른 것을 떠올린 채 시작하는 것**을 꼽습니다. 그래서 만들기 전에 사용자를 인터뷰하는 스킬을 둡니다. 부르는 이름은 `/grill-me`이고, 실제 내용은 `grilling` 스킬에 있습니다. 아래는 번역입니다.

```markdown
---
name: grilling
description: 계획, 결정, 아이디어에 대해 사용자를 끈질기게 캐묻는다. 사용자가
  자기 생각을 시험해 보고 싶어 하거나 'grill'이 들어간 말을 할 때 쓴다.
---
서로 같은 이해에 이를 때까지 사용자를 끈질기게 인터뷰한다. 이 과정을 **설계 나무**로
그린다. 결정 하나마다 거기에 딸린 결정들이 가지를 친다.

나무를 **라운드**로 나눠 진행한다. 앞선 결정이 모두 끝나서 **지금 바로** 물을 수 있는
질문을 한 라운드에 모두 묻는다. 질문마다 번호를 붙이고 추천 답을 함께 준다.
그다음 답을 기다린다.

사용자가 "응"이라고만 답해도 추천 답을 받아들이는 것이 되도록 질문을 쓴다.

**사실**을 찾는 것은 네 일이지 사용자의 일이 아니다. 파일이나 도구로 알 수 있는 것은
서브에이전트를 보내 찾는다. **결정**은 사용자의 몫이니 빠짐없이 묻고 기다린다.

모든 가지를 살폈고 말없이 가정한 것이 남지 않았을 때 끝난다. 사용자가 서로 이해가
같다고 확인하기 전에는 실행하지 않는다.
```

- **배울 점:** **사실은 모델이 찾고 결정은 사람이 한다**는 구분입니다. 추천 답을 함께 주니 사람은 다른 의견이 있을 때만 길게 답하면 됩니다.
- **주의:** 오타 수정 같은 작은 일에는 지나칩니다. `/grill-me`는 사용자가 직접 부를 때만 실행되도록 `disable-model-invocation: true`가 켜져 있습니다.

🍳 연회 주문을 받으면 몇 명인지, 못 먹는 재료가 있는지부터 묻습니다. 냉장고에 무엇이 있는지는 손님에게 묻지 않고 직접 열어 봅니다.

### 사례 7. 증거 없이 완료라고 하지 않기 (superpowers)

superpowers는 아이디어 정리, 계획, 테스트 먼저 쓰기, 리뷰까지를 스킬로 이어 붙인 개발 방법론입니다. 그중 `verification-before-completion`은 확인하지 않고 "다 됐습니다"라고 말하는 버릇을 잡습니다. 핵심 부분을 번역했습니다.

```markdown
## 철칙
새로 확인한 증거 없이 완료했다고 말하지 않는다

## 통과 절차
어떤 상태를 주장하거나 만족을 표현하기 전에:
1. 찾기: 이 주장을 증명하는 명령은 무엇인가?
2. 실행: 그 명령을 처음부터 끝까지 새로 돌린다
3. 읽기: 출력 전체를 읽고, 종료 코드와 실패 개수를 확인한다
4. 대조: 출력이 주장을 뒷받침하는가?
   - 아니면: 증거와 함께 실제 상태를 말한다
   - 맞으면: 증거와 함께 주장한다
5. 그다음에만: 주장한다
```

| 하려는 말 | 필요한 증거 | 부족한 것 |
| --- | --- | --- |
| 테스트가 통과한다 | 테스트 출력: 실패 0개 | 아까 돌린 결과, "통과할 것이다" |
| 빌드가 된다 | 빌드 명령: 종료 코드 0(성공) | 린터(코드 규칙 검사 도구) 통과, 로그가 괜찮아 보임 |
| 버그를 고쳤다 | 원래 증상을 다시 시험해 통과 | 코드를 바꿨으니 고쳐졌을 것 |
| 에이전트가 끝냈다 | 실제로 바뀐 코드 확인 | 에이전트의 "성공" 보고 |
| 요구 사항을 채웠다 | 항목별 대조표 | 테스트 통과 |

- **배울 점:** "꼼꼼히 확인해"보다 **주장마다 필요한 증거를 짝지은 표**가 따르기 쉽습니다. 이 표는 사람의 리뷰에도 쓸 수 있습니다.
- **주의:** 스킬도 결국 모델이 읽는 글이라 대체로 지켜질 뿐입니다. 예외가 없어야 하면 사례 9의 훅을 함께 씁니다. superpowers 전체를 설치하면 일하는 순서가 통째로 바뀌니, 먼저 작은 프로젝트에서 써 보세요.

## 훅: 어떤 차단기를 달까

### 사례 8. 수정하면 자동 정리 (Claude Code 팀)

Boris Cherny의 팀은 파일을 고칠 때마다 코드 모양을 정리하는 `PostToolUse` 훅(모델이 도구를 쓴 직후 실행되는 훅)을 씁니다. Claude가 쓴 코드의 모양은 90%쯤 이미 맞지만, 나머지 때문에 CI가 실패하는 일을 막기 위해서입니다. 원래 명령은 `bun run format || true`인데, Kotlin 코드 정리 도구인 `ktlint`에 맞게 옮겼습니다.

```bash
#!/bin/bash
# .claude/hooks/format-kotlin.sh
FILE=$(jq -r '.tool_input.file_path // ""')

case "$FILE" in
  *.kt|*.kts) ktlint -F "$FILE" >&2 || true ;;
esac

exit 0
```

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/format-kotlin.sh" }
        ]
      }
    ]
  }
}
```

`chmod +x .claude/hooks/format-kotlin.sh`로 실행 권한을 줘야 훅이 동작합니다. 사례 9의 스크립트도 마찬가지입니다.

- **배울 점:** 들여쓰기 규칙을 `CLAUDE.md`에 적는 대신 도구에 맡기면 규칙판이 짧아집니다. `|| true`는 정리에 실패해도 하던 일이 멈추지 않게 합니다.
- **주의:** 모델이 `sed` 같은 셸 명령으로 파일을 고치면 `Edit|Write` 훅은 실행되지 않습니다. CI의 코드 모양 검사는 그대로 두세요.

### 사례 9. 테스트가 통과해야 끝내기 (Claude 공식 블로그)

Claude 공식 블로그에 Lydia Hallie가 2026년 12월 16일에 쓴 "Rethinking Claude Code best practices"의 `Stop` 훅입니다. 모델이 일을 끝내려 할 때 테스트를 돌리고, 실패하면 돌려보냅니다. 글의 예제를 Gradle에 맞게 옮겼습니다.

```bash
#!/bin/bash
# .claude/hooks/on-stop.sh
cd "$CLAUDE_PROJECT_DIR" || exit 2

# 테스트가 실패하면 이유를 Claude에게 보여 주고 돌려보낸다
./gradlew test >&2 || { echo "테스트가 실패했습니다" >&2; exit 2; }
```

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/on-stop.sh" }
        ]
      }
    ]
  }
}
```

스크립트가 끝나며 내는 번호(종료 코드)가 전부를 정합니다. **0이면 끝내도 되고, 2면 다시 일해야 하며, 1처럼 다른 번호면 훅이 고장 난 것으로 보고 그냥 끝냅니다.** 실패한 테스트가 1을 돌려주는 경우가 많으니 반드시 2로 바꿔야 합니다.

아래 그림에서 첫 번째 "끝났습니다"가 차단기에 걸려 **실패 이유와 함께 되돌아가는** 흐름을 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="Stop 훅이 테스트 통과를 강제하는 흐름. 요리사인 Claude가 끝났다고 하면 Stop 훅이 테스트를 실행합니다. 첫 번째는 테스트 2개가 실패해 exit 2로 막히고, 실패 이유가 Claude에게 되돌아갑니다. Claude가 고치고 다시 끝났다고 하면 테스트가 모두 통과해 exit 0이 되고 일이 끝납니다.">
<text class="dg-title dg-center" x="96" y="22">요리사 (Claude)</text><text class="dg-title dg-center" x="320" y="22">차단기 (Stop 훅)</text><text class="dg-title dg-center" x="544" y="22">결과</text>
<line class="dg-sep" x1="208" y1="40" x2="208" y2="276"/><line class="dg-sep" x1="432" y1="40" x2="432" y2="276"/>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="16" y="46" width="160" height="44" rx="6"/><text class="dg-center" x="96" y="68">① "끝났습니다"</text><line class="dg-line" x1="176" y1="68" x2="228" y2="68"/><polygon class="dg-arrowhead" points="228,62 238,68 228,74"/></g>
<g class="dg-on dg-on-25"><rect class="dg-surface" x="240" y="46" width="160" height="44" rx="6"/><text class="dg-center" x="320" y="68">② 테스트 실행</text></g>
<g class="dg-on dg-on-35"><line class="dg-line" x1="400" y1="68" x2="452" y2="68"/><polygon class="dg-arrowhead" points="452,62 462,68 452,74"/><rect class="dg-bad" x="464" y="46" width="160" height="44" rx="6"/><text class="dg-center dg-bad-text" x="544" y="68">✗ 2개 실패, exit 2</text></g>
<g class="dg-on dg-on-45"><path class="dg-line-bad" d="M544 90 L544 124 L96 124 L96 144"/><polygon class="dg-arrowhead" points="90,142 96,152 102,142"/><text class="dg-center dg-label" x="320" y="112">③ 실패 이유가 되돌아감</text></g>
<g class="dg-on dg-on-55"><rect class="dg-a" x="16" y="154" width="160" height="40" rx="6"/><text class="dg-center dg-a-text" x="96" y="174">④ 코드를 고침</text></g>
<g class="dg-on dg-on-65"><rect class="dg-surface" x="16" y="220" width="160" height="44" rx="6"/><text class="dg-center" x="96" y="242">⑤ "끝났습니다"</text><line class="dg-line" x1="176" y1="242" x2="228" y2="242"/><polygon class="dg-arrowhead" points="228,236 238,242 228,248"/><rect class="dg-surface" x="240" y="220" width="160" height="44" rx="6"/><text class="dg-center" x="320" y="242">테스트 다시 실행</text></g>
<g class="dg-on dg-on-75"><line class="dg-line" x1="400" y1="242" x2="452" y2="242"/><polygon class="dg-arrowhead" points="452,236 462,242 452,248"/><rect class="dg-b" x="464" y="220" width="160" height="44" rx="6"/><text class="dg-center dg-b-text" x="544" y="242">✓ 통과, exit 0</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="308" text-anchor="middle">끝났는지는 요리사의 말이 아니라 테스트가 정합니다</text></g>
</svg>
<figcaption>그림 1. 테스트가 실패하면 Stop 훅이 exit 2로 막고, 실패 이유가 다음 수정의 입력이 됩니다.</figcaption>
</figure>

공식 플러그인 `ralph-loop`도 같은 원리입니다. 끝내려 할 때마다 **처음에 준 요청을 그대로 다시** 넣어, 약속한 완료 문구가 나올 때까지 반복시킵니다. 설명서는 `--max-iterations`로 횟수를 꼭 제한하라고 합니다.

- **배울 점:** 부탁("테스트 돌려")을 장치로 바꾸면 대화가 길어져도 잊히지 않습니다.
- **주의:** 영원히 막지는 못합니다. 공식 문서에 따르면 `Stop` 훅이 도구 사용 없이 **여덟 번 연달아 막으면** Claude Code가 그냥 끝냅니다. 병합 전 CI 검사는 따로 필요합니다. 전체 테스트가 오래 걸리면 관련 모듈만 돌리세요.

### 사례 10. 위험한 git 명령 막기 (mattpocock/skills)

되돌릴 수 없는 git 명령을 실행 직전에 막는 훅입니다. `git-guardrails-claude-code` 스킬이 설치를 도와줍니다. 스크립트의 메시지를 번역하고 동작을 설명하는 주석을 한 줄 덧붙였습니다.

```bash
#!/bin/bash

INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

DANGEROUS_PATTERNS=(
  "git push"
  "git reset --hard"
  "git clean -fd"
  "git clean -f"
  "git branch -D"
  "git checkout \."
  "git restore \."
  "push --force"
  "reset --hard"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if echo "$COMMAND" | grep -qE "$pattern"; then
    # exit 2로 끝나면 명령이 막히고, stderr의 이유가 Claude에게 전달된다
    echo "차단: '$COMMAND'는 위험한 패턴 '$pattern'에 걸립니다. 사용자가 막아 둔 명령입니다." >&2
    exit 2
  fi
done

exit 0
```

이 스크립트를 `.claude/hooks/block-dangerous-git.sh`로 저장하고 실행 권한을 준 뒤, 셸 명령(`Bash`)을 실행하기 직전에 돌도록 등록합니다.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-dangerous-git.sh" }
        ]
      }
    ]
  }
}
```

같은 일을 권한 설정으로도 할 수 있습니다. Lydia Hallie의 글은 "**한 번 틀렸을 때 되돌릴 수 있는가**"를 기준으로 삼아, 되돌릴 수 없는 것만 `deny`에 넣으라고 합니다. 글의 예시에서 일부를 옮겼습니다.

```json
{
  "permissions": {
    "deny": [
      "Read(/.env)",
      "Bash(git * --hard*)",
      "Bash(git checkout -- *)",
      "Bash(git stash drop *)",
      "Bash(git clean *)"
    ]
  }
}
```

- **배울 점:** 금지 목록은 짧을수록 좋습니다. 잘못 쓴 코드는 되돌릴 수 있지만, 커밋하지 않은 작업을 지운 것과 새어 나간 키는 되돌릴 수 없습니다.
- **주의:** 둘 다 **명령의 글자만** 봅니다. 위 스크립트의 패턴은 `git -C . push`처럼 중간에 옵션이 끼면 맞지 않고, 반대로 커밋 메시지에 `git push`라는 글자만 들어 있어도 막습니다. 실수를 줄이는 난간이지 공격을 막는 벽이 아닙니다. 또 위 스크립트는 평범한 `git push`도 막으니, 사례 4와 함께 쓰려면 `"git push"` 줄을 빼야 합니다.

### 사례 11. 핑계 잡아내기 (Trail of Bits)

보안 회사 Trail of Bits는 에이전트가 일을 남겨 두고 이런 핑계를 댄다고 적었습니다. "원래 있던 문제입니다", "이번 범위를 벗어납니다", "후속 작업으로 남기겠습니다." 테스트로는 이런 말을 잡을 수 없습니다.

그래서 이 회사는 `Stop` 시점에 셸 명령 대신 **다른 모델에게 물어보는 훅**(`type: "prompt"`)을 씁니다. 같은 생각을 공식 문서의 형식으로 새로 쓰면 이렇습니다.

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "prompt",
            "prompt": "다음은 에이전트가 일을 끝내려 할 때의 정보다: $ARGUMENTS\n요청받은 일을 남겨 두고 '원래 있던 문제', '범위 밖', '나중에' 같은 이유를 댔는지 판단하라. 그렇다면 {\"ok\": false, \"reason\": \"남은 일\"}, 아니면 {\"ok\": true}만 JSON으로 답하라."
          }
        ]
      }
    ]
  }
}
```

- **배울 점:** 통과와 실패를 기계가 가를 수 있으면 셸 명령으로, **말의 뜻을 읽어야 하면** 프롬프트 훅으로 나눕니다.
- **주의:** 정말로 범위 밖인 일까지 붙잡을 수 있습니다. 끝낼 때마다 모델을 한 번 더 부르니 비용도 듭니다.

> 💡 훅을 직접 쓰기 어렵다면 공식 플러그인 `hookify`가 있습니다. `/hookify rm -rf 명령을 쓰면 경고해 줘`처럼 말로 적으면 규칙 파일을 만들어 줍니다.

## 에이전트: 보조 요리사를 어떻게 부릴까

### 사례 12. 찾는 쪽과 확인하는 쪽 나누기 (Anthropic 공식 플러그인)

AI 리뷰의 가장 큰 문제는 **틀린 지적**입니다. 몇 번 헛걸음하면 사람은 리뷰를 읽지 않게 됩니다. 공식 플러그인 `code-review`는 문제를 찾는 에이전트와 그 지적이 맞는지 확인하는 에이전트를 나눠 이 문제를 풉니다.

1. 가벼운 모델이 리뷰가 필요한 PR인지 봅니다. 닫혔거나 초안이면 멈춥니다.
2. 관련된 `CLAUDE.md`를 모으고 변경 내용을 요약합니다.
3. 에이전트 넷이 **동시에 따로** 봅니다. 둘은 `CLAUDE.md` 위반을, 둘은 버그를 찾습니다.
4. 나온 지적마다 **새 에이전트**가 붙어 정말 문제인지 확인합니다.
5. 확인되지 않은 지적은 버립니다.

아래 그림에서 후보 다섯 개 가운데 **확인을 통과한 두 개만** 남는 과정을 보면 됩니다. 개수는 설명을 위한 예시입니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="코드 리뷰 플러그인의 흐름. 규칙 담당 에이전트 둘과 버그 담당 에이전트 둘이 동시에 PR을 봅니다. 지적 후보 다섯 개가 나옵니다. 확인 담당 에이전트가 후보마다 하나씩 붙어 검사하고, 세 개는 틀린 지적이라 버려지고 두 개만 리뷰로 남습니다.">
<text class="dg-title dg-center" x="88" y="22">① 찾기</text><text class="dg-title dg-center" x="272" y="22">② 후보</text><text class="dg-title dg-center" x="440" y="22">③ 확인</text><text class="dg-title dg-center" x="580" y="22">④ 리뷰</text>
<g class="dg-on dg-on-15"><rect class="dg-a" x="12" y="52" width="152" height="38" rx="6"/><text class="dg-center dg-a-text" x="88" y="71">규칙 담당 1</text><rect class="dg-a" x="12" y="104" width="152" height="38" rx="6"/><text class="dg-center dg-a-text" x="88" y="123">규칙 담당 2</text><rect class="dg-surface" x="12" y="156" width="152" height="38" rx="6"/><text class="dg-center" x="88" y="175">버그 담당 1</text><rect class="dg-surface" x="12" y="208" width="152" height="38" rx="6"/><text class="dg-center" x="88" y="227">버그 담당 2</text></g>
<g class="dg-on dg-on-35"><line class="dg-line" x1="170" y1="149" x2="192" y2="149"/><polygon class="dg-arrowhead" points="192,143 202,149 192,155"/><rect class="dg-surface" x="208" y="42" width="128" height="34" rx="6"/><text class="dg-center" x="272" y="59">지적 A</text><rect class="dg-surface" x="208" y="86" width="128" height="34" rx="6"/><text class="dg-center" x="272" y="103">지적 B</text><rect class="dg-surface" x="208" y="130" width="128" height="34" rx="6"/><text class="dg-center" x="272" y="147">지적 C</text><rect class="dg-surface" x="208" y="174" width="128" height="34" rx="6"/><text class="dg-center" x="272" y="191">지적 D</text><rect class="dg-surface" x="208" y="218" width="128" height="34" rx="6"/><text class="dg-center" x="272" y="235">지적 E</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="342" y1="149" x2="362" y2="149"/><polygon class="dg-arrowhead" points="362,143 372,149 362,155"/><rect class="dg-b" x="380" y="42" width="120" height="34" rx="6"/><text class="dg-center dg-b-text" x="440" y="59">✓ 맞음</text><rect class="dg-cancel" x="380" y="86" width="120" height="34" rx="6"/><text class="dg-center dg-cancel-text" x="440" y="103">✗ 원래 있던 것</text><rect class="dg-cancel" x="380" y="130" width="120" height="34" rx="6"/><text class="dg-center dg-cancel-text" x="440" y="147">✗ 취향 문제</text><rect class="dg-b" x="380" y="174" width="120" height="34" rx="6"/><text class="dg-center dg-b-text" x="440" y="191">✓ 맞음</text><rect class="dg-cancel" x="380" y="218" width="120" height="34" rx="6"/><text class="dg-center dg-cancel-text" x="440" y="235">✗ 틀린 지적</text></g>
<g class="dg-on dg-on-75"><line class="dg-line" x1="500" y1="59" x2="520" y2="59"/><polygon class="dg-arrowhead" points="520,53 530,59 520,65"/><rect class="dg-b" x="532" y="42" width="96" height="34" rx="6"/><text class="dg-center dg-b-text" x="580" y="59">지적 A</text><line class="dg-line" x1="500" y1="191" x2="520" y2="191"/><polygon class="dg-arrowhead" points="520,185 530,191 520,197"/><rect class="dg-b" x="532" y="174" width="96" height="34" rx="6"/><text class="dg-center dg-b-text" x="580" y="191">지적 D</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="300" text-anchor="middle">많이 찾고, 확인된 것만 남깁니다</text></g>
</svg>
<figcaption>그림 2. 넷이 따로 찾은 지적을 새 에이전트가 하나씩 확인하고, 통과한 것만 리뷰로 남깁니다.</figcaption>
</figure>

프롬프트에는 **지적하지 말아야 할 것**도 적혀 있습니다. 번역하면 다음과 같습니다.

* 이 PR 이전부터 있던 문제
* 버그처럼 보이지만 실제로는 맞는 코드
* 숙련된 엔지니어라면 지적하지 않을 사소한 것
* 린터가 잡아 줄 문제
* `CLAUDE.md`에 적혀 있지 않은 일반적인 품질 지적(테스트 부족 등)
* 코드에서 일부러 예외로 처리해 둔 규칙

- **배울 점:** 프롬프트에 있는 "확실하지 않으면 지적하지 말라"는 한 줄과 **제외 목록**은 우리 리뷰 프롬프트에 바로 옮길 수 있습니다.
- **주의:** PR 하나에 에이전트가 여럿 돌아 비용이 듭니다. 작은 변경에는 리뷰어 하나로 충분합니다.

### 사례 13. 한 가지만 보는 전문가 (Anthropic 공식 플러그인)

공식 플러그인 `pr-review-toolkit`에는 주석, 타입 설계, 테스트처럼 **한 가지만 보는** 에이전트가 여섯 개 있습니다. 그중 `silent-failure-hunter`는 오류가 조용히 묻히는 곳만 찾습니다. 다섯 가지 원칙을 번역했습니다.

```markdown
---
name: silent-failure-hunter
description: 오류 처리, catch 블록, 대체 로직이 들어간 코드를 리뷰할 때 쓴다
model: inherit
---
1. **조용한 실패는 용납하지 않는다.** 기록도, 사용자 안내도 없이 생긴 오류는 심각한 결함이다
2. **사용자는 쓸모 있는 안내를 받아야 한다.** 무엇이 잘못됐고 무엇을 할 수 있는지 알린다
3. **대체 동작은 드러나고 이유가 있어야 한다.** 말없이 다른 동작으로 바꾸는 것은 문제를 숨기는 일이다
4. **catch는 구체적이어야 한다.** 넓게 잡으면 관계없는 오류까지 숨긴다
5. **가짜 구현은 테스트에만 둔다.** 운영 코드가 가짜로 대체된다면 구조에 문제가 있는 것이다
```

Kotlin이라면 이런 코드가 걸립니다.

```kotlin
// 결제 서버가 죽어도 "결제 내역 없음"으로 보인다
fun findPayments(userId: Long): List<Payment> =
    try { paymentClient.fetch(userId) } catch (e: Exception) { emptyList() }
```

Boris Cherny도 비슷하게 `code-simplifier`(끝난 코드를 간결하게 정리)와 `verify-app`(앱을 처음부터 끝까지 시험)을 쓴다고 했습니다. `code-simplifier`는 공식 플러그인으로 공개됐습니다. 첫 번째 원칙은 "**코드가 하는 일은 바꾸지 말고 방법만 바꾼다**"입니다.

- **배울 점:** "리뷰해 줘"보다 **한 가지 질문만 맡기는 편**이 낫습니다. 역할이 좁으면 결과가 맞는지 확인하기도 쉽습니다.
- **주의:** 원문에는 특정 프로젝트의 파일 이름(`constants/errorIds.ts`)이나 JavaScript 규칙이 섞여 있습니다. 우리 프로젝트의 로그 방식으로 바꿔야 합니다.

🍳 전체를 맛보는 사람보다 소금 간만 보는 사람이 짠 요리를 더 잘 잡아냅니다.

### 사례 14. 작업마다 새 에이전트 (superpowers)

superpowers의 `subagent-driven-development`는 계획을 작은 작업으로 쪼개고, **작업마다 새 서브에이전트**를 부릅니다. 흐름은 이렇습니다.

1. 구현 담당이 작업 하나를 구현하고, 테스트하고, 커밋합니다.
2. 리뷰 담당이 **요구 사항대로인지**와 **코드 품질**을 봅니다.
3. 문제가 있으면 고치고 다시 리뷰합니다.
4. 모든 작업이 끝나면 전체 변경을 한 번 더 크게 리뷰합니다.

구현 담당에게는 지금까지의 대화를 물려주지 않습니다. 필요한 내용만 골라 새로 적어 줍니다. 진행 중에는 사람에게 "계속할까요?"라고 묻지 않고, **스스로 정한 것과 그 이유를 기록**합니다. 멈추고 물어야 하는 경우는 네 가지뿐입니다.

* 되돌릴 수 없거나 무언가를 망가뜨리는 작업
* 보안에 민감한 작업
* 병합이나 배포처럼 작업 공간 밖에 영향을 주는 일
* 계획이 너무 잘못돼서 어느 쪽이든 추측이 되는 경우

- **배울 점:** 멈춰야 할 때를 **목록으로 정해 두면** 나머지는 묻지 않고 진행할 수 있습니다. 이 네 줄은 `CLAUDE.md`에도 쓸 만합니다.
- **주의:** 작업과 리뷰마다 새 에이전트가 처음부터 읽으니 비용이 늘어납니다. 서로 얽힌 작업은 나누지 말고 한 에이전트가 이어서 하는 편이 낫습니다.

## 하네스: 주방을 어떻게 굴릴까

### 사례 15. 감독을 세 층으로 나누기 (Claude 공식 블로그)

마지막은 앞의 사례들을 한데 엮는 방법입니다. 예전에는 사람이 명령을 하나씩 승인했습니다. 이제 한 번에 몇 시간씩 일하는 에이전트를 그렇게 지켜볼 수는 없습니다. Lydia Hallie의 글은 사람이 하던 감독을 **모델, 하네스, 환경**에 나눠 맡기자고 합니다. 여기서 하네스는 Claude Code 자체를, 환경은 Claude Code가 돌아가는 곳(내 노트북, 격리된 실행 공간인 샌드박스, 클라우드 컴퓨터)을 가리킵니다.

글의 권장 사항을 정리하면 이렇습니다.

| 하던 일 | 예전 방식 | 지금 권하는 방식 | 이 글의 사례 |
| --- | --- | --- | --- |
| 방향 잡기 | 강조를 붙인 긴 `CLAUDE.md` | 코드에서 알 수 없는 것만 이유와 함께 | 1, 2, 3 |
| 승인하기 | 명령마다 사람이 확인 | auto 모드 (별도의 모델이 명령을 검사) | 없음 |
| 안 된다고 하기 | "절대 하지 마"라고 적기 | 되돌릴 수 없는 것은 `deny`, 나머지는 샌드박스 같은 환경에서 제한 | 10 |
| 확인하기 | 만든 모델이 스스로 채점 | 인수 테스트(완성 기준을 확인하는 테스트)를 먼저 쓰고, `Stop` 훅과 CI로 검사하고, 다른 세션이 리뷰 | 7, 9, 12 |
| 일 나누기 | 세션을 사람이 하나씩 시작 | 조율하는 세션 하나가 나눠 맡김 | 14 |

승인 방식을 바꾼 근거로 글은 2026년 8월 실험을 듭니다. 1,053명의 승인 화면에 위험한 명령을 섞어 두었더니, 알아챈 사람은 약 14%였습니다. 같은 명령을 auto 모드는 89% 막았습니다. 매번 묻는 방식이 생각만큼 안전하지 않았다는 뜻입니다. 다만 89%도 **보장은 아니어서**, 운영 환경을 바꾸는 일은 여전히 사람이 직접 보라고 합니다.

저장소에는 이렇게 놓입니다.

```text
my-shop/
├── CLAUDE.md                     # 코드에서 알 수 없는 것만 (사례 1)
├── REVIEW.md                     # 리뷰할 때 볼 것과 보지 않을 것 (사례 12)
├── .claude/
│   ├── settings.json             # deny 규칙과 훅 등록 (사례 8~11)
│   ├── rules/kotlin.md           # Kotlin 파일에만 (사례 3)
│   ├── skills/verify/SKILL.md    # 앱을 사용자처럼 실행해 확인
│   ├── agents/                   # 한 가지만 보는 리뷰어 (사례 13)
│   └── hooks/on-stop.sh          # 테스트 통과 강제 (사례 9)
├── .github/CODEOWNERS            # 검사 파일을 바꾸면 사람이 승인
└── src/test/kotlin/acceptance/   # 완성 기준이 되는 테스트
```

여기서 놓치기 쉬운 것은 `CODEOWNERS`입니다. 테스트와 훅이 합격을 정하는데 에이전트가 **그 테스트와 훅을 고칠 수 있다면** 검사가 소용없습니다. 글은 이런 파일을 바꿀 때 사람의 승인을 받게 하고, 수정 자체를 `deny`로 막으라고 합니다.

- **배울 점:** 검사마다 빈틈이 다릅니다. 훅이 놓친 것을 CI가, CI가 놓친 것을 리뷰가 잡게 겹쳐 둡니다.
- **주의:** 같은 글에 따르면 Claude Code의 프로젝트 기능으로 띄운 클라우드 작업은 저장소의 `.claude/settings.json`을 읽지 않습니다. 이 경우 훅과 `deny`가 빠지므로 CI와 리뷰가 대신 잡아야 합니다.

만드는 에이전트와 평가하는 에이전트를 나누는 하네스는 [스킬·하네스 작성법](/posts/claude-skill-harness-authoring/)에서 비용까지 비교해 다뤘습니다.

## 무엇부터 들일까

15가지를 모두 넣을 필요는 없습니다. 지금 겪는 문제에 맞춰 하나만 고르세요.

| 지금 겪는 문제 | 먼저 볼 사례 | 비유 |
| --- | --- | --- |
| 아직 아무 설정도 없다 | 1 (틀릴 때마다 한 줄) | 빈 규칙판 걸기 |
| 시키지 않은 것까지 고친다 | 2의 3번 원칙 | 주문받은 요리만 내기 |
| 만들고 보니 원한 것이 아니다 | 6 (캐묻기) | 주문 다시 확인하기 |
| 확인 없이 끝났다고 한다 | 7, 그래도 안 되면 9 | 맛본 뒤에 내기, 안 되면 차단기 |
| 작업 내용을 날린 적이 있다 | 10 (git 명령 막기) | 가스 차단기 |
| AI 리뷰가 시끄럽다 | 12의 제외 목록 | 맛보기 담당 교육 |

## 알아둘 점

- **플러그인과 훅은 내 권한으로 실행됩니다.** 별이 많아도 설치 전에 `hooks/`와 스크립트를 읽으세요. 업데이트로 내용이 바뀔 수도 있습니다.
- **많이 넣을수록 좋은 것이 아닙니다.** 스킬은 쓰지 않아도 이름과 설명이 컨텍스트(모델이 한 번에 보는 글)를 차지합니다. 필요한 것만 골라 넣으세요.
- **사례도 낡습니다.** 2026년 1월에 공개된 팁과 12월의 글은 강조 문구나 승인 방식에 대한 조언이 다릅니다. 둘이 다르면 최근 것을 따르세요.
- **출처의 한계:** Boris Cherny의 X 글은 직접 열 수 없어서, 글을 모아 둔 [정리 페이지](https://howborisusesclaudecode.com/)와 InfoQ 기사로 확인했습니다. Anthropic이 회사 안에서 쓰는 전체 설정은 공개되지 않았습니다.
- **검증 범위:** 사례 8과 9의 스크립트는 `ktlint`와 `gradlew`를 흉내 낸 가짜 명령으로 종료 코드와 대상 파일이 맞는지만 확인했습니다. 사례 3의 두 Kotlin 함수는 코루틴을 취소해 보며 차이를 확인했습니다. 사례 10의 빈틈은 스크립트의 패턴을 읽고 판단한 것입니다. 플러그인 설치, 실제 Claude Code 세션에서의 훅 동작, 사례 11의 프롬프트 훅은 돌려 보지 못했습니다.

## 정리

좋은 사례를 쓰는 법은 **통째로 베끼지 않고, 왜 거기 있는지 이해한 뒤 우리 문제에 맞는 것 하나를 고쳐 들이는 일**입니다.

- **룰:** 틀린 것만 이유와 함께 적고, 파일 종류별로 나눈다.
- **스킬:** 우리만 아는 것과 완료의 증거를 적는다.
- **훅:** 예외가 없어야 하는 것만 맡기고, 난간이지 벽이 아님을 기억한다.
- **에이전트:** 역할을 좁히고, 찾는 쪽과 확인하는 쪽을 나눈다.
- **하네스:** 훅, CI, 리뷰를 겹쳐 서로의 빈틈을 메운다.

> 🎯 **사용하는 이유:** 먼저 겪은 사람들의 해결책을 출발점으로 삼아, 시행착오를 줄이고 큰 사고를 미리 막기 위해서입니다.
>
> 🎯 **극복한 문제:** 개인의 채팅 기록에만 남아 전해지지 않던 사용법을, 누구나 읽고 고쳐 쓸 수 있는 파일로 바꿔 해결했습니다.

오늘 하나만 한다면, 최근에 Claude가 틀린 일 하나를 떠올려 `CLAUDE.md`에 이유와 함께 한 줄로 적어 보세요. 더 나아가면 잘 맞는 사례를 플러그인으로 묶어 팀의 여러 저장소에 나눌 수 있습니다.

### 참고 자료

**Claude Code 팀과 Anthropic**

- [Rethinking Claude Code best practices](https://claude.dev/blog/rethinking-claude-code-best-practices/) (Lydia Hallie, 2026년 12월 16일)
- [Lessons from building Claude Code: How we use skills](https://claude.dev/blog/lessons-from-building-claude-code-how-we-use-skills/)
- Boris Cherny의 [팀 CLAUDE.md](https://x.com/bcherny/status/2007179840848597422), [서브에이전트](https://x.com/bcherny/status/2007179850139000872), [PostToolUse 훅](https://x.com/bcherny/status/2007179852047335529) 글 (2026년 1월 2일)
- [Claude Code 만든 사람의 작업 방식](https://www.infoq.com/news/2026/01/claude-code-creator-workflow) (InfoQ)
- 공식 문서: [Hooks guide](https://code.claude.com/docs/en/hooks-guide), [Hooks reference](https://code.claude.com/docs/en/hooks), [Skills](https://code.claude.com/docs/en/skills), [Subagents](https://code.claude.com/docs/en/sub-agents)

**번역해 실은 자료와 라이선스**

| 자료 | 저작권 | 라이선스 | 바꾼 점 |
| --- | --- | --- | --- |
| [commit-commands](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/commit-commands), [code-review](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review), [pr-review-toolkit](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pr-review-toolkit) | Anthropic | [Apache 2.0](https://github.com/anthropics/claude-plugins-official/blob/main/LICENSE) | 번역, 일부 발췌 |
| [superpowers](https://github.com/obra/superpowers) | Copyright (c) 2025 Jesse Vincent | [MIT](https://github.com/obra/superpowers/blob/main/LICENSE) | 번역, 일부 발췌 |
| [mattpocock/skills](https://github.com/mattpocock/skills) | Copyright (c) 2026 Matt Pocock | [MIT](https://github.com/mattpocock/skills/blob/main/LICENSE) | 번역, 일부 발췌, 주석 추가 |
| [ECC](https://github.com/affaan-m/ECC) | Copyright (c) 2026 Affaan Mustafa | [MIT](https://github.com/affaan-m/ECC/blob/main/LICENSE) | 번역, 일부 발췌 |
| [andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) | multica-ai | MIT (README 표기) | 번역, 일부 줄임 |

요약만 한 자료: [anthropics/claude-code](https://github.com/anthropics/claude-code), [trailofbits/claude-code-config](https://github.com/trailofbits/claude-code-config)
