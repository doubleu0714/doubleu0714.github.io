---
title: "레시피는 짧게, 주방은 가볍게: Claude Code 개발자들의 스킬·하네스 작성법"
description: "Claude Code를 만드는 사람들이 직접 공개한 스킬과 하네스 작성법을 정리합니다. 설명(description) 쓰는 법, Gotchas, 온디맨드 훅, 평가 먼저 만들기, 생성자와 평가자 분리, 그리고 모델이 좋아질 때 장치를 걷어 내는 법까지 식당 주방 비유와 실행해 본 코드로 설명합니다."
pubDatetime: 2026-12-31T17:30:00+09:00
tags:
  - 개발
  - Claude
  - AI 에이전트
---

스킬을 하나 만들었습니다. 배포 절차를 빠짐없이 적은 300줄짜리 `SKILL.md`입니다. 그런데 정작 필요할 때 Claude가 그 스킬을 부르지 않습니다. 직접 불러 주면 이번에는 상황이 조금만 달라져도 적힌 순서를 고집하다가 막힙니다. 에이전트를 오래 돌리는 스크립트도 비슷합니다. 재시도, 검토, 요약 단계를 겹겹이 붙였는데, 결과는 여전히 "다 됐습니다"라는 말뿐이고 열어 보면 핵심 기능이 동작하지 않습니다.

Claude Code를 만드는 사람들도 같은 일을 겪었고, 그 과정에서 배운 것을 2025년 말부터 여러 편의 글로 공개했습니다. 이 글은 Claude Code 팀의 Thariq Shihipar가 쓴 "Lessons from building Claude Code" 연재, Anthropic Labs 팀과 Claude Platform 팀이 쓴 하네스 설계 글, 그리고 공식 문서를 바탕으로 **스킬을 어떻게 쓰고, 하네스를 어떻게 설계하는지**를 정리합니다.

> 💡 `CLAUDE.md`, 스킬, 훅, 서브에이전트가 각각 무엇이고 언제 고르는지는 앞선 글 [주방 하나를 차리는 일, Claude 에이전트 구성하기](/posts/claude-agent-setup/)에서 다뤘습니다. 이 글은 그다음 단계로, **고른 뒤에 어떻게 잘 쓰는지**에 집중합니다.

## 왜 스킬과 하네스를 다듬어 쓸까?

**1. 왜 스킬과 하네스를 따로 작성해야 하나요?**
모델은 일반적인 개발 지식은 충분하지만 **우리 팀에만 있는 사정**은 모르고, 자기가 한 일이 정말 끝났는지 **스스로 확인할 장치**도 없기 때문입니다. 앞의 것을 채우는 것이 스킬(Claude가 필요할 때 찾아 읽는 지침 폴더)이고, 뒤의 것을 채우는 것이 하네스(모델을 둘러싼 실행 환경)입니다.

**2. 왜 프롬프트를 잘 쓰는 것만으로는 부족한가요?**
프롬프트는 그 대화에서만 쓰이고 사라집니다. 같은 실수를 다음 세션에서 또 설명해야 하고, 여러 시간 걸리는 작업에서는 대화가 길어지며 앞의 지시가 흐려집니다. 결과를 검사하는 일도 매번 사람이 맡게 됩니다.

**3. 그래서 그 전에는 어떻게 했나요?**
아는 것을 **모두 적어** 주었습니다. 절차를 한 단계씩 못 박은 긴 지시문을 만들고, 모델이 못 미더운 부분마다 요약 단계, 재시도, 작업 쪼개기 같은 장치를 덧붙였습니다.

**4. 그 방식의 한계는 무엇이었나요?**
세 가지였습니다. 첫째, 이미 아는 내용까지 적은 지시문은 **컨텍스트(모델이 한 번에 보는 글 전체)만 차지하고 판단의 폭을 좁혔습니다.** 둘째, 만든 에이전트가 스스로 채점하니 **문제를 보고도 통과**시켰습니다. 셋째, 모델이 좋아진 뒤에도 옛 모델의 약점을 메우던 장치가 남아 **성능과 비용 양쪽에서 오히려 짐이 됐습니다.**

**5. 지금의 작성법은 이 한계를 어떻게 극복했나요?**
스킬은 **모델이 틀리는 지점만** 적고 나머지는 필요할 때 읽게 나눴습니다. 하네스는 **만드는 쪽과 평가하는 쪽을 분리**하고, 통과와 실패를 기계가 판정하는 검사를 넣었습니다. 그리고 모델이 바뀔 때마다 장치를 하나씩 빼 보며 **아직 필요한 것만 남기는 것**을 작성법의 일부로 삼았습니다.

> 🎯 **사용하는 이유:** 팀만 아는 지식과 완료 판정 기준을 재사용할 수 있는 형태로 만들어, 사람이 매번 설명하고 검사하지 않아도 에이전트가 끝까지 제대로 일하게 하기 위해서입니다.
>
> 🎯 **극복한 문제:** 모든 것을 적고 모든 단계를 통제하던 방식이 컨텍스트를 낭비하고, 자기 채점으로 불량을 통과시키고, 모델의 발전을 따라가지 못하던 문제를 해결했습니다.

## 기본 개념: 레시피 카드와 주방 운영

> 🍳 **비유: 실력 좋은 요리사가 새로 온 주방**
>
> 요리사(**모델**)는 칼질도 불 조절도 이미 잘합니다. 이 요리사에게 필요한 것은 "양파를 써는 법"이 아니라 "우리 집 왼쪽 화구는 불이 세서 2분 일찍 내려야 한다"는 메모입니다. 이런 메모를 적어 모아 둔 것이 **레시피 카드 묶음**(스킬)입니다.
>
> 그리고 요리사가 아무리 훌륭해도 자기 요리를 자기가 채점하면 후해집니다. 그래서 **맛보기 담당**을 따로 두고, 무엇이 되면 "완성"인지 접시에 담기 전에 합의하고, 주문이 밀려도 순서가 엉키지 않게 동선을 짭니다. 이 **주방 운영 방식**이 하네스입니다.

**스킬**은 `SKILL.md`와 참고 문서, 스크립트를 담은 폴더입니다. Claude가 필요할 때 찾아서 읽습니다. **하네스**(harness)는 모델을 둘러싼 실행 환경으로, 도구를 쥐여 주고 작업을 반복시키고 권한과 컨텍스트를 관리합니다. **컨텍스트**는 모델이 한 번에 보고 있는 글 전체입니다.

| 이 글의 용어 | 주방 비유 | 설명 |
| --- | --- | --- |
| 스킬 | 레시피 카드 묶음 | 팀만 아는 절차와 주의점, 필요한 스크립트를 담은 폴더 |
| `description` | 카드 표지의 한 줄 | 모델이 이 스킬을 꺼낼지 판단하는 근거 |
| Gotchas | 카드 여백의 빨간 메모 | 실제로 틀렸던 지점을 모은 목록 |
| 하네스 | 주방 운영 방식 | 도구, 반복, 검사, 권한을 갖춘 실행 환경 |
| 생성자(generator) | 요리사 | 결과물을 만드는 에이전트 |
| 평가자(evaluator) | 맛보기 담당 | 기준에 따라 통과와 실패를 매기는 별도 에이전트 |

## 무엇이 달라졌나: 예전 작성법과 지금의 작성법

