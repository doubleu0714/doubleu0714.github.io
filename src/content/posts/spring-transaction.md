---
title: "계산서 한 장으로 묶는 일, 스프링 트랜잭션"
description: "트랜잭션 전이 레벨과 격리 수준, 스프링 트랜잭션 이벤트와 리스너 구현 방식, 코루틴·리액티브 환경에서의 주의점, 스프링 없이 트랜잭션을 거는 방법을 식당 계산서 비유와 실험 결과로 설명합니다."
pubDatetime: 2026-12-06T12:00:00+09:00
tags:
  - 개발
  - Spring
  - 트랜잭션
---

주문을 저장하고, 재고를 줄이고, 포인트를 적립하는 코드가 있다고 해 봅시다. 세 작업 중 두 번째에서 오류가 나면 어떻게 될까요? 주문은 들어갔는데 재고는 그대로이고 포인트도 없는, **앞뒤가 맞지 않는 데이터**가 남습니다. 이런 일을 막기 위해 여러 작업을 "전부 성공하거나 전부 없던 일로" 묶는 것이 트랜잭션입니다.

스프링에서는 메서드에 `@Transactional`만 붙이면 트랜잭션이 걸리기 때문에 쉬워 보입니다. 하지만 트랜잭션 안에서 다른 트랜잭션 메서드를 부르거나, 커밋 뒤에 이벤트를 처리하거나, 코루틴으로 스레드를 옮기는 순간 예상과 다른 일이 벌어집니다. 이 글에서는 **전이 레벨, 격리 수준, 트랜잭션 이벤트, 논블로킹 환경의 함정, 스프링 없이 트랜잭션을 거는 방법**까지 차례로 다룹니다. 글에 실린 실험 결과는 모두 PostgreSQL 위에서 직접 확인한 것입니다.

## 왜 트랜잭션을 쓸까?

**1. 왜 트랜잭션을 쓰나요?**
여러 개의 DB 작업을 **하나의 단위**로 묶어서, 전부 반영되거나 하나도 반영되지 않게 하기 위해서입니다.

**2. 왜 하나의 단위로 묶어야 하나요?**
작업 도중에 오류가 나거나 서버가 꺼질 수 있기 때문입니다. 일부만 반영된 상태로 끝나면 주문과 재고, 결제와 포인트처럼 서로 맞아야 하는 데이터가 어긋나고, 이를 사람이 찾아서 고쳐야 합니다. 동시에 여러 요청이 같은 데이터를 고칠 때 서로의 중간 상태를 보지 않게 하는 것도 트랜잭션의 역할입니다.

**3. 스프링의 트랜잭션 관리가 없던 시절에는 어떻게 했나요?**
JDBC 코드에서 직접 `connection.autoCommit = false`로 자동 커밋을 끄고, 작업이 끝나면 `commit()`, 예외가 나면 `rollback()`, 마지막에 `close()`를 호출했습니다. 이 코드를 트랜잭션이 필요한 메서드마다 반복해서 썼습니다.

**4. 그 방식의 한계는 무엇이었나요?**
세 가지가 있었습니다. 첫째, **트랜잭션 처리 코드가 비즈니스 로직 사이에 섞였습니다.** 둘째, 여러 메서드가 같은 트랜잭션에 참여하려면 **같은 `Connection` 객체를 파라미터로 계속 넘겨야** 했습니다. 셋째, JDBC, JPA, JTA처럼 **데이터 접근 기술마다 트랜잭션 API가 달라서** 기술을 바꾸면 트랜잭션 코드도 모두 바꿔야 했습니다.

**5. 스프링은 이 한계를 어떻게 극복했나요?**
`PlatformTransactionManager`라는 **공통 인터페이스로 기술별 차이를 감추고**, `@Transactional`로 **트랜잭션의 경계를 선언만 하게** 했습니다. 시작한 트랜잭션은 현재 스레드에 묶어 두어 파라미터 없이도 같은 트랜잭션을 이어 쓰게 했고, 트랜잭션 메서드끼리 서로 부를 때의 규칙(전이 레벨)도 선언으로 정하게 했습니다.

> 🎯 **사용하는 이유:** 여러 DB 작업을 **All or Nothing**(전부 반영하거나 하나도 반영하지 않음)으로 묶어, 오류나 동시 요청 속에서도 데이터의 앞뒤가 맞게 유지되도록 하기 위해서입니다.
>
> 🎯 **극복한 문제:** 메서드마다 commit/rollback 코드를 반복하고 `Connection`을 파라미터로 넘기며 기술별 API에 묶이던 문제를, 공통 추상화와 선언적 경계(`@Transactional`)로 해결했습니다.

## 기본 개념: 계산서 한 장

> 🍳 **비유: 테이블마다 붙는 계산서**
>
> 식당에서 한 테이블이 주문하는 음식은 모두 **계산서 한 장**에 적힙니다. 손님이 나갈 때 계산서를 한꺼번에 결제하면 그 주문들이 확정되고, 중간에 손님이 "다 취소할게요" 하면 계산서에 적힌 것이 통째로 없던 일이 됩니다. 계산서를 반만 결제하는 일은 없습니다.
>
> 계산서를 열고 닫는 일은 **계산대 매니저**가 맡습니다. 직원들은 "이 일은 계산서에 올려 주세요"라고 말만 하면 됩니다.

| 용어 | 식당 비유 | 설명 |
| --- | --- | --- |
| 트랜잭션 | 계산서 한 장 | 하나로 묶인 DB 작업의 단위입니다 |
| 커밋(commit) | 계산 완료 | 묶인 작업을 DB에 확정합니다 |
| 롤백(rollback) | 계산서 통째로 취소 | 묶인 작업을 모두 없던 일로 되돌립니다 |
| 트랜잭션 매니저 | 계산대 매니저 | 트랜잭션을 시작하고 커밋·롤백합니다 (`PlatformTransactionManager`) |
| `@Transactional` | "계산서에 올려 주세요" | 이 메서드를 트랜잭션 안에서 실행하라는 선언입니다 |
| 전이 레벨 | 추가 주문을 어느 계산서에 붙일지 정하는 규칙 | 트랜잭션 메서드가 다른 트랜잭션 메서드를 부를 때의 규칙입니다 |
| 격리 수준 | 다른 테이블의 미확정 주문을 얼마나 볼 수 있는지 | 동시에 실행되는 트랜잭션끼리 서로를 얼마나 볼지 정합니다 |

### 트랜잭션을 다루는 방식 비교

| 방식 | 하는 일 | 비유 | 장점 | 단점 |
| --- | --- | --- | --- | --- |
| JDBC 직접 사용 | `autoCommit`, `commit`, `rollback`을 직접 호출 | 직원이 직접 계산서를 열고 닫음 | 스프링이 필요 없음 | 반복 코드, `Connection`을 넘겨야 함 |
| `TransactionTemplate` | 람다 블록을 트랜잭션으로 감쌈 | 매니저에게 "이 블록만 계산서에 올려 주세요" | 경계가 코드에 명확히 보임 | 코드 안에 트랜잭션 호출이 남음 |
| `@Transactional` | 메서드 단위로 선언 | 메뉴판에 "계산서 필요" 표시 | 로직과 트랜잭션 코드가 분리됨 | 프록시를 거쳐야만 동작함 |

### `@Transactional`이 동작하는 순서

1. 스프링은 `@Transactional`이 붙은 빈을 **프록시**(대리 객체)로 감쌉니다. 다른 빈이 이 메서드를 부르면 프록시가 먼저 받습니다.
2. 프록시는 트랜잭션 매니저에게 트랜잭션을 요청합니다. 매니저는 전이 레벨을 보고 **새로 시작할지, 기존 것에 참여할지** 정합니다.
3. 새로 시작하면 DB 연결을 얻어 자동 커밋을 끄고, 그 연결을 **현재 스레드에 묶어 둡니다**(`ThreadLocal`). 같은 스레드에서 실행되는 `JdbcTemplate`이나 JPA는 이 연결을 꺼내 씁니다.
4. 메서드가 정상 종료되면 커밋, `RuntimeException`이나 `Error`가 나면 롤백합니다.
5. 커밋·롤백 전후로 등록된 콜백(트랜잭션 이벤트 리스너 등)을 실행하고, 스레드에 묶었던 연결을 풀어 줍니다.

🍳 3번이 이 글 후반부의 핵심입니다. 계산서는 **그 일을 맡은 직원의 앞치마 주머니**에 들어 있습니다. 다른 직원에게 일을 넘기면 그 직원의 주머니에는 계산서가 없습니다.

> 💡 같은 클래스 안에서 `this.otherMethod()`로 부르면 프록시를 거치지 않으므로 `otherMethod`의 `@Transactional` 설정이 적용되지 않습니다. 아래 예제에서 바깥 서비스와 안쪽 서비스를 다른 빈으로 나눈 이유입니다.

## 실전 준비물

이제부터는 개발자를 위한 실전 코드입니다. Spring Boot 4.2.0(Spring Framework 7.1.0), Kotlin 2.4.21, JDK 21, PostgreSQL 17 기준입니다.

