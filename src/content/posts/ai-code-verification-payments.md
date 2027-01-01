---
title: "AI가 쓴 코드, 결제 시스템에서는 어떻게 검증할까"
description: "AI가 쓴 결제·정산 코드를 검증할 때 기준으로 삼으려는 원칙 다섯 가지를 Kotlin과 Spring 예시와 함께 정리합니다."
pubDatetime: 2026-12-25T09:25:00+09:00
tags:
  - 개발
  - AI 에이전트
  - 결제
  - 테스트
---

## 들어가며

AI가 코드를 쓰는 속도는 빨라졌지만, 그 코드가 맞는지 확인하는 일은 그만큼 빨라지지 않았습니다. 이제 개발 조직의 병목은 작성이 아니라 리뷰와 검증에 있습니다.

결제 시스템에서는 이 차이가 더 크게 느껴집니다. 화면이 조금 어긋나는 버그는 다음 배포에서 고치면 되지만, 금액이 1원 틀리거나 같은 결제가 두 번 승인되면 고객의 돈과 회사의 신뢰가 바로 흔들립니다.

이 글에서는 AI가 쓴 결제·정산 코드를 검증할 때 제가 기준으로 삼으려는 원칙 다섯 가지를 Kotlin과 Spring 예시와 함께 정리합니다. 특정 회사의 내부 방식이 아니라, 공개된 자료와 일반적인 결제 도메인 지식을 바탕으로 한 개인적인 정리입니다.

## 숫자로 보는 현재

AI가 쓰는 코드의 비중이 높을수록 첫 리뷰를 받기까지 더 오래 기다립니다. DX가 500곳 넘는 엔지니어링 조직의 첫 리뷰 대기 시간을 AI 작성 비중별로 나눈 결과는 아래와 같습니다.

| AI가 쓴 코드 비중 | 첫 리뷰까지 중앙값 |
| --- | --- |
| 20~40% | 40분 |
| 40~60% | 56분 |
| 60~80% | 71분 |
| 80% 이상 | 82분 |