| 항목 | 예전 작성법 | Anthropic이 권하는 작성법 | 비유 |
| --- | --- | --- | --- |
| 내용 | 아는 것을 모두 적음 | 모델이 틀리는 지점만 적음 | 칼 잡는 법은 빼고 화구 버릇만 적기 |
| 절차 | 단계를 하나하나 고정 | 목표와 제약을 주고 방법은 맡김 | "간은 이 정도로" 알려 주고 손은 맡기기 |
| 분량 | 한 파일에 전부 | 본문은 짧게, 상세는 별도 파일 | 카드는 한 장, 자세한 것은 뒤쪽 서랍 |
| 품질 확인 | 만든 쪽이 스스로 판단 | 기계 검사와 별도 평가자 | 맛보기 담당을 따로 두기 |
| 유지 보수 | 문제가 생길 때마다 장치를 추가 | 모델이 바뀌면 장치를 빼 보기 | 안 쓰는 조리 기구는 치우기 |

## 스킬 작성법 1: 무엇을 적을까

### 모델이 이미 아는 것은 적지 않는다

공식 작성 가이드의 기본 전제는 한 문장입니다. **"Claude는 이미 아주 똑똑하다."** 그러니 한 줄을 쓸 때마다 "이 설명이 정말 필요한가?", "이 문단이 토큰 값을 하는가?"를 물으라고 합니다. 토큰은 모델이 글을 읽고 쓰는 단위로, 컨텍스트의 크기와 비용을 이것으로 셉니다. Claude Code 팀의 글도 같은 이야기를 합니다. Claude가 원래 할 일을 다시 적은 스킬은 **컨텍스트만 늘리고 가치는 더하지 못합니다.** 적을 것은 Claude를 평소의 사고방식에서 벗어나게 만드는 정보입니다.

### 가장 값진 부분은 Gotchas

Claude Code 팀의 글이 가장 강하게 말하는 조언입니다. **"어떤 스킬에서든 신호가 가장 강한 내용은 Gotchas 섹션이다."** Gotchas는 겉보기와 달라서 걸려 넘어지기 쉬운 지점을 뜻합니다. 글에 실린 예시를 옮기면 이렇습니다.

- `subscriptions` 테이블은 추가만 된다. 원하는 행은 `created_at`이 가장 최근인 행이 아니라 **버전이 가장 높은 행**이다.
- API 게이트웨이의 `@request_id`와 결제 서비스의 `trace_id`는 **같은 값**이다.
- 스테이징은 Stripe 웹훅이 처리되지 않아도 200을 돌려준다. 실제 상태는 `payment_events`에서 확인한다.

세 가지 모두 코드를 아무리 잘 짜는 모델이라도 **겪어 보지 않으면 알 수 없는 것**입니다. 그래서 Gotchas는 책상에서 상상해 쓰는 것이 아니라, Claude가 실제로 틀릴 때마다 한 줄씩 쌓습니다. 글에 따르면 Anthropic 내부의 좋은 스킬도 대부분 **몇 줄과 Gotcha 하나**로 시작했습니다.

🍳 잘 되는 식당의 레시피 카드는 본문보다 여백의 빨간 메모가 더 쓸모 있습니다. "왼쪽 화구 불 셈", "이 소금은 두 배 짬" 같은 메모는 한 번 망쳐 본 사람만 쓸 수 있습니다.

### 자유도는 일의 위험에 맞춘다

단계를 모두 고정하면 상황이 달라졌을 때 모델이 적응하지 못합니다. Claude Code 팀은 커밋을 다른 브랜치로 옮기는 스킬을 예로 들며, git 명령을 여섯 단계로 못 박는 대신 이렇게 쓰라고 합니다. "커밋을 깨끗한 브랜치에 옮긴다. 충돌은 원래 의도를 지키며 해결한다. 깔끔하게 옮길 수 없으면 이유를 설명한다." **목표, 제약, 안 될 때 할 일**만 있습니다.

그렇다고 항상 풀어 주라는 뜻은 아닙니다. 공식 가이드는 일이 얼마나 깨지기 쉬운지에 맞춰 자유도를 정하라고 합니다.

| 자유도 | 이럴 때 | 쓰는 형태 | 비유 |
| --- | --- | --- | --- |
| 높음 | 정답이 여럿이고 상황에 따라 다름 (코드 리뷰) | 글로 된 방향 | 오늘의 특선은 요리사 재량 |
| 중간 | 선호하는 방식이 있고 약간의 변형은 괜찮음 | 매개변수가 있는 스크립트 | 정해진 소스에 재료만 바꾸기 |
| 낮음 | 깨지기 쉽고 순서가 중요함 (DB 마이그레이션 실행) | "이 스크립트를 그대로 실행" | 복어 손질은 정해진 순서 그대로 |

### 하나의 스킬은 하나의 일만

Anthropic은 내부 스킬 수백 개를 정리해 보니 아홉 갈래로 묶였다고 합니다. 라이브러리·API 참고, **제품 검증**, 데이터 조회·분석, 업무 자동화, 코드 뼈대 생성, 코드 품질·리뷰, CI/CD·배포, 장애 대응 절차서, 인프라 운영입니다. 좋은 스킬은 이 중 **한 갈래에 깔끔하게 들어가고**, 여러 갈래에 걸친 스킬은 에이전트를 헷갈리게 합니다.

> 💡 무엇부터 만들지 고민된다면 **제품 검증 스킬**부터 만들어 보세요. 회원 가입을 실제로 끝까지 해 보거나 결제 화면을 확인하는 식의 스킬로, 결과물의 품질에 가장 뚜렷한 효과가 있었다고 합니다. 엔지니어 한 명이 일주일을 들여 다듬을 만하다고까지 적었습니다.

## 스킬 작성법 2: 어떻게 꺼내 쓰게 할까

### description은 요약이 아니라 방아쇠

스킬이 불리지 않는다면 `description`부터 의심해야 합니다. 모델은 처음에 스킬의 이름과 설명만 보고, 그것만으로 꺼낼지 말지를 정합니다. Claude Code 팀은 설명란이 **요약이 아니라 "언제 이 스킬을 불러야 하는지"에 대한 설명**이라고 말합니다. PR을 지켜보는 스킬의 예가 차이를 잘 보여 줍니다.

| | description | 문제 또는 장점 |
| --- | --- | --- |
| 나쁜 예 | 개발 전 과정에서 PR 상태를 모니터링하는 종합 도구 | 멋있지만 언제 쓰는지 알 수 없음 |
| 좋은 예 | PR이 병합될 때까지 지켜본다. "babysit", "watch CI", "make sure this lands"라고 하면 사용한다 | 하는 일과 사용자가 실제로 쓸 말이 들어 있음 |

공식 문서의 규칙을 함께 적으면 다음과 같습니다.

- **3인칭으로 쓴다.** "제가 도와드릴 수 있습니다"가 아니라 "엑셀 파일을 분석해 보고서를 만든다"처럼 씁니다.
- **무엇을 하는지와 언제 쓰는지**를 모두 넣는다. 길이는 최대 1,024자입니다.
- **핵심 용도를 맨 앞에** 둔다. Claude Code의 스킬 목록에서는 `description`과 `when_to_use`를 합쳐 1,536자에서 잘립니다.
- 스킬이 아주 많으면 목록 전체의 예산(컨텍스트의 1%)을 넘겨 **덜 쓰는 스킬의 설명부터 빠집니다.** 안 쓰는 스킬은 끄는 편이 낫습니다.

### 폴더로 나눠 필요할 때만 읽게 한다