```kotlin
// build.gradle.kts
plugins {
    kotlin("jvm") version "2.4.21"
    kotlin("plugin.spring") version "2.4.21"
    id("org.springframework.boot") version "4.2.0"
    id("io.spring.dependency-management") version "1.1.7"
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-jdbc")
    implementation("org.jetbrains.kotlin:kotlin-reflect")
    runtimeOnly("org.postgresql:postgresql")
}
```

`kotlin("plugin.spring")`은 꼭 넣어야 합니다. Kotlin 클래스는 기본이 `final`이라 스프링이 프록시를 만들 수 없는데, 이 플러그인이 `@Service`, `@Component` 같은 애노테이션이 붙은 클래스를 자동으로 `open`으로 만들어 줍니다.

뒤에 나오는 JPA 예제에는 `spring-boot-starter-data-jpa`가, 코루틴 예제에는 `kotlinx-coroutines-core`가 더 필요합니다. R2DBC에 필요한 의존성은 해당 절에서 따로 적습니다.

## 전이 레벨 (Propagation)

> 🍳 **비유: 추가 주문은 어느 계산서에?**
>
> 이미 계산서가 열린 테이블에서 추가 주문이 들어오면 매니저는 정해야 합니다. 원래 계산서에 붙일지, 따로 끊을지, 계산서가 없으면 아예 받지 않을지요. 이 규칙이 전이 레벨입니다. "계산서가 이미 열려 있을 때"와 "열려 있지 않을 때" 각각 어떻게 할지를 정합니다.

| 전이 레벨 | 트랜잭션이 없을 때 | 트랜잭션이 있을 때 | 비유 |
| --- | --- | --- | --- |
| `REQUIRED` (기본값) | 새로 시작 | 기존 것에 참여 | 열린 계산서에 그대로 붙임 |
| `REQUIRES_NEW` | 새로 시작 | 기존 것을 잠시 멈추고 **새로 시작** | 포장 주문은 별도 계산서로 |
| `NESTED` | 새로 시작 | 기존 것 안에 **세이브포인트**를 만들고 실행 | 같은 계산서에 "여기부터 추가분" 줄을 그음 |
| `SUPPORTS` | 트랜잭션 없이 실행 | 기존 것에 참여 | 계산서가 있으면 붙이고, 없으면 그냥 |
| `NOT_SUPPORTED` | 트랜잭션 없이 실행 | 기존 것을 잠시 멈추고 **트랜잭션 없이** 실행 | 계산서를 잠시 치워 두고 처리 |
| `MANDATORY` | **예외** | 기존 것에 참여 | 계산서 없는 주문은 받지 않음 |
| `NEVER` | 트랜잭션 없이 실행 | **예외** | 계산서가 있으면 받지 않음 |

세이브포인트는 트랜잭션 중간에 찍어 두는 "되돌아갈 지점"입니다. 트랜잭션 전체가 아니라 그 지점 이후의 작업만 롤백할 수 있습니다.

표만 봐서는 차이가 잘 와닿지 않는 세 가지(`REQUIRED`, `REQUIRES_NEW`, `NESTED`)를 그림으로 보겠습니다. 각 줄에서 **실패가 어디서 나고, 결과적으로 무엇이 남는지** 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 400" role="img" aria-label="세 가지 전이 레벨 비교. REQUIRED는 바깥과 안쪽이 계산서 한 장을 공유해서 안쪽이 실패하면 둘 다 취소됩니다. REQUIRES_NEW는 계산서가 두 장이라 안쪽이 먼저 확정되고, 바깥이 실패해도 안쪽 기록은 남습니다. NESTED는 같은 계산서에 세이브포인트를 그어 안쪽이 실패하면 그 아래만 지우고 바깥은 확정됩니다.">
<text class="dg-title" x="8" y="20">① REQUIRED: 열린 계산서에 그대로 붙입니다</text>
<rect class="dg-sep" x="16" y="34" width="400" height="60" rx="8" fill="none"/>
<text class="dg-label" x="24" y="112">계산서 1장</text>
<rect class="dg-surface" x="28" y="44" width="180" height="40" rx="6"/><text class="dg-center" x="118" y="64">바깥: 주문 저장</text>
<rect class="dg-surface" x="224" y="44" width="180" height="40" rx="6"/><text class="dg-center" x="314" y="64">안쪽: 포인트 적립</text>
<rect class="dg-surface" x="440" y="44" width="184" height="40" rx="6"/><text class="dg-center dg-label" x="532" y="64">결과는?</text>
<g class="dg-on dg-on-25"><rect class="dg-bad" x="224" y="44" width="180" height="40" rx="6"/><text class="dg-center dg-bad-text" x="314" y="64">✗ 안쪽 실패</text></g>
<g class="dg-on dg-on-45"><rect class="dg-cancel" x="28" y="44" width="180" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="118" y="64">롤백 표시가 붙음</text></g>
<g class="dg-on dg-on-65"><rect class="dg-bad" x="440" y="44" width="184" height="40" rx="6"/><text class="dg-center dg-bad-text" x="532" y="64">✗ 둘 다 취소</text></g>
<line class="dg-sep" x1="0" y1="128" x2="640" y2="128"/>
<text class="dg-title" x="8" y="156">② REQUIRES_NEW: 별도 계산서를 새로 끊습니다</text>
<rect class="dg-sep" x="16" y="170" width="196" height="60" rx="8" fill="none"/>
<rect class="dg-sep" x="220" y="170" width="196" height="60" rx="8" fill="none"/>
<text class="dg-label" x="24" y="248">계산서 A</text>
<text class="dg-label" x="228" y="248">계산서 B</text>
<rect class="dg-surface" x="24" y="180" width="180" height="40" rx="6"/><text class="dg-center" x="114" y="200">바깥: 주문 저장</text>
<rect class="dg-surface" x="228" y="180" width="180" height="40" rx="6"/><text class="dg-center" x="318" y="200">안쪽: 결제 기록</text>
<rect class="dg-surface" x="440" y="180" width="184" height="40" rx="6"/><text class="dg-center dg-label" x="532" y="200">결과는?</text>
<g class="dg-on dg-on-25"><rect class="dg-b" x="228" y="180" width="180" height="40" rx="6"/><text class="dg-center dg-b-text" x="318" y="200">✓ 안쪽 먼저 확정</text></g>
<g class="dg-on dg-on-45"><rect class="dg-bad" x="24" y="180" width="180" height="40" rx="6"/><text class="dg-center dg-bad-text" x="114" y="200">✗ 바깥 실패</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="440" y="180" width="184" height="40" rx="6"/><text class="dg-center dg-b-text" x="532" y="200">안쪽 기록만 남음</text></g>
<line class="dg-sep" x1="0" y1="264" x2="640" y2="264"/>
<text class="dg-title" x="8" y="292">③ NESTED: 같은 계산서에 "여기부터" 줄을 긋습니다</text>
<rect class="dg-sep" x="16" y="306" width="400" height="60" rx="8" fill="none"/>
<line class="dg-axis" x1="216" y1="300" x2="216" y2="372"/>
<text class="dg-label" x="24" y="384">계산서 1장</text>
<text class="dg-label" x="222" y="384">↑ 세이브포인트</text>
<rect class="dg-surface" x="28" y="316" width="180" height="40" rx="6"/><text class="dg-center" x="118" y="336">바깥: 주문 저장</text>
<rect class="dg-surface" x="224" y="316" width="180" height="40" rx="6"/><text class="dg-center" x="314" y="336">안쪽: 쿠폰 사용</text>
<rect class="dg-surface" x="440" y="316" width="184" height="40" rx="6"/><text class="dg-center dg-label" x="532" y="336">결과는?</text>
<g class="dg-on dg-on-25"><rect class="dg-bad" x="224" y="316" width="180" height="40" rx="6"/><text class="dg-center dg-bad-text" x="314" y="336">✗ 안쪽 실패</text></g>
<g class="dg-on dg-on-45"><rect class="dg-cancel" x="224" y="316" width="180" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="314" y="336">줄 아래만 지움</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="440" y="316" width="184" height="40" rx="6"/><text class="dg-center dg-b-text" x="532" y="336">✓ 바깥은 확정</text></g>
</svg>
<figcaption>그림 1. 같은 "안쪽 작업"이라도 전이 레벨에 따라 실패의 영향 범위가 달라집니다.</figcaption>
</figure>

### 기본 사용

```kotlin
@Service
class PointService(private val jdbc: JdbcTemplate) {
    @Transactional                                          // REQUIRED
    fun earn(orderId: Long) {
        jdbc.update("insert into point_log(order_id) values (?)", orderId)
        throw RuntimeException("포인트 서버 오류")
    }
}

@Service
class OrderService(private val jdbc: JdbcTemplate, private val pointService: PointService) {
    @Transactional
    fun order(orderId: Long) {
        jdbc.update("insert into orders(id) values (?)", orderId)
        try {
            pointService.earn(orderId)
        } catch (e: RuntimeException) {
            // 포인트 실패는 무시하고 주문은 살리고 싶었지만...
        }
    }
}
```