출처: [DX, Code review is the new bottleneck](https://getdx.com/blog/code-review-bottleneck/). 같은 시기 서로 다른 조직을 비교한 수치라서, 한 조직이 AI 비중을 늘리면 대기가 늘어난다는 인과까지 보여 주지는 않습니다.

검증 습관도 따라오지 못하고 있습니다. QualityLogic 12월 뉴스레터가 인용한 Sonar 설문(개발자·관리자 1,026명)에 따르면, 커밋하는 코드의 평균 65%를 AI가 만들었거나 크게 도왔지만 "AI 코드는 커밋 전에 항상 검증된다"에 완전히 동의한 사람은 39%뿐이었습니다. Sonar 원문은 직접 열어 보지 못해 뉴스레터의 인용을 따랐습니다.

정리하면 코드는 많아졌고, 리뷰는 밀리고, 검증은 절반도 안 되는 사람만 꼬박꼬박 합니다. 결제 코드라면 이 틈을 사람의 성실함에만 맡기지 말고 구조로 막아야 합니다.

## 원칙 1. 기대값은 코드를 쓴 AI가 정하지 않는다

코드와 테스트를 같은 AI가 한 번에 쓰면, 테스트는 코드의 실수를 그대로 닮아 통과합니다. QualityLogic 뉴스레터도 "같은 종류의 모델이 코드와 테스트 시나리오를 모두 쓰면 같은 사각지대를 공유할 수 있다"고 정리했습니다.

결제에서 이 문제가 가장 자주 나는 곳은 금액 계산입니다. 수수료율을 어느 단계에서 곱하는지, 원 단위에서 반올림인지 버림인지, 부분 취소 때 나머지 1원을 어느 건에 붙이는지는 코드가 아니라 계약과 정책이 정합니다. 그런데 AI에게 "수수료 계산과 테스트를 써 줘"라고 하면, AI가 고른 반올림 방식이 기대값이 되어 버립니다.

그래서 기대값은 사람이 정책 문서에서 옮긴 표로 먼저 고정하고, AI에게는 이 표를 통과하는 구현만 맡깁니다. 아래는 가상의 수수료 정책(2.9%, 원 미만 버림)을 예로 든 JUnit 5 테스트입니다.

```kotlin
// 이 표는 사람이 정책 문서에서 옮겨 적고, AI는 수정하지 않는다.
// 가상의 정책: 수수료율 2.9%, 원 미만 버림
class FeeCalculatorSpecTest {

    @ParameterizedTest(name = "{0}원 결제 → 수수료 {1}원")
    @CsvSource(
        "10000, 290",
        "9999, 289",   // 289.971 → 289 (버림)
        "1, 0",
        "34482, 999",  // 999.978 → 999
    )
    fun `정책표의 수수료와 정확히 일치한다`(amount: Long, expectedFee: Long) {
        val fee = FeeCalculator.calculate(Money.krw(amount))
        assertThat(fee).isEqualTo(Money.krw(expectedFee))
    }
}
```

실무에서 쓸 수 있는 방법은 세 가지입니다.

- **스펙 테스트를 별도 파일로 두기:** `*SpecTest.kt`는 사람만 고치도록 CODEOWNERS나 에이전트 규칙으로 막습니다.
- **기대값을 다른 모델이 만들게 하기:** 사람이 표를 적기 어렵다면, 구현을 보지 않은 별도 세션이 정책 문서만 보고 기대값을 만들게 하고 사람이 검토합니다.
- **기대값이 바뀔 때는 무조건 사람 리뷰:** AI가 테스트를 통과시키려고 기대값을 고친 diff는 가장 위험한 신호입니다.

## 원칙 2. 예제가 아니라 불변 조건으로 검증한다

예제 테스트는 사람이 떠올린 경우만 확인합니다. AI가 쓴 코드는 사람이 예상하지 못한 경계에서 틀리는 일이 많아서, "어떤 입력이 와도 항상 참이어야 하는 성질"을 정해 두고 무작위 입력으로 두드리는 편이 더 튼튼합니다.

Claude Code를 만든 Boris Cherny도 Lex Fridman 팟캐스트 507회에서 코드를 직접 읽지 않은 지 6개월쯤 됐다고 말하면서, 이제는 "에이전트가 만들어야 할 시스템의 성질이 무엇인지"를 고민한다고 했습니다. 사람이 코드 한 줄 한 줄을 보는 대신 성질을 정하는 쪽으로 역할이 옮겨 간다는 뜻입니다.

결제·정산 코드에서 자주 쓰는 불변 조건은 이런 것들입니다.

- **합계 보존:** 나눈 금액(분할 정산, 할인 배분)의 합은 원래 금액과 같다.
- **취소 한도:** 부분 취소 누적액은 승인액을 넘지 않는다.
- **부호:** 수수료는 0 이상이고 결제금액을 넘지 않는다.
- **상태 전이:** 취소된 거래는 다시 승인 상태로 돌아갈 수 없다.
- **복식 부기:** 한 거래에서 차변과 대변의 합은 같다.

아래는 Kotest의 property test로 분할 배분 함수를 검증하는 예시입니다. 구현을 AI가 쓰더라도, 이 네 가지 조건은 사람이 정합니다.

```kotlin
class AllocationPropertyTest : StringSpec({

    "분할 배분은 합계를 보존하고 각 몫의 차이는 1원 이하다" {
        checkAll(
            Arb.long(0L..100_000_000L),   // 총액(원)
            Arb.int(1..36),               // 나눌 개수
        ) { total, parts ->
            val shares = Allocator.split(Money.krw(total), parts)

            shares.size shouldBe parts
            shares.sumOf { it.amount } shouldBe total          // 합계 보존
            shares.all { it.amount >= 0 } shouldBe true          // 음수 없음
            (shares.maxOf { it.amount } - shares.minOf { it.amount }) shouldBeLessThanOrEqual 1
        }
    }
})
```

불변 조건은 테스트에만 두지 말고 도메인 모델에도 넣어 두면 좋습니다. 예를 들어 `Money`의 `init` 블록에서 음수를 막고, 취소 메서드가 누적 취소액을 스스로 확인하게 하면, AI가 새 호출 경로를 만들어도 조건을 우회하기 어렵습니다.

## 원칙 3. 멱등성과 재시도의 설계는 사람이 정한다

AI가 쓴 결제 API는 단일 요청 테스트는 잘 통과하지만, 같은 요청이 두 번 들어오거나 동시에 들어오는 상황은 자주 놓칩니다. 네트워크 타임아웃 뒤 클라이언트가 재시도하면 이중 승인이 되는 코드는, 리뷰어가 "재시도하면 어떻게 되죠?"라고 묻기 전까지 아무 문제가 없어 보입니다.

그래서 멱등성은 AI에게 "알아서 처리해 달라"고 맡기지 않고, 사람이 먼저 세 가지를 정해 두는 편이 안전합니다.

1. 멱등성 키가 무엇인지 (가맹점 주문번호, 클라이언트가 만든 요청 ID 등)
2. 중복을 어디서 막는지 (애플리케이션 조회가 아니라 DB 유니크 제약이나 락)
3. 중복 요청에 무엇을 돌려줄지 (처음 결과를 다시 돌려줄지, 오류를 낼지)

AI가 자주 쓰는 "먼저 조회하고 없으면 저장" 패턴에서는 동시에 들어온 요청 두 개가 모두 조회를 통과하면 둘 다 저장됩니다. 중복은 데이터베이스가 막게 하고, 코드는 그 결과를 해석만 하게 두는 편이 낫습니다.

```kotlin
@Service
class ApproveService(
    private val requestRepository: PaymentRequestRepository, // (merchant_id, idempotency_key) 유니크
    private val approver: PaymentApprover,
) {
    fun approve(cmd: ApproveCommand): ApproveResult {
        val request = try {
            requestRepository.saveAndFlush(PaymentRequest.pending(cmd))
        } catch (e: DataIntegrityViolationException) {
            // 같은 키가 이미 있다: 새로 승인하지 않고 기존 결과를 돌려준다
            return requestRepository.findByMerchantIdAndIdempotencyKey(cmd.merchantId, cmd.idempotencyKey)!!
                .toResultOrInProgress()
        }
        return approver.approve(request) // 승인 후 상태·결과를 request에 기록
    }
}
```

그리고 이 성질을 테스트로 고정합니다. 같은 멱등성 키로 20개 요청을 동시에 보낸 뒤, 승인 기록이 정확히 한 건이고 모든 응답이 같은 거래를 가리키는지 확인하는 통합 테스트입니다. 이 테스트가 있으면 AI가 나중에 승인 로직을 리팩터링하더라도 이중 승인이 다시 생기면 바로 깨집니다.

외부 승인사 호출도 같은 기준으로 봅니다. 타임아웃은 실패가 아니라 "결과를 모름"이라서, 바로 재승인하지 말고 조회나 망 취소로 상태를 맞추는 흐름이 코드에 있는지 사람이 확인해야 합니다.

## 원칙 4. 규칙은 문서로 쓰고, 지켰는지는 자동으로 검사한다

"금액에 Double 쓰지 말 것" 같은 팀 규칙을 에이전트 지침 파일에 적어 두어도, 세션이 길어지면 에이전트는 자주 잊습니다. 토스뱅크 한 팀이 공개한 [Stylepack 사례](https://toss.tech/article/52631)가 이 문제를 잘 보여 줍니다. `AGENTS.md` 같은 전역 지침은 세션이 길어지면 무시되고, 세부 규칙을 전부 적으면 컨텍스트를 너무 많이 차지했다고 합니다.

그 팀의 답은 "에이전트 루프 안에 피드백 루프를 하나 더 심는 것"이었습니다.

- **파일을 쓴 직후:** hook이 방금 쓴 파일을 정규식으로 검사해 관련 규칙을 최대 2개 다시 알려 줍니다. AI로 관련성을 판단하면 요청마다 약 10초가 늘어서 정규식을 골랐습니다.
- **작업이 끝나기 직전:** `git diff` 전체를 보고 규칙을 최대 4개 다시 확인합니다. 서비스가 인터페이스 대신 구현체에 의존하는 것처럼 파일 두 개를 함께 봐야 보이는 문제를 잡는 안전망입니다.
- **규칙을 키우는 방법:** PR 리뷰에서 반복되는 지적을 찾아 새 규칙으로 만들고, N+1 쿼리처럼 정규식으로 잡기 어려운 것은 상시 컨텍스트로 옮겼습니다.

같은 구조를 Claude Code hook으로 결제 코드에 적용하면 이렇게 됩니다. `.claude/settings.json`에 파일 수정 직후(`PostToolUse`)와 작업 종료(`Stop`) 시점의 검사를 걸어 둡니다.

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": ".claude/hooks/check-money-rules.sh" }]
      }
    ],
    "Stop": [
      {
        "hooks": [{ "type": "command", "command": ".claude/hooks/check-diff-rules.sh" }]
      }
    ]
  }
}
```

검사 스크립트는 단순할수록 좋습니다. 아래는 결제 패키지의 Kotlin 파일에서 금액을 `Double`이나 `Float`로 다루는 코드를 찾아 에이전트에게 돌려보내는 예시입니다. 종료 코드 2로 끝내면 stderr 내용이 에이전트에게 전달됩니다.

```bash
#!/usr/bin/env bash
# .claude/hooks/check-money-rules.sh
file=$(jq -r '.tool_input.file_path // empty')
[[ "$file" == */payment/*.kt ]] || exit 0

if grep -niE '(amount|fee|price|balance)[A-Za-z]*\s*:\s*(Double|Float)' "$file" >&2; then
  echo "규칙 MONEY-01: 금액은 Money(또는 Long/BigDecimal)로 다룹니다. Double/Float는 쓰지 마세요." >&2
  exit 2
fi
```

이런 정규식 검사는 에이전트를 돕는 장치이고, 최종 방어선은 아닙니다. 같은 규칙을 ArchUnit이나 Konsist 같은 아키텍처 테스트로도 작성해 CI에서 다시 막아야, hook을 안 켜 둔 사람이나 다른 도구가 쓴 코드도 걸러집니다.

## 원칙 5. 리뷰는 위험도에 따라 나눈다

모든 PR을 사람이 꼼꼼히 읽는 방식은 AI 코드가 늘어날수록 버티지 못합니다. 앞의 DX 수치처럼 리뷰 대기만 길어지고, 길어진 대기는 대충 승인으로 이어지기 쉽습니다.

Boris Cherny는 같은 팟캐스트에서 Claude Code 팀의 코드 리뷰가 이제 완전히 자동화됐다고 했습니다. 한 Claude가 코드를 리뷰하고, 다른 Claude가 보안을, 또 다른 Claude가 개인정보 문제를 검사하는 식입니다. 다만 개발 도구를 만드는 팀과 금융 규제를 받는 결제 팀은 사정이 다르므로, 여기서 가져올 것은 "전부 자동화"가 아니라 "관점별로 독립된 검사자를 둔다"는 구조입니다.

결제 코드라면 변경 범위에 따라 리뷰 방식을 나누는 편이 현실적입니다.

| 변경 범위 | 예시 | 리뷰 방식 |
| --- | --- | --- |
| 돈의 흐름을 바꾸는 코드 | 금액 계산, 승인·취소 상태 전이, 정산, 재시도 | 자동 검사 후 도메인을 아는 사람이 직접 읽고 승인 |
| 돈을 다루지 않는 서비스 코드 | 조회 API, 관리자 화면, 로깅 | 별도 모델의 코드·보안 리뷰 후 사람은 요약과 경고만 확인 |
| 동작이 바뀌지 않는 변경 | 이름 변경, 포맷, 기존 기대값을 바꾸지 않는 테스트 보강 | 자동 검사 통과 시 병합 |

몇 가지 주의점이 있습니다.

- **분류도 자동으로:** 경로(`payment/`, `settlement/`)나 어노테이션으로 위험 등급을 정하고, CODEOWNERS와 브랜치 보호 규칙으로 강제합니다. 작성자가 스스로 등급을 고르게 하면 안 됩니다.
- **리뷰하는 모델은 쓴 모델과 떼어 놓기:** 같은 세션이 자기 코드를 리뷰하면 같은 사각지대를 공유합니다. 리뷰 세션에는 요구사항과 diff만 주고 작성 과정의 대화는 주지 않습니다.
- **사람이 볼 것을 좁히기:** 사람은 모든 줄을 읽기보다 기대값과 불변 조건이 바뀌었는지, 트랜잭션 경계와 외부 호출 순서가 맞는지에 집중합니다.

## 정리: AI가 쓴 결제 코드를 병합하기 전 체크리스트

AI가 코드를 쓰는 시대에 사람의 일은 코드를 쓰는 것에서 "무엇이 맞는가"를 정하는 것으로 옮겨 갑니다. 결제 코드라면 병합 전에 아래 항목을 확인합니다.

- [ ] 금액 계산의 기대값이 사람이 정책 문서에서 옮긴 스펙 테스트에 있고, 이번 diff가 그 기대값을 고치지 않았다
- [ ] 합계 보존, 취소 한도, 상태 전이 같은 불변 조건을 property test가 검증한다
- [ ] 멱등성 키와 중복 차단 위치(DB 제약 또는 락)가 정해져 있고, 동시 요청 테스트가 통과한다
- [ ] 외부 호출 타임아웃을 실패가 아니라 "결과 모름"으로 다룬다
- [ ] 금액 타입, 반올림, 트랜잭션 경계 같은 팀 규칙을 hook과 CI의 아키텍처 테스트가 둘 다 확인한다
- [ ] 코드를 쓴 세션과 분리된 모델이 코드·보안 리뷰를 했다
- [ ] 돈의 흐름을 바꾸는 변경이면 도메인을 아는 사람이 직접 읽고 승인했다

이 글의 코드 예시는 설명을 위해 단순화한 것이고, 실제 시스템에서는 각 팀의 정책과 규제 요건에 맞게 바꿔야 합니다.

## 출처

- [DX, Code review is the new bottleneck in AI-assisted engineering](https://getdx.com/blog/code-review-bottleneck/): AI 작성 비중별 첫 리뷰 대기 시간
- [QualityLogic, State of AI in QA newsletter (December 2026)](https://www.qualitylogic.com/knowledge-center/state-of-ai-qa-newsletter-december-2026/): Sonar 설문 수치 인용, 코드와 테스트를 같은 모델이 쓸 때의 위험
- [Sonar, 2027 Developer Survey Report 보도자료](https://www.sonarsource.com/company/press-releases/sonar-releases-2027-developer-survey-report/): 위 뉴스레터가 인용한 원문(직접 열람하지 못함)
- [토스테크, 토스뱅크 Stylepack 사례](https://toss.tech/article/52631): 토스뱅크 규칙 주입 사례
- [slexn, 2026 AI 코딩 개발 트렌드](https://www.slexn.com/2026-five-ai-coding-development-trends/): 병목이 리뷰·검증으로 이동
- [Lex Fridman Podcast #507 transcript](https://lexfridman.com/boris-cherny-katelyn-lesse-transcript): Boris Cherny의 리뷰 자동화와 시스템 성질 이야기