스킬은 마크다운 파일 하나가 아니라 **폴더**입니다. `SKILL.md`는 카드 앞면처럼 핵심과 안내만 담고, 상세 내용은 `references/`에, 반복 작업은 `scripts/`에 둡니다. 이렇게 단계별로 펼쳐 보게 하는 방식을 **점진적 공개**(progressive disclosure)라고 합니다. 아래 그림은 DB의 큰 테이블에 인덱스(검색을 빠르게 하는 색인)를 추가해 달라는 요청을 처리하는 과정입니다. 폴더의 무엇이 읽히고, 무엇이 끝까지 읽히지 않는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 372" role="img" aria-label="스킬 폴더가 단계별로 펼쳐지는 과정. 세션이 시작되면 이름과 설명만 컨텍스트에 들어갑니다. 인덱스를 추가해 달라는 요청이 오면 SKILL.md 본문이 들어갑니다. 큰 테이블에 인덱스를 거는 상황이라 large-tables.md만 추가로 읽고, two-step-changes.md는 읽지 않습니다. 검사 스크립트는 내용이 아니라 실행 결과 한 줄만 컨텍스트에 들어갑니다.">
<text class="dg-title" x="8" y="20">레시피 카드 묶음 (스킬 폴더)</text>
<text class="dg-title" x="364" y="20">요리사의 머릿속 (컨텍스트)</text>
<rect class="dg-sep" x="360" y="32" width="272" height="296" rx="8" fill="none"/>
<rect class="dg-surface" x="8" y="44" width="272" height="44" rx="6"/><text class="dg-center" x="144" y="66">이름과 description (카드 표지)</text>
<rect class="dg-surface" x="8" y="104" width="272" height="44" rx="6"/><text class="dg-center" x="144" y="126">SKILL.md 본문 (카드 앞면)</text>
<rect class="dg-surface" x="8" y="164" width="272" height="44" rx="6"/><text class="dg-center" x="144" y="186">references/large-tables.md</text>
<rect class="dg-surface" x="8" y="224" width="272" height="44" rx="6"/><text class="dg-center" x="144" y="246">references/two-step-changes.md</text>
<rect class="dg-surface" x="8" y="284" width="272" height="44" rx="6"/><text class="dg-center" x="144" y="306">scripts/check-migration.sh</text>
<g class="dg-on dg-on-15"><line class="dg-line" x1="280" y1="66" x2="362" y2="66"/><polygon class="dg-arrowhead" points="362,60 372,66 362,72"/><rect class="dg-a" x="374" y="44" width="244" height="44" rx="6"/><text class="dg-center dg-a-text" x="496" y="66">① 세션 시작: 표지만</text></g>
<g class="dg-on dg-on-35"><line class="dg-line" x1="280" y1="126" x2="362" y2="126"/><polygon class="dg-arrowhead" points="362,120 372,126 362,132"/><rect class="dg-b" x="374" y="104" width="244" height="44" rx="6"/><text class="dg-center dg-b-text" x="496" y="126">② "인덱스 추가해 줘": 본문</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="280" y1="186" x2="362" y2="186"/><polygon class="dg-arrowhead" points="362,180 372,186 362,192"/><rect class="dg-b" x="374" y="164" width="244" height="44" rx="6"/><text class="dg-center dg-b-text" x="496" y="186">③ 큰 테이블이라 이 파일만</text></g>
<g class="dg-on dg-on-75"><line class="dg-line" x1="280" y1="306" x2="362" y2="306"/><polygon class="dg-arrowhead" points="362,300 372,306 362,312"/><rect class="dg-free" x="374" y="284" width="244" height="36" rx="6"/><text class="dg-center dg-free-text" x="496" y="302">④ 코드는 빼고 실행 결과만</text></g>
<g class="dg-on dg-on-85"><rect class="dg-cancel" x="8" y="224" width="272" height="44" rx="6"/><text class="dg-center dg-cancel-text" x="144" y="246">이번에는 읽지 않음 (비용 0)</text><text class="dg-center dg-label" x="496" y="246">빈자리는 실제 작업에 쓰임</text></g>
<text class="dg-label dg-center" x="320" y="356">폴더가 아무리 커도 이번 일에 필요한 만큼만 머릿속에 들어갑니다</text>
</svg>
<figcaption>그림 1. 스킬 폴더는 표지, 본문, 참고 파일 순서로 필요한 만큼만 펼쳐지고, 스크립트는 실행 결과만 들어옵니다.</figcaption>
</figure>

작성할 때 지킬 기준은 세 가지입니다. 본문은 **500줄 이하**로 유지하고, 참고 파일은 `SKILL.md`에서 **바로 한 단계**로 연결하며, 100줄이 넘는 참고 파일에는 맨 위에 목차를 둡니다. 참고 파일이 또 다른 참고 파일을 가리키면 Claude가 일부만 읽고 지나칠 수 있습니다.

### 반복되는 일은 스크립트로 쥐여 준다

매번 같은 검사를 모델이 새로 짜게 두면 느리고 결과도 들쭉날쭉합니다. 미리 만든 스크립트를 주면 모델은 **무엇을 조합할지**에만 집중할 수 있습니다. 공식 가이드는 여기에 두 가지를 덧붙입니다. 오류를 모델에게 떠넘기지 말고 **스크립트 안에서 처리하라**는 것, 그리고 실패 메시지에 **무엇이 잘못됐고 어떻게 고치는지**를 적으라는 것입니다.

## 하네스 작성법: 주방을 어떻게 굴릴까

스킬이 "무엇을 알려 줄까"라면 하네스는 "어떻게 끝까지 제대로 일하게 할까"입니다. 공개된 글들의 조언은 네 가지 원칙으로 모입니다.

### 원칙 1. 통과와 실패를 판정하는 검사를 준다

공식 모범 사례 문서의 설명은 간단합니다. Claude는 일이 **끝나 보이면** 멈춥니다. 정말 끝났는지 알려 줄 검사가 없으면 "끝나 보인다"가 유일한 근거이고, 결국 사람이 테스트 역할을 떠맡습니다. 테스트, 빌드의 종료 코드, 린터, 화면 캡처 비교처럼 **결과가 통과 아니면 실패로 나오는 것**이면 무엇이든 좋습니다.

🍳 주방에서는 **온도계**가 이 역할을 합니다. 고기가 익어 보이는지 눈으로 짐작하지 않고, 정해 둔 온도를 넘었는지 숫자로 확인합니다.

### 원칙 2. 만드는 쪽과 평가하는 쪽을 나눈다

2026년 3월 24일 글 "Harness design for long-running apps"의 핵심입니다. 저자 Prithvi Rajasekaran은 별다른 조율 없이는 Claude가 "**형편없는 QA 에이전트**"라고 적었습니다. 진짜 문제를 찾아 놓고도 별일 아니라고 스스로를 설득해 통과시켰기 때문입니다. 그런데 만드는 에이전트를 비판적으로 바꾸는 것보다, **평가만 하는 에이전트를 따로 두고 깐깐하게 조율하는 편이 훨씬 다루기 쉬웠다**고 합니다.