`order()`를 실행하면 예외를 잡았는데도 마지막에 다음 예외가 나고 **주문까지 모두 롤백됩니다.**

```text
UnexpectedRollbackException: Transaction rolled back because it has been marked as rollback-only
```

`earn()`은 `REQUIRED`라 바깥 트랜잭션에 참여했습니다. 참여한 쪽에서 예외가 나가면 스프링은 **공유하는 트랜잭션 전체에 "롤백 전용" 표시**를 붙입니다. 바깥에서 예외를 삼켜도 이 표시는 지워지지 않아서, 커밋하려는 순간 롤백하고 예외를 던집니다. 그림 1의 ①번입니다.

포인트 실패와 상관없이 주문을 살리고 싶다면, 바깥에서 예외를 잡는 코드는 그대로 두고 안쪽을 `NESTED`나 `REQUIRES_NEW`로 바꿉니다.

```kotlin
@Transactional(propagation = Propagation.NESTED)          // 세이브포인트까지만 롤백
fun earn(orderId: Long) { ... }

@Transactional(propagation = Propagation.REQUIRES_NEW)    // 별도 트랜잭션으로 실행
fun writePaymentLog(orderId: Long) { ... }
```

| 실험 (바깥은 `REQUIRED`) | 결과 |
| --- | --- |
| 안쪽 `REQUIRED` 실패, 바깥에서 예외를 잡음 | `UnexpectedRollbackException`, **주문·포인트 모두 없음** |
| 안쪽 `NESTED` 실패, 바깥에서 예외를 잡음 | 주문만 남음 |
| 안쪽 `REQUIRES_NEW` 성공 후 바깥 실패 | 안쪽 기록만 남음 |
| 트랜잭션 없이 `MANDATORY` 호출 | `IllegalTransactionStateException: No existing transaction found ...` |
| 트랜잭션 안에서 `NEVER` 호출 | `IllegalTransactionStateException: Existing transaction found ...` |
| 트랜잭션 안에서 `SUPPORTS` / `NOT_SUPPORTED` 호출 | 트랜잭션 활성 여부 `true` / `false` |

### 어떤 전이 레벨을 언제 쓸까

| 상황 | 추천 | 이유 |
| --- | --- | --- |
| 대부분의 서비스 메서드 | `REQUIRED` | 호출한 쪽과 운명을 같이하는 것이 자연스럽습니다 |
| 바깥이 실패해도 꼭 남아야 하는 기록(감사 로그, 실패 이력) | `REQUIRES_NEW` | 바깥 롤백과 무관하게 먼저 커밋됩니다 |
| 일부 단계만 실패를 허용하고 나머지는 같이 커밋 | `NESTED` | 세이브포인트까지만 되돌립니다 |
| 반드시 상위 트랜잭션 안에서만 불려야 하는 메서드 | `MANDATORY` | 실수로 트랜잭션 없이 부르면 바로 알 수 있습니다 |

> 💡 `REQUIRES_NEW`는 바깥 트랜잭션의 DB 연결을 붙잡은 채로 **연결을 하나 더** 가져옵니다. 커넥션 풀 크기를 1로 줄여 실험하면 `CannotCreateTransactionException: Could not open JDBC Connection for transaction`이 납니다. 요청이 몰리면 풀이 바닥나 서로 기다리는 상황이 생길 수 있으니 남용하지 마세요.

> 💡 `NESTED`는 트랜잭션 매니저와 DB가 세이브포인트를 지원해야 합니다. 이 글의 실험은 `JdbcTemplate` + `DataSourceTransactionManager`(Boot에서는 `JdbcTransactionManager`) 환경에서 했습니다.

## 격리 수준 (Isolation)

> 🍳 **비유: 주방의 공용 재고판**
>
> 주방 벽에는 모든 테이블이 함께 보는 **재고판**이 있습니다. 여러 테이블의 주문이 동시에 들어오면, 각 테이블 담당 직원은 재고판을 보고 고칩니다. 문제는 다른 테이블의 **아직 계산 안 된 변경**을 볼 것인지, 내가 일하는 동안 남이 바꾼 값을 볼 것인지입니다. 너무 많이 보면 엉키고, 너무 막으면 모두가 줄을 서야 합니다. 그 사이 어디쯤에 설지 정하는 것이 격리 수준입니다.

먼저 격리가 부족할 때 생기는 현상입니다.

| 현상 | 설명 | 비유 |
| --- | --- | --- |
| Dirty Read | 다른 트랜잭션이 **아직 커밋하지 않은** 값을 읽음 | 계산 안 된 옆 테이블의 재고 차감을 보고 판단 |
| Non-Repeatable Read | 같은 행을 두 번 읽었는데 그 사이 다른 트랜잭션의 커밋으로 **값이 바뀜** | 재고를 다시 봤더니 숫자가 달라져 있음 |
| Phantom Read | 같은 조건으로 두 번 셌는데 그 사이 **행이 새로 생김** | 주문 수를 다시 셌더니 한 줄이 늘어 있음 |
| Lost Update | 두 트랜잭션이 같은 값을 읽고 각자 고쳐 써서 **한쪽 변경이 사라짐** | 두 직원이 재고 10을 보고 각자 9로 적음 |

표준 SQL이 정한 네 가지 격리 수준과, 스프링에서 지정하는 방법입니다.

| 격리 수준 (`Isolation.*`) | 막아 주는 현상 (표준 기준) | 비유 |
| --- | --- | --- |
| `READ_UNCOMMITTED` | 없음 | 남의 미확정 변경까지 다 보임 |
| `READ_COMMITTED` | Dirty Read | 계산 끝난 변경만 보임 |
| `REPEATABLE_READ` | + Non-Repeatable Read | 내가 처음 본 재고판 사진을 계속 봄 |
| `SERIALIZABLE` | + Phantom Read | 테이블들이 한 줄로 서서 차례로 주문하는 것처럼 보이게 함 |
| `DEFAULT` (스프링 기본값) | DB 기본값을 따름 | 식당 원래 규칙대로 |

실제 동작은 DB마다 다릅니다. 직접 확인해 보니 기본값은 **PostgreSQL 17이 `read committed`, MySQL 8.4가 `REPEATABLE-READ`였습니다.** 아래는 PostgreSQL 17에서 두 트랜잭션을 동시에 돌려 본 결과입니다.

| 실험 (PostgreSQL 17) | 결과 |
| --- | --- |
| `READ_UNCOMMITTED`로 남의 미커밋 값(10 → 5) 읽기 | **10**을 읽음 (Dirty Read가 일어나지 않음) |
| `READ_COMMITTED`에서 같은 행 두 번 읽기 | 10 → 5 (Non-Repeatable Read 발생) |
| `REPEATABLE_READ`에서 같은 행 두 번 읽기 | 10 → 10 |
| `READ_COMMITTED`에서 두 번 세기 | 0 → 1 (Phantom Read 발생) |
| `REPEATABLE_READ`에서 두 번 세기 | 0 → 0 (표준과 달리 Phantom도 막음) |
| 두 트랜잭션이 동시에 재고 10을 읽고 `읽은 값 - 1`로 쓰기 | 아래 그림 2 참고 |

PostgreSQL은 `READ_UNCOMMITTED`를 요청해도 `READ_COMMITTED`처럼 동작하고, `REPEATABLE_READ`에서도 Phantom을 막았습니다. **표준 표만 믿지 말고 사용하는 DB의 문서를 확인해야 하는 이유**입니다.

가장 실무적인 문제인 Lost Update를 그림으로 보겠습니다. 두 계산서가 동시에 재고 10을 읽고, 각자 9로 씁니다. 기대하는 최종 재고는 8입니다.

<figure class="dg">
<svg viewBox="0 0 640 280" role="img" aria-label="Lost Update 타임라인. 계산서 A와 B가 동시에 재고 10을 읽습니다. A가 9로 쓰고 커밋하는 동안 B는 기다렸다가 9로 씁니다. READ COMMITTED에서는 최종 재고가 9가 되어 차감 한 번이 사라지고, REPEATABLE READ 이상에서는 B가 직렬화 오류로 실패해 다시 시도해야 합니다.">
<text class="dg-title" x="8" y="20">두 직원이 같은 재고판을 동시에 고치면</text>
<text class="dg-strong" x="16" y="62">계산서 A</text>
<text class="dg-strong" x="16" y="122">계산서 B</text>
<line class="dg-sep" x1="110" y1="88" x2="624" y2="88"/>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="110" y="44" width="150" height="36" rx="6"/><text class="dg-center" x="185" y="62">재고 10 읽음</text></g>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="110" y="104" width="150" height="36" rx="6"/><text class="dg-center" x="185" y="122">재고 10 읽음</text></g>
<g class="dg-on dg-on-35"><rect class="dg-a" x="272" y="44" width="170" height="36" rx="6"/><text class="dg-center dg-a-text" x="357" y="62">9로 쓰고 커밋</text></g>
<g class="dg-on dg-on-35"><rect class="dg-idle" x="272" y="104" width="170" height="36" rx="6"/><text class="dg-center dg-idle-text" x="357" y="122">A 커밋까지 대기</text></g>
<g class="dg-on dg-on-45"><rect class="dg-surface" x="454" y="104" width="170" height="36" rx="6"/><text class="dg-center" x="539" y="122">9로 쓰기</text></g>
<line class="dg-axis" x1="110" y1="158" x2="624" y2="158"/>
<text class="dg-label" x="580" y="176">시간 →</text>
<text class="dg-label" x="16" y="204">READ COMMITTED (PostgreSQL 기본값)</text>
<text class="dg-label" x="328" y="204">REPEATABLE READ · SERIALIZABLE</text>
<rect class="dg-surface" x="16" y="214" width="296" height="44" rx="6"/>
<rect class="dg-surface" x="328" y="214" width="296" height="44" rx="6"/>
<g class="dg-on dg-on-55"><rect class="dg-bad" x="16" y="214" width="296" height="44" rx="6"/><text class="dg-center dg-bad-text" x="164" y="236">✗ 최종 9: 차감 한 번이 사라짐</text></g>
<g class="dg-on dg-on-75"><rect class="dg-b" x="328" y="214" width="296" height="44" rx="6"/><text class="dg-center dg-b-text" x="476" y="236">B는 오류 → 다시 시도해야 함</text></g>
</svg>
<figcaption>그림 2. 격리 수준을 올리면 사라지던 변경이 "오류"로 바뀌어 드러납니다. 저절로 8이 되지는 않습니다.</figcaption>
</figure>

실험 결과도 그림과 같았습니다. `READ_COMMITTED`에서는 오류 없이 최종 재고가 9가 됐고, `REPEATABLE_READ`와 `SERIALIZABLE`에서는 B가 `CannotAcquireLockException`(`could not serialize access due to concurrent update`)으로 실패해 역시 9가 남았습니다. 격리 수준을 올리면 **조용히 사라지던 변경이 눈에 보이는 실패로 바뀔 뿐**이고, 재시도는 애플리케이션이 해야 합니다. 재고처럼 단순한 차감이라면 `update stock set qty = qty - 1`처럼 DB 안에서 계산하거나 `select ... for update`로 잠그는 편이 더 간단합니다.

### 지정 방법과 함정

```kotlin
@Transactional(isolation = Isolation.REPEATABLE_READ)
fun settle() { ... }
```

여기서 자주 하는 실수가 있습니다. **격리 수준은 트랜잭션을 새로 시작할 때만 적용됩니다.** 이미 열린 트랜잭션에 `REQUIRED`로 참여하는 메서드에 `SERIALIZABLE`을 붙여도 무시됩니다.

```kotlin
@Service
class Inner(private val jdbc: JdbcTemplate) {
    @Transactional(isolation = Isolation.SERIALIZABLE)
    fun report(): String = jdbc.queryForObject("show transaction_isolation", String::class.java)!!
}
```

| 실험 | DB가 알려 준 격리 수준 |
| --- | --- |
| `Inner.report()`를 직접 호출 (새 트랜잭션) | `serializable` |
| 기본 설정 `@Transactional` 메서드 안에서 호출 (참여) | `read committed` (무시됨, 예외도 없음) |

> 💡 참여할 때 설정이 다르면 예외를 내게 하려면 트랜잭션 매니저의 `isValidateExistingTransaction`을 `true`로 설정합니다. 격리 수준과 마찬가지로 `readOnly`, `timeout`도 참여하는 쪽에서는 효과가 없습니다.

## 트랜잭션 이벤트

> 🍳 **비유: 계산이 끝나면 영수증 문자 보내기**
>
> 주문이 들어오자마자 "결제 완료" 문자를 보내면 곤란합니다. 손님이 계산 직전에 취소할 수도 있으니까요. 그래서 직원은 문자 발송을 **메모지에 적어 계산대에 붙여 두고**, 매니저는 계산이 끝난 뒤 메모지를 보고 문자를 보냅니다. 계산이 취소되면 대신 "취소 안내" 메모만 처리합니다.

스프링의 트랜잭션 이벤트가 바로 이 메모지입니다. 트랜잭션 안에서 `publishEvent()`로 이벤트를 발행하면, `@TransactionalEventListener`로 만든 리스너가 **바로 실행되지 않고 현재 트랜잭션에 예약**됩니다. 그리고 트랜잭션이 정한 단계에 도달했을 때 실행됩니다. 일반 `@EventListener`는 예약 없이 발행하는 순간 바로 실행됩니다.

| 단계 (`TransactionPhase`) | 실행 시점 | 비유 | 주로 쓰는 곳 |
| --- | --- | --- | --- |
| `BEFORE_COMMIT` | 커밋 직전, **아직 트랜잭션 안** | 결제 직전 마지막 확인 | 같은 트랜잭션에 묶어야 하는 검증·추가 저장 |
| `AFTER_COMMIT` (기본값) | 커밋 성공 후 | 영수증 문자 발송 | 알림, 메시지 발행, 캐시 갱신 |
| `AFTER_ROLLBACK` | 롤백 후 | 취소 안내 문자 | 실패 기록, 보상 처리 |
| `AFTER_COMPLETION` | 커밋이든 롤백이든 끝난 뒤 | 테이블 정리 | 자원 정리, 공통 후처리 |

아래 그림에서 `publishEvent()` 순간에는 리스너가 예약만 되고, 실제 실행은 트랜잭션의 결과를 따라간다는 점을 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 300" role="img" aria-label="트랜잭션 이벤트 단계. 커밋되는 경우 작업과 이벤트 발행 후 리스너가 예약되고, BEFORE_COMMIT 리스너, 커밋 순으로 진행된 뒤 AFTER_COMMIT과 AFTER_COMPLETION 리스너가 실행됩니다(둘 사이의 순서는 정해져 있지 않습니다). 롤백되는 경우 예외 후 롤백되고 AFTER_ROLLBACK과 AFTER_COMPLETION 리스너만 실행되며 BEFORE_COMMIT과 AFTER_COMMIT은 실행되지 않습니다.">
<text class="dg-title" x="8" y="20">① 커밋되는 경우</text>
<path class="dg-line" d="M156,56 H176"/>
<path class="dg-line" d="M316,56 H336"/>
<path class="dg-line" d="M456,56 H476"/>
<rect class="dg-surface" x="16" y="34" width="140" height="44" rx="6"/><text class="dg-center" x="86" y="56">작업 + 이벤트 발행</text>
<rect class="dg-surface" x="176" y="34" width="140" height="44" rx="6"/><text class="dg-center" x="246" y="56">BEFORE_COMMIT</text>
<rect class="dg-surface" x="336" y="34" width="120" height="44" rx="6"/><text class="dg-center" x="396" y="56">커밋</text>
<rect class="dg-surface" x="476" y="34" width="148" height="44" rx="6"/><text class="dg-center" x="550" y="56">AFTER_COMMIT</text>
<rect class="dg-surface" x="476" y="86" width="148" height="34" rx="6"/><text class="dg-center" x="550" y="103">AFTER_COMPLETION</text>
<g class="dg-on dg-on-15"><rect class="dg-a" x="16" y="34" width="140" height="44" rx="6"/><text class="dg-center dg-a-text" x="86" y="56">작업 + 이벤트 발행</text><text class="dg-label" x="16" y="100">리스너는 예약만 됨</text></g>
<g class="dg-on dg-on-35"><rect class="dg-a" x="176" y="34" width="140" height="44" rx="6"/><text class="dg-center dg-a-text" x="246" y="56">BEFORE_COMMIT</text><text class="dg-label" x="176" y="100">아직 트랜잭션 안</text></g>
<g class="dg-on dg-on-55"><rect class="dg-b" x="336" y="34" width="120" height="44" rx="6"/><text class="dg-center dg-b-text" x="396" y="56">✓ 커밋</text></g>
<g class="dg-on dg-on-75"><rect class="dg-a" x="476" y="34" width="148" height="44" rx="6"/><text class="dg-center dg-a-text" x="550" y="56">AFTER_COMMIT</text><rect class="dg-a" x="476" y="86" width="148" height="34" rx="6"/><text class="dg-center dg-a-text" x="550" y="103">AFTER_COMPLETION</text></g>
<line class="dg-sep" x1="0" y1="140" x2="640" y2="140"/>
<text class="dg-title" x="8" y="168">② 롤백되는 경우</text>
<path class="dg-line" d="M156,204 H176"/>
<path class="dg-line" d="M316,204 H336"/>
<path class="dg-line" d="M456,204 H476"/>
<rect class="dg-surface" x="16" y="182" width="140" height="44" rx="6"/><text class="dg-center" x="86" y="204">작업 + 이벤트 발행</text>
<rect class="dg-surface" x="176" y="182" width="140" height="44" rx="6"/><text class="dg-center" x="246" y="204">예외 발생</text>
<rect class="dg-surface" x="336" y="182" width="120" height="44" rx="6"/><text class="dg-center" x="396" y="204">롤백</text>
<rect class="dg-surface" x="476" y="182" width="148" height="44" rx="6"/><text class="dg-center" x="550" y="204">AFTER_ROLLBACK</text>
<rect class="dg-surface" x="476" y="234" width="148" height="34" rx="6"/><text class="dg-center" x="550" y="251">AFTER_COMPLETION</text>
<g class="dg-on dg-on-15"><rect class="dg-a" x="16" y="182" width="140" height="44" rx="6"/><text class="dg-center dg-a-text" x="86" y="204">작업 + 이벤트 발행</text></g>
<g class="dg-on dg-on-35"><rect class="dg-bad" x="176" y="182" width="140" height="44" rx="6"/><text class="dg-center dg-bad-text" x="246" y="204">✗ 예외 발생</text></g>
<g class="dg-on dg-on-55"><rect class="dg-cancel" x="336" y="182" width="120" height="44" rx="6"/><text class="dg-center dg-cancel-text" x="396" y="204">롤백</text></g>
<g class="dg-on dg-on-75"><rect class="dg-a" x="476" y="182" width="148" height="44" rx="6"/><text class="dg-center dg-a-text" x="550" y="204">AFTER_ROLLBACK</text><rect class="dg-a" x="476" y="234" width="148" height="34" rx="6"/><text class="dg-center dg-a-text" x="550" y="251">AFTER_COMPLETION</text><text class="dg-label" x="16" y="256">BEFORE_COMMIT·AFTER_COMMIT은 실행 안 됨</text></g>
</svg>
<figcaption>그림 3. 리스너는 이벤트를 발행한 순간이 아니라 트랜잭션의 결과에 맞춰 실행됩니다.</figcaption>
</figure>