이 하네스에는 세 역할이 있습니다. **계획자**가 한두 문장짜리 요청을 제품 명세로 키우고, **생성자**가 만들고, **평가자**가 실행 중인 앱을 브라우저로 직접 눌러 보며 채점합니다. 특히 작업을 시작하기 전에 생성자와 평가자가 **무엇이 되면 "완료"인지 먼저 합의**합니다. 글에서는 이것을 스프린트 계약(sprint contract)이라고 부릅니다. 스프린트는 전체 작업을 쪼갠 한 구간인데, 한 스프린트의 기준만 27개였습니다. 기준은 "잘 동작한다"가 아니라 "드래그하면 사각형 영역이 선택한 타일로 채워진다"처럼 **눌러 보면 판정되는 문장**입니다.

아래 그림에서 합의한 기준이 먼저 놓이고, 불합격이면 **지적 내용이 요리사에게 되돌아가** 다시 만드는 흐름을 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 340" role="img" aria-label="생성자와 평가자를 나눈 하네스의 흐름. 먼저 완료 기준을 합의합니다. 생성자가 만들고, 기계 검사인 테스트를 통과하면 평가자가 기준과 하나씩 대조합니다. 첫 번째는 불합격이라 지적 내용이 생성자에게 되돌아갑니다. 생성자가 고친 두 번째 결과는 합격하고 사람이 마지막으로 확인합니다.">
<rect class="dg-surface" x="170" y="12" width="300" height="44" rx="6"/><text class="dg-center dg-label" x="320" y="34">완료 기준</text>
<rect class="dg-surface" x="16" y="120" width="160" height="56" rx="6"/><text class="dg-center dg-strong" x="96" y="140">요리사 (생성자)</text><text class="dg-center dg-label" x="96" y="160">만든다</text>
<rect class="dg-surface" x="240" y="120" width="160" height="56" rx="6"/><text class="dg-center dg-strong" x="320" y="140">온도계 (테스트)</text><text class="dg-center dg-label" x="320" y="160">기계가 판정</text>
<rect class="dg-surface" x="464" y="120" width="160" height="56" rx="6"/><text class="dg-center dg-strong" x="544" y="140">맛보기 담당 (평가자)</text><text class="dg-center dg-label" x="544" y="160">기준과 대조</text>
<g class="dg-on dg-on-15"><rect class="dg-a" x="170" y="12" width="300" height="44" rx="6"/><text class="dg-center dg-a-text" x="320" y="34">① 무엇이 되면 "완성"인지 먼저 합의</text><line class="dg-line" x1="200" y1="56" x2="120" y2="110"/><line class="dg-line" x1="440" y1="56" x2="520" y2="110"/></g>
<g class="dg-on dg-on-25"><line class="dg-line" x1="176" y1="148" x2="228" y2="148"/><polygon class="dg-arrowhead" points="228,142 238,148 228,154"/><text class="dg-center dg-label" x="207" y="108">② 1차</text></g>
<g class="dg-on dg-on-35"><line class="dg-line" x1="400" y1="148" x2="452" y2="148"/><polygon class="dg-arrowhead" points="452,142 462,148 452,154"/><text class="dg-center dg-label" x="431" y="108">✓ 통과</text></g>
<g class="dg-on dg-on-45"><rect class="dg-bad" x="464" y="188" width="160" height="32" rx="6"/><text class="dg-center dg-bad-text" x="544" y="204">③ 기준 2 불합격</text></g>
<g class="dg-on dg-on-55"><path class="dg-line-bad" d="M464 204 L96 204 L96 188"/><polygon class="dg-arrowhead" points="90,188 96,178 102,188"/><text class="dg-center dg-label" x="290" y="222">④ 지적과 근거가 되돌아감</text></g>
<g class="dg-on dg-on-75"><rect class="dg-b" x="16" y="248" width="160" height="36" rx="6"/><text class="dg-center dg-b-text" x="96" y="266">⑤ 고쳐서 2차</text><line class="dg-line" x1="176" y1="266" x2="452" y2="266"/><polygon class="dg-arrowhead" points="452,260 462,266 452,272"/><rect class="dg-b" x="464" y="248" width="160" height="36" rx="6"/><text class="dg-center dg-b-text" x="544" y="266">✓ 모든 기준 합격</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="318" text-anchor="middle">⑥ 마지막 확인은 사장님 (사람)</text></g>
</svg>
<figcaption>그림 2. 기준을 먼저 합의하고, 만든 쪽이 아닌 평가자가 판정하며, 불합격 이유가 다음 시도의 입력이 됩니다.</figcaption>
</figure>

저자는 같은 요청("2D 레트로 게임 제작기를 만들어 줘")을 두 방식으로 돌려 비교했습니다. 두 방식의 차이는 **요청을 받은 뒤 누가 무엇을 하느냐**입니다.

- **에이전트 하나:** 한 문장짜리 요청을 에이전트 하나에게 그대로 주고, 그 에이전트가 혼자 만듭니다. 요청을 명세로 풀어 주는 계획자도, 결과를 눌러 보는 평가자도 없습니다.
- **전체 하네스:** 앞에서 본 계획자, 생성자, 평가자가 모두 참여합니다. 같은 한 문장을 계획자가 먼저 기능 16개짜리 명세로 키우고, 작업을 스프린트 10개로 나눕니다. 그다음 스프린트마다 "완료 기준 합의 → 생성자가 구현 → 평가자가 앱을 눌러 보며 채점"을 거칩니다. 기준에 하나라도 못 미치면 지적을 받아 고칩니다.

| 단계 | 에이전트 하나 | 전체 하네스 |
| --- | --- | --- |
| 무엇을 만들지 정하기 | 한 문장 요청을 그대로 받음 | 계획자가 기능 16개짜리 명세로 확장 |
| 만들기 | 에이전트 하나가 혼자 | 생성자가 스프린트 10개로 나눠서 |
| 완료 판정 | 별도의 평가자 없음 | 평가자가 합의한 기준으로 채점 |
| 문제가 있으면 | 지적해 줄 상대가 없음 | 평가자의 지적이 생성자에게 되돌아감 |
| 비유 | 요리사 혼자 주문받고 만들어 내기 | 메뉴를 짜고, 만들고, 맛보기를 통과해야 내기 |

결과는 이렇게 갈렸습니다.

| 방식 | 시간 | 비용 | 결과 |
| --- | --- | --- | --- |
| 에이전트 하나 | 20분 | 9달러 | 화면은 나오지만, 만든 게임을 실행하면 캐릭터가 입력에 반응하지 않음 |
| 전체 하네스 | 6시간 | 200달러 | 물리 동작은 거칠지만 만든 게임을 실제로 플레이할 수 있음 |

에이전트 하나의 결과물은 겉보기에는 게임 제작기였지만 핵심인 게임 실행이 고장 나 있었습니다. 직접 눌러 봐야 드러나는 이런 문제를 잡는 것이 평가자의 일입니다.

대신 전체 하네스는 비용이 20배가 넘습니다. 그래서 글은 맡긴 일이 "**현재 모델이 혼자서 안정적으로 해내는 범위를 넘는 일**"일 때만 평가자가 값을 한다고 못 박습니다.

🍳 라면 한 그릇에 맛보기 담당을 붙일 필요는 없습니다. 처음 해 보는 연회 코스라면 이야기가 다릅니다.

### 원칙 3. 도구는 적게, 모델의 눈높이에 맞게

Claude Code의 도구는 약 20개이고, 하나를 더 넣는 기준이 높다고 합니다. 도구 하나는 모델이 **고민해야 할 선택지 하나**이기 때문입니다. Claude Code 팀의 글 "Seeing like an agent"에 실린 시행착오가 좋은 교재입니다.