### 리스너 구현 방식

리스너를 만드는 방법은 세 가지입니다.

| 방식 | 하는 일 | 비유 | 쓰기 좋은 때 |
| --- | --- | --- | --- |
| `@TransactionalEventListener` | 메서드에 붙여 단계별 리스너로 등록 | 메뉴판에 "계산 후 문자" 표시 | 대부분의 경우 |
| `TransactionalApplicationListener.forPayload` | 람다로 리스너 빈을 만듦 | 매니저에게 메모 규칙을 직접 건넴 | 리스너를 코드로 조립할 때 |
| `TransactionSynchronization` 직접 등록 | 현재 트랜잭션에 콜백을 바로 붙임 | 계산서 뒤에 메모를 직접 붙임 | 이벤트 객체 없이 그 자리에서 후처리할 때 |

**1. `@TransactionalEventListener`**

```kotlin
data class OrderPlaced(val orderId: Long)

@Service
class OrderService(private val jdbc: JdbcTemplate, private val publisher: ApplicationEventPublisher) {
    @Transactional
    fun order(orderId: Long) {
        jdbc.update("insert into orders(id) values (?)", orderId)
        publisher.publishEvent(OrderPlaced(orderId))      // 여기서는 예약만 됩니다
    }
}

@Component
class OrderListeners {
    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    fun check(e: OrderPlaced) { /* 같은 트랜잭션 안 */ }

    @TransactionalEventListener                         // 기본값 AFTER_COMMIT
    fun notify(e: OrderPlaced) { /* 커밋 후 알림 */ }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_ROLLBACK)
    fun compensate(e: OrderPlaced) { /* 롤백 후 처리 */ }
}
```

| 옵션 | 하는 일 | 비유 |
| --- | --- | --- |
| `phase` | 실행할 단계를 정함 | 메모를 언제 처리할지 |
| `fallbackExecution` | 트랜잭션이 없을 때도 실행할지 (기본 `false`) | 계산서 없는 주문에도 문자를 보낼지 |
| `condition` | SpEL 조건이 참일 때만 실행 | "금액이 만 원 이상일 때만" |
| `classes` / `value` | 받을 이벤트 타입 지정 | 어떤 메모를 처리할지 |

**2. `TransactionalApplicationListener.forPayload`**

```kotlin
@Configuration
class ListenerConfig {
    @Bean
    fun orderNotifier() = TransactionalApplicationListener.forPayload(TransactionPhase.AFTER_COMMIT) { e: OrderPlaced ->
        println("커밋 후 알림: ${e.orderId}")
    }
}
```

`forPayload`는 Java의 `static` 메서드라 Kotlin에서도 인터페이스 이름으로 바로 부릅니다. 반환 타입은 `TransactionalApplicationListener<PayloadApplicationEvent<OrderPlaced>>`이고, 이벤트 객체를 꺼내 람다에 넘겨 줍니다.

**3. `TransactionSynchronization` 직접 등록**

```kotlin
@Transactional
fun order(orderId: Long) {
    jdbc.update("insert into orders(id) values (?)", orderId)
    TransactionSynchronizationManager.registerSynchronization(object : TransactionSynchronization {
        override fun afterCommit() { println("커밋 후 실행") }
    })
}
```

`object :` 식으로 인터페이스를 그 자리에서 구현합니다. `TransactionSynchronization`의 메서드는 모두 기본 구현이 있어서 필요한 것만 `override` 하면 됩니다. 앞의 두 방식도 내부적으로는 이 콜백을 등록하는 방식으로 동작합니다.

기본 동작을 실험한 결과입니다.

| 실험 | 실행된 리스너 |
| --- | --- |
| 트랜잭션 커밋 | `BEFORE_COMMIT`, `AFTER_COMMIT`, `AFTER_COMPLETION` |
| 트랜잭션 롤백 | `AFTER_ROLLBACK`, `AFTER_COMPLETION` |
| 트랜잭션 **없이** 발행 | **아무것도 실행되지 않음** (예외도 없음) |
| 트랜잭션 없이 발행 + `fallbackExecution = true` | 즉시 실행 |

> 💡 실험에서는 `AFTER_COMPLETION` 리스너가 `AFTER_COMMIT` 리스너보다 **먼저** 실행됐습니다. 스프링은 커밋 이후의 세 단계를 모두 "트랜잭션 완료" 콜백 하나에서 처리하기 때문에, 단계 이름만으로 둘 사이의 순서가 정해지지 않습니다. 순서가 중요하면 `@Order`로 정하세요.

### 전이 레벨·격리 수준에 따른 주의사항

트랜잭션 이벤트는 "**어느 트랜잭션에 예약됐는지**"와 "**리스너가 어느 트랜잭션에서 실행되는지**"에 따라 결과가 크게 달라집니다.

**1. `AFTER_COMMIT` 리스너에서 DB에 쓰면 사라질 수 있습니다**

`AFTER_COMMIT` 시점의 트랜잭션은 이미 커밋됐지만, 스레드에는 아직 그 트랜잭션의 자원이 묶여 있습니다. 실험에서 리스너 안의 `isActualTransactionActive()`는 `true`였습니다. 이 상태에서 하는 쓰기는 **이미 끝난 트랜잭션에 참여**하므로 다시 커밋되지 않습니다.

```kotlin
@Component
class AuditListener(private val auditRepository: AuditRepository) {
    @TransactionalEventListener
    fun on(e: OrderPlaced) {
        auditRepository.save(Audit("주문 ${e.orderId}"))   // JPA라면 저장되지 않습니다
    }
}
```

| 실험 (`AFTER_COMMIT` 리스너에서 저장) | 결과 |
| --- | --- |
| JPA (`JpaTransactionManager`), 리스너에 `@Transactional` 없음 | **저장되지 않음** (예외도 없음) |
| JPA, 리스너에 `@Transactional(propagation = REQUIRES_NEW)` | 저장됨 |
| JDBC (`JdbcTemplate`), 리스너에 `@Transactional` 없음 | 저장됨 (아래 설명 참고) |

JDBC에서 저장된 것은 우연에 가깝습니다. 트랜잭션 매니저가 정리 단계에서 연결의 자동 커밋을 다시 켜는데, JDBC 규칙상 이때 남아 있던 작업이 커밋되기 때문으로 보입니다. 보장된 동작이 아니고 롤백도 할 수 없으니, **`AFTER_COMMIT` 리스너에서 DB에 쓸 때는 반드시 `REQUIRES_NEW`를 붙이세요.**

```kotlin
@Transactional(propagation = Propagation.REQUIRES_NEW)
@TransactionalEventListener
fun on(e: OrderPlaced) {
    auditRepository.save(Audit("주문 ${e.orderId}"))       // 새 트랜잭션에서 커밋됩니다
}
```

리스너에 `@Transactional`만 붙이고 `REQUIRES_NEW`를 빠뜨리는 실수는 스프링이 막아 줍니다. 기본값(`REQUIRED`)인 `@Transactional`을 붙이면 **애플리케이션이 시작되지 않습니다.**

```text
@TransactionalEventListener method must not be annotated with @Transactional unless when declared as REQUIRES_NEW or NOT_SUPPORTED
```

**2. `REQUIRES_NEW` 안에서 발행한 이벤트는 바깥이 롤백돼도 실행됩니다**

이벤트는 **발행한 순간의 트랜잭션**에 예약됩니다. `REQUIRES_NEW` 메서드 안에서 발행하면 그 새 트랜잭션이 커밋되는 순간 `AFTER_COMMIT` 리스너가 실행됩니다. 그 뒤에 바깥 트랜잭션이 롤백되어도 이미 보낸 알림은 되돌릴 수 없습니다.

| 실험 | 결과 |
| --- | --- |
| 바깥(`REQUIRED`) → 안쪽(`REQUIRES_NEW`)에서 발행 → 바깥 실패 | 바깥 주문은 롤백, 안쪽 기록은 남음, **`AFTER_COMMIT` 리스너 실행됨** |

🍳 포장 주문을 별도 계산서로 끊었다면, 그 계산서가 결제되는 순간 문자가 나갑니다. 테이블 계산서가 나중에 취소되어도 포장 영수증 문자는 이미 나간 뒤입니다.

**3. `NESTED` 구간에서 발행한 이벤트는 그 구간이 롤백돼도 실행됩니다**

이 함정이 가장 찾기 어렵습니다. `NESTED`는 같은 트랜잭션 안의 세이브포인트이므로, 안에서 발행한 이벤트도 **바깥 트랜잭션에 예약**됩니다. 세이브포인트까지 롤백해도 예약은 취소되지 않습니다.

```kotlin
@Transactional(propagation = Propagation.NESTED)
fun useCoupon(orderId: Long) {
    jdbc.update("insert into coupon_use(order_id) values (?)", orderId)
    publisher.publishEvent(CouponUsed(orderId))
    throw RuntimeException("쿠폰 만료")                      // 세이브포인트까지 롤백
}
```

| 실험 | 결과 |
| --- | --- |
| 바깥 → 안쪽(`NESTED`)에서 발행 후 실패 → 바깥이 예외를 잡고 커밋 | 쿠폰 기록은 롤백됨, 그런데 **`BEFORE_COMMIT`, `AFTER_COMMIT` 리스너 모두 실행됨** |

DB에는 쿠폰 사용 기록이 없는데 "쿠폰이 사용됐습니다" 알림이 나가는 상황입니다. `NESTED` 안에서는 이벤트를 발행하지 말고, 성공이 확정된 뒤 바깥에서 발행하세요.

**4. 리스너의 트랜잭션은 격리 수준의 영향을 그대로 받습니다**

리스너가 어느 트랜잭션에서 실행되느냐에 따라 **원래 트랜잭션이 쓴 데이터가 보일 수도, 안 보일 수도** 있습니다.

| 실험 (PostgreSQL `READ_COMMITTED`) | 방금 저장한 주문이 보이나 |
| --- | --- |
| `BEFORE_COMMIT` 리스너 (같은 트랜잭션) | 보임 (1건) |
| `BEFORE_COMMIT` 리스너 + `REQUIRES_NEW` | **안 보임 (0건)** |
| `AFTER_COMMIT` 리스너 + `REQUIRES_NEW` | 보임 (1건) |

`BEFORE_COMMIT`에서 `REQUIRES_NEW`로 새 트랜잭션을 열면, 원래 트랜잭션은 아직 커밋 전이라 새 트랜잭션에서는 그 변경을 볼 수 없습니다. 더 위험한 것은 **같은 행을 고치려 할 때**입니다. 원래 트랜잭션이 행 잠금을 쥔 채 리스너가 끝나기를 기다리고, 리스너의 새 트랜잭션은 그 잠금이 풀리기를 기다립니다. 서로를 기다리는데 DB는 이것을 교착 상태로 알아채지 못합니다(한쪽 대기가 애플리케이션 안에서 일어나기 때문입니다).

```kotlin
@Transactional(propagation = Propagation.REQUIRES_NEW)
@TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
fun on(e: StockChanged) {
    jdbc.execute("set local lock_timeout = '2s'")             // 실험용: 없으면 영원히 기다립니다
    jdbc.update("update stock set qty = qty - 1 where id = 1") // 원래 트랜잭션이 잠근 행
}
```

실험에서는 `lock_timeout`을 2초로 걸어 두어 2초 뒤 `canceling statement due to lock timeout`으로 실패했고, 예외가 원래 트랜잭션까지 전파되어 **전체가 롤백**됐습니다. 시간 제한이 없었다면 요청이 멈춘 채로 남았을 것입니다.

**5. `AFTER_COMMIT` 리스너의 예외는 호출한 쪽에 전달되지 않습니다**

| 실험 | 결과 |
| --- | --- |
| `BEFORE_COMMIT` 리스너에서 예외 | 호출한 쪽에 예외 전달, **전체 롤백** |
| `AFTER_COMMIT` 리스너에서 예외 | 데이터는 커밋됨, **호출한 쪽은 정상 종료**, 로그에만 `TransactionSynchronization.afterCompletion threw exception` |
| 커넥션 풀 크기 1에서 `AFTER_COMMIT` + `REQUIRES_NEW` 리스너 | 연결을 얻지 못해 리스너 실패, **역시 호출한 쪽은 모름** |

`AFTER_COMMIT` 리스너의 실패는 조용히 묻힙니다. 꼭 성공해야 하는 후처리(메시지 발행 등)라면 실패를 따로 기록하고 재시도하는 장치를 두거나, 이벤트를 DB 테이블에 같이 저장해 두고 별도로 발송하는 방식(Transactional Outbox)을 고려하세요.

### 논블로킹 환경의 주의사항 (스레드 전환)

앞에서 "계산서는 직원의 앞치마 주머니에 들어 있다"고 했습니다. JDBC와 JPA의 트랜잭션은 `ThreadLocal`, 즉 **스레드마다 따로 있는 저장 공간**에 묶입니다. 코루틴의 `withContext(Dispatchers.IO)`나 `@Async`로 일을 다른 스레드에 넘기면, 넘겨받은 스레드에는 트랜잭션이 없습니다.

> 🍳 **비유: 앞치마 주머니와 주문 쟁반**
>
> 블로킹 방식(JDBC, JPA)에서는 계산서가 **담당 직원의 앞치마 주머니**에 있습니다. 직원이 일을 다른 직원에게 넘기면, 그 직원은 계산서 없이 일하게 되고 그 일은 계산서와 상관없이 바로 확정됩니다.
>
> 리액티브 방식(R2DBC)에서는 계산서가 **주문 쟁반**에 붙어 있습니다. 쟁반이 어느 직원 손으로 넘어가든 계산서가 함께 갑니다. 코루틴에서는 이 쟁반이 코루틴 컨텍스트(그 안의 Reactor Context)입니다.

아래 그림에서 IO 스레드로 넘어간 작업이 **계산서 안에 있는지**를 비교하면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 340" role="img" aria-label="스레드 전환과 트랜잭션. 위쪽 JDBC·JPA에서는 트랜잭션이 요청 스레드의 ThreadLocal에 있어, IO 스레드에서 저장한 로그는 트랜잭션 밖에서 바로 확정되고 롤백 후에도 남습니다. 아래쪽 R2DBC에서는 트랜잭션이 코루틴 컨텍스트를 따라 IO 스레드로 함께 가서, 롤백하면 둘 다 취소됩니다.">
<text class="dg-title" x="8" y="20">① JDBC·JPA: 계산서가 직원 주머니(ThreadLocal)에 있습니다</text>
<text class="dg-strong" x="16" y="58">요청 스레드</text>
<rect class="dg-a" x="16" y="68" width="84" height="22" rx="4"/><text class="dg-center dg-a-text" x="58" y="79">계산서 있음</text>
<text class="dg-strong" x="16" y="128">IO 스레드</text>
<rect class="dg-cancel" x="16" y="138" width="84" height="22" rx="4"/><text class="dg-center dg-cancel-text" x="58" y="149">계산서 없음</text>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="112" y="44" width="160" height="36" rx="6"/><text class="dg-center" x="192" y="62">주문 저장 (계산서 안)</text></g>
<g class="dg-on dg-on-35"><path class="dg-line" d="M272,62 H282 V132 H292"/><rect class="dg-surface" x="292" y="114" width="170" height="36" rx="6"/><text class="dg-center" x="377" y="132">로그 저장 (바로 확정)</text></g>
<g class="dg-on dg-on-55"><rect class="dg-bad" x="482" y="44" width="142" height="36" rx="6"/><text class="dg-center dg-bad-text" x="553" y="62">예외 → 롤백</text></g>
<g class="dg-on dg-on-75"><rect class="dg-cancel" x="112" y="44" width="160" height="36" rx="6"/><text class="dg-center dg-cancel-text" x="192" y="62">주문 취소됨</text><rect class="dg-bad" x="292" y="114" width="170" height="36" rx="6"/><text class="dg-center dg-bad-text" x="377" y="132">✗ 로그는 남음</text></g>
<line class="dg-sep" x1="0" y1="176" x2="640" y2="176"/>
<text class="dg-title" x="8" y="204">② R2DBC: 계산서가 주문 쟁반(코루틴 컨텍스트)을 따라갑니다</text>
<text class="dg-strong" x="16" y="242">요청 스레드</text>
<text class="dg-strong" x="16" y="312">IO 스레드</text>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="112" y="228" width="160" height="36" rx="6"/><text class="dg-center" x="192" y="246">주문 저장 (계산서 안)</text></g>
<g class="dg-on dg-on-35"><path class="dg-line" d="M272,246 H282 V316 H292"/><rect class="dg-surface" x="292" y="298" width="170" height="36" rx="6"/><text class="dg-center" x="377" y="316">로그 저장 (계산서 안)</text></g>
<g class="dg-on dg-on-55"><rect class="dg-bad" x="482" y="228" width="142" height="36" rx="6"/><text class="dg-center dg-bad-text" x="553" y="246">예외 → 롤백</text></g>
<g class="dg-on dg-on-75"><rect class="dg-cancel" x="112" y="228" width="160" height="36" rx="6"/><text class="dg-center dg-cancel-text" x="192" y="246">주문 취소됨</text><rect class="dg-cancel" x="292" y="298" width="170" height="36" rx="6"/><text class="dg-center dg-cancel-text" x="377" y="316">로그도 취소됨</text></g>
</svg>
<figcaption>그림 4. 트랜잭션이 스레드에 묶이는지, 실행 흐름(컨텍스트)에 묶이는지에 따라 스레드 전환의 결과가 달라집니다.</figcaption>
</figure>