- **질문 도구:** 모델이 사용자에게 질문하게 하려고 처음에는 계획 제출 도구에 질문 칸을 더했고, 다음에는 정해진 마크다운 형식으로 쓰게 했습니다. 앞의 것은 모델을 헷갈리게 했고, 뒤의 것은 형식을 자주 어겼습니다. 결국 **질문만 하는 전용 도구**(`AskUserQuestion`)로 분리하자 잘 동작했습니다.
- **코드 검색:** 처음에는 미리 색인한 코드 조각을 찾아서 넣어 주었습니다. 지금은 **검색 도구를 주고 모델이 직접 찾게** 합니다.
- **할 일 목록:** 옛 모델에는 목록과 주기적인 알림이 필요했지만, 모델이 좋아지자 오히려 목록에 얽매였습니다. 그래서 에이전트끼리 협업하는 용도의 작업(Task) 도구로 바꿨습니다.

도구나 지시의 **순서**에도 이유가 있습니다. API는 요청의 앞부분이 이전과 같으면 그만큼을 다시 계산하지 않고 재사용합니다. 이것이 **프롬프트 캐싱**이고, 재사용한 입력 토큰은 기본 가격의 약 10%입니다. 그래서 직접 하네스를 만든다면 다음을 지킵니다.

- 변하지 않는 것(대화에 앞서 주는 기본 지시인 시스템 프롬프트, 도구)을 앞에, 변하는 것(대화)을 뒤에 둔다.
- 시각이나 바뀐 파일 정보는 시스템 프롬프트를 고치지 말고 **다음 메시지로** 알린다.
- 대화 중간에 도구를 넣고 빼거나 모델을 바꾸지 않는다. 다른 모델이 필요하면 서브에이전트에 맡긴다.

### 원칙 4. 모델이 좋아지면 장치를 걷어 낸다

하네스의 모든 장치에는 "모델이 혼자서는 이걸 못 한다"는 가정이 들어 있습니다. 모델이 바뀌면 그 가정은 낡습니다. 대표적인 예가 **맥락 초기화**입니다. Claude 모델 중 Sonnet 4.5는 컨텍스트가 찰 것 같으면 일을 서둘러 마무리하는 버릇이 있어서, 대화를 비우고 새 에이전트에게 인계하는 장치가 필요했습니다. Opus 4.5에서는 그 버릇이 거의 사라졌고 장치는 짐이 됐습니다.

아래 그림에서 모델이 바뀔 때마다 어떤 장치가 빠지고 무엇이 남는지 보면 됩니다. 그림의 "초기화 에이전트"는 첫 세션에서 기능 목록과 진행 기록 파일을 준비하는 역할로, 대화를 비우는 맥락 초기화와는 다른 것입니다.

<figure class="dg">
<svg viewBox="0 0 640 318" role="img" aria-label="모델이 바뀌며 하네스 장치가 줄어드는 과정. Sonnet 4.5 때는 맥락 초기화가 필요했습니다. Opus 4.5에서는 맥락 초기화를 빼고 계획자, 스프린트 쪼개기, 스프린트마다 평가를 두었습니다. Opus 4.6에서는 스프린트 쪼개기도 빼고 평가는 빌드가 끝난 뒤 한 번으로 줄였으며 계획자와 평가자는 남겼습니다.">
<text class="dg-title" x="215" y="22" text-anchor="middle">Sonnet 4.5</text>
<text class="dg-title" x="375" y="22" text-anchor="middle">Opus 4.5</text>
<text class="dg-title" x="545" y="22" text-anchor="middle">Opus 4.6</text>
<line class="dg-sep" x1="295" y1="8" x2="295" y2="262"/><line class="dg-sep" x1="455" y1="8" x2="455" y2="262"/>
<text class="dg-label" x="8" y="64">맥락 초기화</text>
<text class="dg-label" x="8" y="120">작업 쪼개기</text>
<text class="dg-label" x="8" y="176">평가자</text>
<text class="dg-label" x="8" y="232">계획 담당</text>
<g class="dg-on dg-on-15"><rect class="dg-a" x="145" y="40" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="215" y="60">필요</text><rect class="dg-a" x="145" y="96" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="215" y="116">기능 하나씩</text><rect class="dg-a" x="145" y="208" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="215" y="228">초기화 에이전트</text><text class="dg-center dg-label" x="215" y="172">스스로 테스트</text></g>
<g class="dg-on dg-on-35"><rect class="dg-cancel" x="305" y="40" width="140" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="375" y="60">걷어 냄</text></g>
<g class="dg-on dg-on-45"><rect class="dg-a" x="305" y="96" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="375" y="116">스프린트</text><rect class="dg-a" x="305" y="152" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="375" y="172">스프린트마다</text><rect class="dg-a" x="305" y="208" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="375" y="228">계획자</text></g>
<g class="dg-on dg-on-65"><rect class="dg-cancel" x="475" y="40" width="140" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="545" y="60">없음</text><rect class="dg-cancel" x="475" y="96" width="140" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="545" y="116">걷어 냄</text></g>
<g class="dg-on dg-on-75"><rect class="dg-b" x="475" y="152" width="140" height="40" rx="6"/><text class="dg-center dg-b-text" x="545" y="172">빌드가 끝난 뒤</text><rect class="dg-b" x="475" y="208" width="140" height="40" rx="6"/><text class="dg-center dg-b-text" x="545" y="228">계획자 (유지)</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="296" text-anchor="middle">한 번에 하나씩 빼 보고, 결과가 나빠지면 되돌립니다</text></g>
</svg>
<figcaption>그림 3. Anthropic의 두 하네스 글에 나온 구성을 모델 순서로 놓은 것입니다. 모델이 좋아지며 장치가 빠지고, 여전히 값을 하는 것만 남았습니다.</figcaption>
</figure>

걷어 내는 방법도 배울 만합니다. 원칙 2에서 본 글의 저자는 처음에 한꺼번에 크게 줄였다가 성능을 재현하지 못했고, 어떤 장치가 중요했는지도 알 수 없었습니다. 그래서 **하나씩 빼고 결과를 비교하는 방식**으로 바꿨습니다. Claude Platform 팀의 글은 이 태도를 질문 하나로 줄입니다. **"이제 무엇을 그만해도 될까?"**

## 동작 순서: 스킬 하나를 만드는 과정

공식 가이드는 문서를 길게 쓰기 전에 **평가부터** 만들라고 합니다.

1. **스킬 없이 시켜 본다.** 대표적인 작업을 맡기고 어디서 틀리는지 적습니다.
2. **평가를 만든다.** 틀린 지점을 확인하는 시나리오를 세 개 이상 준비합니다.
3. **기준선을 잰다.** 스킬이 없을 때의 결과를 남깁니다.
4. **최소한만 쓴다.** 평가를 통과할 만큼의 내용만 `SKILL.md`에 적습니다.
5. **새 세션에서 돌려 본다.** 스킬을 함께 쓴 세션은 이미 사정을 알고 있어서 빠진 설명이 드러나지 않습니다. 새 세션에서 스킬을 켠 결과와 끈 결과를 비교합니다.
6. **틀린 것을 Gotchas에 더한다.** 그리고 5번으로 돌아갑니다.

확인할 것은 두 가지이고, 서로 다른 문제입니다. **불려야 할 때 불리는가**(`description`의 문제)와 **불렸을 때 결과가 좋은가**(본문의 문제)입니다.

🍳 레시피 카드를 쓴 사람이 옆에서 지켜보면 요리사는 물어보며 해냅니다. 카드가 정말 쓸 만한지는 **카드만 들고 처음 만드는 사람**에게 맡겨 봐야 압니다.

> 💡 공식 플러그인 `skill-creator`가 이 과정을 도와줍니다. `/plugin install skill-creator@claude-plugins-official`로 설치하면 시나리오 실행, 스킬이 있을 때와 없을 때의 비교, `description` 조율까지 맡길 수 있습니다.

## 실전 준비물

이제부터는 개발자를 위한 실전 코드입니다. **Claude Code 2.1.358, Kotlin 2.5.0, JDK 21** 기준입니다. 예시 프로젝트는 Flyway로 DB 스키마를 관리하는 Kotlin + Spring Boot 프로젝트이고, 스크립트에는 `git`과 `jq`가 필요합니다. Flyway는 DB 구조를 바꾸는 SQL 파일(**마이그레이션**)을 번호 순서대로 적용해 주는 도구입니다. 스킬과 훅(도구를 쓰기 직전 같은 특정 시점에 자동으로 실행되는 스크립트)은 정해진 형식(Markdown, 셸 스크립트)이 있어 그 형식을 따르고, 하네스 프로그램은 Kotlin으로 작성했습니다.

```text
.claude/skills/new-migration/
├── SKILL.md                       # 카드 앞면: 목표, 제약, Gotchas
├── references/
│   ├── two-step-changes.md        # 필요할 때만 읽는 상세 자료
│   └── large-tables.md
└── scripts/
    ├── check-migration.sh         # 모델이 실행하는 검사
    └── guard-merged.sh            # 스킬이 켜져 있을 때만 도는 훅
```

## 기본: 마이그레이션 스킬 작성하기

앞의 조언을 모두 담은 `SKILL.md`입니다. Gotchas의 내용은 예시용으로 지어낸 것이니, 여러분의 스킬에는 실제로 겪은 것을 적으면 됩니다.

````markdown
---
name: new-migration
description: Flyway 마이그레이션 SQL 파일을 새로 만들고 검사한다. 테이블·열·인덱스를 추가하거나 바꿀 때, "마이그레이션 만들어 줘", "컬럼 추가해 줘", "스키마 변경"이라고 할 때 사용한다.
hooks:
  PreToolUse:
    - matcher: "Edit|Write"
      hooks:
        - type: command
          command: '"${CLAUDE_PROJECT_DIR}"/.claude/skills/new-migration/scripts/guard-merged.sh'
---
# 목표

`src/main/resources/db/migration`에 새 마이그레이션 파일 하나를 만든다.
기존 애플리케이션이 떠 있는 상태에서 적용해도 안전해야 한다.

# 제약

- main에 있는 마이그레이션은 고치지 않는다. 바로잡을 것이 있으면 새 파일로 만든다.
- 안전하게 나눌 수 없는 변경이면 파일을 만들지 말고 이유를 설명한다.

# Gotchas

- `orders.status`는 정산 배치도 읽는다. 값을 추가하기 전에 `batch/` 모듈의 분기를 확인한다.
- `members`에는 `deleted_at`이 있다. 유니크 제약을 걸면 탈퇴 후 재가입이 막힌다.
- 버전 번호는 main만 보고 정하면 열려 있는 PR과 겹친다. `gh pr list`로 함께 확인한다.

# 검사

파일을 고칠 때마다 아래 스크립트를 실행하고, 통과할 때까지 고친다.

    bash "${CLAUDE_SKILL_DIR}/scripts/check-migration.sh"

# 참고 파일

- 열 삭제나 이름 변경처럼 두 번에 나눠 배포할 변경: `references/two-step-changes.md`
- 큰 테이블(`orders`, `order_items`)에 인덱스 추가: `references/large-tables.md`
````

| 부분 | 하는 일 | 비유 |
| --- | --- | --- |
| `description` | 하는 일을 먼저, 사용자가 실제로 쓸 말을 뒤에 적어 불릴 시점을 알림 | 카드 표지의 한 줄 |
| `hooks` | 이 스킬을 부른 뒤부터만 작동하는 훅을 등록 | 이 요리를 할 때만 거는 안전 고리 |
| 목표와 제약 | 결과와 금지선만 정하고 방법은 맡김 | "이 맛으로, 이 재료는 빼고" |
| Gotchas | 코드만 봐서는 모르는 사정 | 여백의 빨간 메모 |
| 검사 | 통과할 때까지 반복할 기준 | 온도계 |
| 참고 파일 | **언제** 읽을지를 함께 적은 안내 | 뒤쪽 서랍의 이름표 |

`${CLAUDE_SKILL_DIR}`은 이 스킬 폴더의 경로로 바뀌는 자리표시자입니다. "검사하라"가 아니라 "**파일을 고칠 때마다**"라고 쓴 이유도 있습니다. 스킬 본문은 부를 때 한 번 들어오고 다시 읽히지 않으므로, 공식 문서는 작업 내내 적용될 문장으로 쓰라고 권합니다.

### 검사 스크립트: 고치는 법까지 말해 준다

```bash
#!/bin/bash
# 마이그레이션 파일의 이름, 중복 번호, 기존 파일 변경 여부를 검사한다
DIR="src/main/resources/db/migration"
BASE="origin/main"
fail=0

cd "$(git rev-parse --show-toplevel)" || exit 1
git rev-parse --verify --quiet "$BASE" >/dev/null || { echo "FAIL: $BASE 가 없습니다. git fetch origin main 을 먼저 실행하세요."; exit 1; }

for path in "$DIR"/*.sql; do
  name=$(basename "$path")
  [[ "$name" =~ ^V[0-9]+__[a-z0-9_]+\.sql$ ]] || { echo "FAIL: $name 은 V<번호>__<설명>.sql 형식이 아닙니다. 예: V12__add_order_memo.sql"; fail=1; }
done

for version in $(ls "$DIR" | sed -nE 's/^V([0-9]+)__.*/\1/p' | sort -n | uniq -d); do
  echo "FAIL: V$version 이 두 번 쓰였습니다: $(cd "$DIR" && ls V"$version"__* | xargs)"; fail=1
done

for changed in $(git diff --name-only --no-renames --diff-filter=MD "$(git merge-base "$BASE" HEAD)" -- "$DIR"); do
  echo "FAIL: $changed 는 이미 main에 있습니다. 되돌리고 새 파일을 만드세요."; fail=1
done

[ "$fail" -eq 0 ] && echo "OK: 마이그레이션 검사 통과"
exit "$fail"
```

실패 메시지가 "형식 오류"에서 끝나지 않고 **올바른 예와 다음 행동**을 알려 줍니다. 모델은 이 출력을 읽고 스스로 고칩니다. 기존 파일이 바뀌었는지는 `main`의 최신 상태가 아니라 **브랜치가 갈라진 지점**(`git merge-base`)과 비교합니다. 그래야 그 뒤 `main`에 새로 들어온 파일을 삭제한 것으로 오해하지 않습니다. `--no-renames`는 기존 파일의 이름만 바꾼 경우도 잡기 위한 옵션입니다.

### 온디맨드 훅: 스킬이 켜졌을 때만 막는다

Claude Code 팀이 소개한 방식입니다. 항상 켜 두면 성가신 제한을 **스킬을 불렀을 때만** 겁니다. 글의 예로는 위험한 명령(`rm -rf`, `DROP TABLE`, 강제 푸시)을 막는 `/careful`, 정한 폴더 밖의 수정을 막는 `/freeze`가 있습니다. 여기서는 이미 병합된 마이그레이션의 수정을 막습니다.