**1. 블로킹 트랜잭션 안에서 스레드를 바꾸면 트랜잭션 밖에서 실행됩니다**

```kotlin
@Transactional
fun order() {
    jdbc.update("insert into orders(name) values ('caller-thread')")
    runBlocking {
        withContext(Dispatchers.IO) {
            jdbc.update("insert into orders(name) values ('io-thread')")   // 트랜잭션 밖!
        }
    }
    throw RuntimeException("주문 실패")
}
```

실행 후 DB에는 `io-thread`만 남았습니다. 요청 스레드의 작업은 롤백됐지만, IO 스레드의 작업은 트랜잭션이 없는 연결에서 **자동 커밋**됐기 때문입니다. 코루틴 기초는 [코루틴 글](/posts/kotlin-coroutines/), 스레드가 바뀌는 원리는 [Dispatcher 글](/posts/kotlin-dispatchers/)을 참고하세요.

**2. 다른 스레드에서 발행한 이벤트는 트랜잭션 리스너에 도달하지 않습니다**

| 실험 | 결과 |
| --- | --- |
| `@Transactional` 안에서 `withContext(Dispatchers.IO) { publishEvent(...) }` | 트랜잭션은 커밋됐지만 **`AFTER_COMMIT` 리스너가 실행되지 않음** |
| `@Async` + `@TransactionalEventListener` | 커밋 후 `task-1` 스레드에서 실행, 리스너 안의 트랜잭션 활성 여부 `false` |

IO 스레드에는 트랜잭션이 없으니 "트랜잭션 없이 발행"한 것과 같고, 기본 설정에서는 리스너가 조용히 무시됩니다. `@Async` 리스너는 커밋을 기다렸다가 다른 스레드에서 실행되므로, DB에 쓰려면 리스너에 `REQUIRES_NEW`를 붙여 새 트랜잭션을 열어야 합니다.

**3. JDBC·JPA 환경에서 `suspend` 함수에 `@Transactional`을 붙이면 아무 효과가 없습니다**

가장 놀라웠던 결과입니다.

```kotlin
@Service
class StockService(private val jdbc: JdbcTemplate) {
    @Transactional
    suspend fun decrease() {
        jdbc.update("insert into orders(name) values ('suspend')")
        throw RuntimeException("실패")
    }
}
```

예외가 났는데도 `suspend` 행이 DB에 남았습니다. 트랜잭션 로그를 켜 보니 순서가 이랬습니다.

```text
Creating new transaction with name [...]: PROPAGATION_REQUIRED,ISOLATION_DEFAULT
Initiating transaction commit
Releasing JDBC Connection [...] after transaction
(그 뒤에 함수 본문 실행: 트랜잭션 활성 여부 false)
```

스프링은 `suspend` 함수를 "나중에 실행될 비동기 작업을 돌려주는 메서드"로 다룹니다. 트랜잭션 매니저가 리액티브용(`ReactiveTransactionManager`)이 아니면, **작업을 돌려받자마자 트랜잭션을 커밋해 버리고**, 실제 본문은 그 뒤에 트랜잭션 없이 실행됩니다. 예외도 경고도 없습니다. JDBC·JPA를 쓰는 `suspend` 함수에서는 `@Transactional` 대신, 블로킹 트랜잭션 메서드를 `withContext(Dispatchers.IO)` 안에서 호출하는 방식으로 경계를 나누세요.

```kotlin
suspend fun decrease() = withContext(Dispatchers.IO) {
    stockTxService.decreaseBlocking()   // 일반 fun + @Transactional, IO 스레드 하나에서 끝까지 실행
}
```

**4. R2DBC에서는 컨텍스트가 트랜잭션을 들고 다닙니다**

리액티브 트랜잭션 매니저(`R2dbcTransactionManager`)를 쓰면 `suspend` 함수에 `@Transactional`이 정상 동작하고, 트랜잭션 정보는 코루틴 컨텍스트를 따라갑니다.

```kotlin
// build.gradle.kts
implementation("org.springframework.boot:spring-boot-starter-r2dbc")
implementation("org.jetbrains.kotlinx:kotlinx-coroutines-reactor")
runtimeOnly("org.postgresql:r2dbc-postgresql")
```

```kotlin
@Service
class ReactiveOrderService(private val db: DatabaseClient, private val publisher: ApplicationEventPublisher) {
    @Transactional
    suspend fun order() {
        db.sql("insert into orders(name) values ('caller')").await()
        withContext(Dispatchers.IO) {
            db.sql("insert into orders(name) values ('io')").await()   // 같은 트랜잭션
        }
        throw RuntimeException("주문 실패")
    }
}
```

실험에서 `withContext` 안은 `DefaultDispatcher-worker-1` 스레드에서 실행됐지만, 예외 후 **두 행 모두 롤백**됐습니다. 그림 4의 ②번입니다.

**5. 리액티브 트랜잭션에서는 `publishEvent()`가 리스너에 닿지 않습니다**

리액티브 트랜잭션은 `ThreadLocal`에 없으므로, 평소처럼 `ApplicationEventPublisher.publishEvent()`를 부르면 스프링은 "트랜잭션이 없다"고 판단합니다. Spring Framework 6.1부터 있는 `TransactionalEventPublisher`를 쓰면 이벤트에 현재 리액티브 트랜잭션 정보를 실어 보낼 수 있습니다.

```kotlin
@Transactional
suspend fun order() {
    db.sql("insert into orders(name) values ('tep')").await()
    TransactionalEventPublisher(publisher).publishEvent(OrderPlaced(1)).awaitSingleOrNull()
}
```

`publishEvent`가 `Mono<Void>`를 돌려주므로 `awaitSingleOrNull()`로 기다립니다. 구독하지 않으면 발행 자체가 일어나지 않습니다.

| 실험 (R2DBC) | 실행된 리스너 |
| --- | --- |
| `publisher.publishEvent(...)` 후 커밋 | **없음** |
| `TransactionalEventPublisher` 후 커밋 | `BEFORE_COMMIT`(요청 코루틴), `AFTER_COMMIT`(**`reactor-tcp-nio-2` 스레드**) |
| `TransactionalEventPublisher` 후 롤백 | `AFTER_ROLLBACK` |

`AFTER_COMMIT` 리스너가 R2DBC 드라이버의 **네트워크 이벤트 루프 스레드**에서 실행된 점에 주의하세요. 이 스레드는 적은 수로 많은 연결을 처리하므로, 리스너에서 블로킹 호출(JDBC, `Thread.sleep`, 동기 HTTP 등)을 하면 다른 요청까지 멈춥니다. 무거운 후처리는 다른 Dispatcher로 넘기세요.

## 스프링 없이 POJO에서 트랜잭션 걸기

> 🍳 **비유: 매니저 없는 작은 가게**
>
> 계산대 매니저가 없는 작은 가게에서는 사장이 직접 계산서를 펴고, 주문을 다 받으면 결제하고, 문제가 생기면 찢습니다. 손이 많이 가지만 무슨 일이 일어나는지 전부 눈에 보입니다. 필요하면 매니저 한 명에게 "계산 업무만" 맡기는 방법도 있습니다.

스프링 컨테이너(빈, 프록시) 없이 트랜잭션을 거는 방법은 두 가지입니다.

**1. JDBC를 직접 사용**