```bash
#!/bin/bash
# main에 이미 있는 마이그레이션 파일을 고치려 하면 막는다 (exit 2 = 차단)
FILE=$(jq -er '.tool_input.file_path // ""') || { echo "Blocked: 훅 입력을 읽지 못했습니다" >&2; exit 2; }
REL="${FILE#"$CLAUDE_PROJECT_DIR"/}"

if [[ "$REL" == src/main/resources/db/migration/* ]] &&
   git -C "$CLAUDE_PROJECT_DIR" cat-file -e "origin/main:$REL" 2>/dev/null; then
  echo "Blocked: $REL 은 이미 main에 있습니다. 새 마이그레이션 파일을 만드세요." >&2
  exit 2
fi
exit 0
```

훅은 도구 호출 정보를 JSON으로 받고, **exit 2로 끝나면 그 호출을 막고 이유를 모델에게 전달**합니다. 스킬 훅은 스킬을 부른 뒤부터 대화를 끝내거나 비울 때까지 유지됩니다. `Edit`와 `Write`만 검사하므로 셸 명령으로 파일을 바꾸는 것까지는 막지 못하는데, 그 경우는 앞의 검사 스크립트가 잡습니다.

> 💡 스크립트에 `chmod +x`로 실행 권한을 주고, `claude plugin validate .claude/skills`로 형식을 확인하세요. frontmatter가 깨지면 `/new-migration`은 동작해도 `description`이 비어서 **모델이 스스로는 부르지 못하는** 상태가 됩니다.

## 심화 1: Kotlin으로 만드는 작은 하네스

이번에는 원칙 1과 2를 코드로 옮깁니다. `claude -p`는 Claude Code를 대화 없이 한 번 실행하고 끝내는 모드라서 프로그램에서 부르기 좋습니다. 먼저 사람이 프로젝트 루트의 `SPEC.md`에 완료 기준을 적습니다.

```markdown
# 주문 메모 기능

## 완료 기준
1. POST /orders 요청에 memo(최대 200자, 선택)를 담을 수 있다.
2. memo가 201자면 400을 돌려주고 주문은 저장되지 않는다.
3. memo 없이 보내던 기존 요청은 그대로 201을 돌려준다.
4. 위 세 가지를 확인하는 테스트가 있다.
```

다음은 구현, 테스트, 검토를 차례로 반복하는 하네스입니다.

```kotlin
import java.io.File
import kotlin.system.exitProcess

const val MAX_ROUNDS = 3        // 세 번 안에 못 고치면 사람이 봐야 한다
const val BUDGET_USD = "5"      // 호출 한 번이 쓸 수 있는 최대 비용

data class Result(val ok: Boolean, val output: String)

fun run(dir: File, vararg command: String): Result {
    val process = ProcessBuilder(*command).directory(dir).redirectErrorStream(true).start()
    process.outputStream.close()                       // 표준 입력을 기다리지 않게 닫는다
    val output = process.inputStream.bufferedReader().readText()
    return Result(process.waitFor() == 0, output.trim())
}

// 호출할 때마다 새 프로세스이므로 컨텍스트도 매번 새로 시작한다
fun claude(dir: File, prompt: String, tools: String): String {
    val result = run(
        dir, "claude", "-p", prompt,
        "--tools", tools,
        "--allowedTools", tools,
        "--permission-mode", "dontAsk",
        "--max-budget-usd", BUDGET_USD,
    )
    check(result.ok) { "claude 실행 실패: ${result.output}" }
    return result.output
}

fun generate(dir: File, feedback: String) = claude(
    dir,
    """
    SPEC.md의 완료 기준을 모두 만족하도록 구현해. SPEC.md는 고치지 마.
    이전 검사에서 나온 지적: ${feedback.ifBlank { "없음" }}
    """.trimIndent(),
    tools = "Read,Grep,Glob,Edit,Write",
)

fun evaluate(dir: File) = claude(
    dir,
    """
    너는 이 코드를 쓰지 않은 검토자다. SPEC.md의 완료 기준을 하나씩 코드와 대조해.
    기준마다 PASS 또는 FAIL과 근거(파일:줄)를 적어. 애매하면 FAIL이다.
    기준에 없는 스타일은 지적하지 마.
    마지막 줄에는 VERDICT: PASS 또는 VERDICT: FAIL 만 적어.
    """.trimIndent(),
    tools = "Read,Grep,Glob",                           // 고칠 수 없는 검토자
)

fun main(args: Array<String>) {
    val dir = File(args.firstOrNull() ?: ".").absoluteFile
    val spec = File(dir, "SPEC.md")
    val agreed = spec.readText()
    var feedback = ""

    repeat(MAX_ROUNDS) { round ->
        println("[${round + 1}회차] 구현")
        generate(dir, feedback)
        check(spec.readText() == agreed) { "SPEC.md가 바뀌었습니다. 기준은 사람만 고칩니다." }

        val test = run(dir, "./gradlew", "test")        // 값싼 검사를 먼저
        if (!test.ok) {
            println("[${round + 1}회차] 테스트 실패")
            feedback = test.output.takeLast(4_000)
            return@repeat
        }

        val review = evaluate(dir)
        if (review.lines().last().trim() == "VERDICT: PASS") {
            println("[${round + 1}회차] 통과. 이제 사람이 확인할 차례입니다.\n$review")
            return
        }
        println("[${round + 1}회차] 검토 실패")
        feedback = review
    }
    println("${MAX_ROUNDS}회 안에 통과하지 못했습니다. 마지막 지적:\n$feedback")
    exitProcess(1)
}
```

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `claude()`를 매번 새로 실행 | 평가자가 생성자의 생각을 모른 채 결과만 봄 | 조리 과정을 못 본 맛보기 담당 |
| 평가자의 `--tools`에 `Edit`이 없음 | 검토하다 몰래 고치는 일을 막음 | 맛보기 담당에게 칼을 주지 않음 |
| `--permission-mode dontAsk` | 허락하지 않은 동작은 묻지 않고 거절 | 정해진 재료만 쓰기 |
| `SPEC.md` 변경 확인 | 기준을 낮춰 통과하는 일을 막음 | 주문서를 고쳐 쓰지 못하게 하기 |
| `./gradlew test`를 먼저 | 값싸고 확실한 검사로 걸러 내고 비싼 평가는 나중에 | 온도계 먼저, 시식은 그다음 |
| `MAX_ROUNDS`, `--max-budget-usd` | 끝없이 돌지 않게 하는 브레이크 | 재료비 상한 |
| 마지막 줄이 정확히 `VERDICT: PASS`일 때만 통과 | 애매한 답은 모두 불합격으로 처리 | "괜찮은 것 같아요"는 합격이 아님 |

`trimIndent()`는 여러 줄 문자열(`"""`)에서 공통 들여쓰기를 지워 주는 Kotlin 함수입니다. `return@repeat`은 `repeat` 블록의 이번 회차만 끝내고 다음 회차로 넘어가라는 뜻으로, 반복문의 `continue`와 같습니다.

> 💡 평가자는 한 번에 완성되지 않습니다. 원칙 2에서 본 글의 저자도 **평가자의 기록을 읽고 자기 판단과 다른 곳을 찾아 프롬프트를 고치는 일**을 여러 번 반복했습니다. "애매하면 FAIL", "스타일은 지적하지 마" 같은 줄이 그렇게 생깁니다.