```kotlin
fun <T> DataSource.inTransaction(block: (Connection) -> T): T =
    connection.use { conn ->
        conn.autoCommit = false                 // 계산서 펴기
        try {
            block(conn).also { conn.commit() }  // 결제
        } catch (e: Throwable) {
            conn.rollback()                     // 찢기
            throw e
        }
    }

val ds = PGSimpleDataSource().apply { setURL(url); user = "app"; password = "secret" }

ds.inTransaction { conn ->
    conn.prepareStatement("insert into audit(msg) values (?)").use {
        it.setString(1, "jdbc")
        it.executeUpdate()
    }
}
```

`use`는 Java의 try-with-resources에 해당해서, 블록이 끝나면 연결을 반드시 닫습니다. 이 함수는 일부러 `inline`으로 만들지 않았습니다. `inline`이면 람다 안에서 바깥 함수의 `return`을 쓸 수 있는데, 그러면 `commit()`을 건너뛴 채 연결이 닫혀 변경이 사라집니다. 이 방식의 한계는 글 앞부분에서 본 그대로입니다. 다른 함수도 같은 트랜잭션에 참여하려면 `conn`을 파라미터로 넘겨야 합니다.

**2. `spring-tx`를 라이브러리로만 사용**

스프링 컨테이너 없이도 트랜잭션 매니저와 `TransactionTemplate`은 **일반 객체로 만들어 쓸 수 있습니다.** 연결을 스레드에 묶어 주는 기능, 전이 레벨, 격리 수준, 동기화 콜백을 모두 그대로 씁니다.

```kotlin
// build.gradle.kts
implementation("org.springframework:spring-jdbc:7.1.0")   // spring-tx가 함께 들어옵니다
runtimeOnly("org.postgresql:postgresql:42.7.15")
```

```kotlin
fun main() {
    val ds = PGSimpleDataSource().apply { setURL(url); user = "app"; password = "secret" }
    val tm = DataSourceTransactionManager(ds)
    val jdbc = JdbcTemplate(ds)
    val tx = TransactionTemplate(tm)
    val requiresNew = TransactionTemplate(tm).apply {
        propagationBehavior = TransactionDefinition.PROPAGATION_REQUIRES_NEW
    }

    tx.execute {
        jdbc.update("insert into audit(msg) values ('outer')")
        requiresNew.execute { jdbc.update("insert into audit(msg) values ('inner')") }
        TransactionSynchronizationManager.registerSynchronization(object : TransactionSynchronization {
            override fun afterCommit() = println("커밋 후 실행")
        })
    }
}
```

| 객체 | 하는 일 | 비유 |
| --- | --- | --- |
| `DataSourceTransactionManager` | JDBC 연결로 트랜잭션을 시작·커밋·롤백 | 계산 업무만 맡은 매니저 |
| `TransactionTemplate` | 람다를 트랜잭션으로 감쌈, 전이·격리 설정 | "이 일만 계산서에 올려 주세요" |
| `JdbcTemplate` | 현재 스레드에 묶인 연결을 찾아 SQL 실행 | 주머니에서 계산서를 꺼내 적는 직원 |
| `TransactionSynchronizationManager` | 현재 트랜잭션에 콜백 등록 | 계산서 뒤에 붙이는 메모 |

| 실험 (스프링 컨테이너 없음) | 결과 |
| --- | --- |
| JDBC 직접 사용, 블록 안에서 예외 | 롤백 |
| `TransactionTemplate`, 블록 안에서 예외 | 롤백 |
| `afterCommit` 콜백 등록 후 정상 종료 | 커밋 후 콜백 실행 |
| 바깥 `TransactionTemplate` 안에서 `REQUIRES_NEW` 실행 후 바깥 예외 | 안쪽 기록만 남음 |

`@Transactional` 애노테이션과 이벤트 리스너(`@TransactionalEventListener`)는 스프링 컨테이너가 프록시와 리스너를 만들어 줘야 동작하므로 이 방식에서는 쓸 수 없습니다. 대신 트랜잭션의 경계는 `TransactionTemplate`으로 정하고, 커밋 후 처리는 `TransactionSynchronization`을 직접 등록하면 같은 효과를 얻습니다. 그리고 이 방식도 `ThreadLocal`에 연결을 묶으므로, **블록 안에서 스레드를 바꾸면 트랜잭션 밖으로 나가는 문제는 똑같이 생깁니다.**

## 알아둘 점

> 💡 트랜잭션이 이상하게 동작할 때는 `logging.level.org.springframework.transaction=TRACE`와 `logging.level.org.springframework.jdbc.support.JdbcTransactionManager=DEBUG`(JPA라면 `org.springframework.orm.jpa.JpaTransactionManager`)를 켜 보세요. 언제 트랜잭션이 생기고, 참여하고, 커밋되는지가 그대로 찍힙니다. `suspend` 함수 문제도 이 로그로 찾았습니다.

- **롤백 규칙:** 기본적으로 `RuntimeException`과 `Error`에서만 롤백합니다. Java의 checked 예외(`IOException` 등)는 Kotlin에서 `throws` 선언 없이 던질 수 있지만, 스프링은 여전히 checked 예외로 보고 **커밋합니다.** 실험에서도 `IOException`을 던진 메서드의 데이터가 남았고, `@Transactional(rollbackFor = [Exception::class])`를 붙이면 롤백됐습니다. Spring Framework 6.2부터는 `@EnableTransactionManagement(rollbackOn = RollbackOn.ALL_EXCEPTIONS)`로 모든 예외에서 롤백하도록 한 번에 바꿀 수 있고, 스프링 문서도 Kotlin 애플리케이션에는 이 설정을 권합니다(이 설정은 실험하지 않았습니다).
- **격리 수준은 DB마다 다릅니다.** 이 글의 격리 실험은 PostgreSQL 17 결과입니다. MySQL은 기본값이 `REPEATABLE-READ`라는 것만 확인했고, 그 밖의 동작은 실험하지 않았습니다.
- **이벤트 리스너 순서:** 같은 단계의 리스너끼리, 그리고 `AFTER_COMMIT`과 `AFTER_COMPLETION` 사이의 순서는 `@Order`로 정하지 않으면 보장되지 않습니다.
- **`NESTED`는 JDBC 세이브포인트 기반입니다.** JPA(`JpaTransactionManager`)에서의 `NESTED` 동작은 이 글에서 실험하지 않았습니다.
- **실험 환경:** Spring Boot 4.2.0(Spring Framework 7.1.0), Kotlin 2.4.21, JDK 21, PostgreSQL 17(Testcontainers), JPA 실험은 Hibernate 7.4.15에서 했습니다. 실험 코드를 바탕으로 글의 예제를 이름만 바꿔 다시 정리했기 때문에, **글에 실린 코드 블록을 그대로 복사해 컴파일해 본 것은 아닙니다.**

## 정리

트랜잭션은 **여러 DB 작업을 계산서 한 장으로 묶어, 함께 확정하거나 함께 취소하는 일**입니다.

- **전이 레벨:** 이미 열린 계산서가 있을 때 붙을지(`REQUIRED`), 따로 끊을지(`REQUIRES_NEW`), 줄을 그을지(`NESTED`)를 정합니다. `REQUIRED`에서 안쪽 실패를 삼켜도 전체가 롤백된다는 점을 기억하세요.
- **격리 수준:** 동시에 도는 트랜잭션이 서로를 얼마나 볼지 정합니다. 새 트랜잭션을 시작할 때만 적용되고, 실제 동작은 DB마다 다릅니다.
- **트랜잭션 이벤트:** 이벤트는 **발행한 순간의 트랜잭션**에 예약됩니다. `AFTER_COMMIT` 리스너에서 DB에 쓰려면 `REQUIRES_NEW`를 붙이세요. `REQUIRES_NEW`나 `NESTED` 안에서 발행한 이벤트는 바깥 결과와 어긋날 수 있습니다.
- **논블로킹:** JDBC·JPA 트랜잭션은 스레드에 묶여서 스레드를 바꾸면 사라지고, `suspend` 함수의 `@Transactional`은 조용히 무시됩니다. R2DBC는 컨텍스트가 트랜잭션을 들고 다니지만 이벤트는 `TransactionalEventPublisher`로 발행해야 합니다.
- **POJO:** JDBC로 직접 하거나, `spring-tx`의 `TransactionTemplate`을 라이브러리로만 쓸 수 있습니다.

> 🎯 **사용하는 이유:** 여러 DB 작업을 **All or Nothing**(전부 반영하거나 하나도 반영하지 않음)으로 묶어, 오류나 동시 요청 속에서도 데이터의 앞뒤가 맞게 유지되도록 하기 위해서입니다.
>
> 🎯 **극복한 문제:** 메서드마다 commit/rollback 코드를 반복하고 `Connection`을 파라미터로 넘기며 기술별 API에 묶이던 문제를, 공통 추상화와 선언적 경계(`@Transactional`)로 해결했습니다.

더 나아가 보고 싶다면, 커밋 후 메시지 발행을 확실하게 보장하는 **Transactional Outbox 패턴**과, 실제 DB로 트랜잭션 동작을 테스트하는 방법([Testcontainers 글](/posts/spring-testcontainers/))을 이어서 살펴보세요.