## 심화 2: 스킬이 실제로 쓰이는지 재기

Claude Code 팀은 `PreToolUse` 훅으로 스킬 사용을 기록해, 인기 있는 스킬과 **기대보다 덜 불리는 스킬**을 찾습니다. 혼자 쓸 때는 `~/.claude/settings.json`에 몇 줄이면 됩니다.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Skill",
        "hooks": [
          {
            "type": "command",
            "command": "jq -r '.tool_input.skill' >> ~/.claude/skill-usage.log"
          }
        ]
      }
    ]
  }
}
```

모델이 `Skill` 도구로 부른 스킬 이름이 한 줄씩 쌓입니다. 일주일 뒤 `sort ~/.claude/skill-usage.log | uniq -c | sort -rn`으로 세어 보고, 설치된 스킬 목록과 비교해 한 번도 안 불린 스킬은 `description`을 고치거나 지웁니다. 사용자가 `/스킬이름`으로 직접 부른 것은 이 로그에 없을 수 있으니, 지우기 전에 확인하세요.

## 하지 말아야 할 것

| 하지 말 것 | 왜 | 대신 이렇게 |
| --- | --- | --- |
| 일반 상식을 스킬에 적기 | 이미 아는 내용이 컨텍스트만 차지함 | 실제로 틀린 지점만 적기 |
| `description`을 소개 문구로 쓰기 | 언제 부를지 알 수 없어 불리지 않음 | 하는 일과 사용자가 쓸 말을 넣기 |
| 라이브러리를 여러 개 늘어놓기 | 고르느라 헤매고 결과가 들쭉날쭉함 | 기본값 하나와 예외 상황 하나만 |
| "2025년 8월 전이라면" 같은 시한부 문장 | 시간이 지나면 틀린 지시가 됨 | 현재 방식만 적고 옛 방식은 따로 접어 두기 |
| 같은 것을 여러 이름으로 부르기 | 서로 다른 것으로 오해함 | 용어 하나로 통일 |
| 꼭 지켜야 할 규칙을 스킬 본문에만 적기 | 글로 된 지시는 보장이 아님 | 훅으로 옮기기 |
| 만든 에이전트에게 채점까지 맡기기 | 자기 결과에 후함 | 별도 평가자와 기계 검사 |
| 간단한 일에 하네스를 겹겹이 두르기 | 비용이 수십 배가 될 수 있음 | 가장 단순한 구성에서 시작 |
| 모델이 바뀌어도 하네스를 그대로 두기 | 옛 약점을 메우던 장치가 짐이 됨 | 하나씩 빼 보고 비교 |

## 알아둘 점

- **숫자는 특정 조건의 결과입니다.** 시간과 비용은 해당 글의 모델과 과제에서 나온 값입니다. 내 작업에서는 직접 재 봐야 합니다.
- **글쓴이의 소속이 다릅니다.** 스킬, 도구, 캐싱 글은 Claude Code 팀이, 생성자·평가자 하네스 글은 Anthropic Labs 팀이, "무엇을 그만해도 될까" 글은 Claude Platform 팀이 썼습니다. 방향은 같지만 모두가 Claude Code 내부 구현 이야기는 아닙니다.
- **긴 대화에서는 스킬 앞부분만 남을 수 있습니다.** 대화가 자동으로 압축되면 스킬마다 앞쪽 5,000토큰까지만 다시 붙습니다. 중요한 지시는 위에 두세요.
- **남이 만든 스킬은 읽고 나서 설치하세요.** 스킬은 스크립트와 훅을 실행할 수 있습니다. 설치는 코드를 들이는 일과 같습니다.
- **한글 프롬프트와 로캘:** 하네스를 돌리는 서버의 로캘이 UTF-8이 아니면 JVM이 한글 인자를 `?`로 바꿔 넘깁니다. 직접 겪은 문제로, `LC_ALL=C.UTF-8`을 설정하자 해결됐습니다. 이런 것이 바로 Gotcha입니다.
- **검증 범위:** 두 셸 스크립트는 정상, 중복 번호, 기존 파일 수정, 잘못된 입력으로 실행해 확인했고, 스킬 폴더는 `claude plugin validate --strict`를 통과했습니다. Kotlin 하네스는 컴파일한 뒤 가짜 `claude`와 `gradlew`로 통과, 반복 실패, 기준 변조 세 경우의 흐름을 확인했습니다. 실제 모델을 불러 기능을 완성시키는 데까지는 돌려 보지 못했습니다.

## 정리

스킬과 하네스를 잘 쓰는 일은 **더 많이 적고 더 많이 붙이는 일이 아니라, 꼭 필요한 것만 남기는 일**입니다.

- **스킬의 내용:** 모델이 아는 것은 빼고, 실제로 틀린 지점을 Gotchas로 쌓는다.
- **스킬의 구조:** `description`은 부를 시점을 알리는 방아쇠, 본문은 500줄 이하, 상세는 폴더로 나눈다.
- **스킬의 과정:** 평가를 먼저 만들고, 새 세션에서 스킬이 있을 때와 없을 때를 비교한다.
- **하네스의 핵심:** 통과와 실패가 나오는 검사를 주고, 만드는 쪽과 평가하는 쪽을 나눈다.
- **하네스의 관리:** 모델이 바뀌면 장치를 하나씩 빼 본다.

> 🎯 **사용하는 이유:** 팀만 아는 지식과 완료 판정 기준을 재사용할 수 있는 형태로 만들어, 사람이 매번 설명하고 검사하지 않아도 에이전트가 끝까지 제대로 일하게 하기 위해서입니다.
>
> 🎯 **극복한 문제:** 모든 것을 적고 모든 단계를 통제하던 방식이 컨텍스트를 낭비하고, 자기 채점으로 불량을 통과시키고, 모델의 발전을 따라가지 못하던 문제를 해결했습니다.

오늘 바로 시작한다면, 최근에 Claude에게 **두 번 설명한 것 하나**를 골라 몇 줄짜리 스킬로 만들어 보세요. 더 나아가면 스킬을 팀에 나눠 주는 **플러그인과 마켓플레이스**, 품질을 숫자로 재는 **에이전트 평가**, 하네스를 프로그램으로 직접 만드는 **Claude Agent SDK**로 넓혀 갈 수 있습니다.

### 참고 자료

- [Lessons from building Claude Code: How we use skills](https://claude.com/blog/lessons-from-building-claude-code-how-we-use-skills) (2026년 6월 3일)
- [Seeing like an agent: how we design tools in Claude Code](https://claude.com/blog/seeing-like-an-agent) (2026년 4월 10일)
- [Lessons from building Claude Code: Prompt caching is everything](https://claude.com/blog/lessons-from-building-claude-code-prompt-caching-is-everything) (2026년 4월 30일)
- [Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps) (2026년 3월 24일)
- [Agent Harness Design: 3 Patterns for Harnessing Claude's Intelligence](https://claude.com/blog/harnessing-claudes-intelligence) (2026년 4월 2일)
- [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) (2025년 11월 26일)
- [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- [Extend Claude with skills](https://code.claude.com/docs/en/skills), [Hooks reference](https://code.claude.com/docs/en/hooks), [Best practices for Claude Code](https://code.claude.com/docs/en/best-practices), [Run Claude Code programmatically](https://code.claude.com/docs/en/headless)
