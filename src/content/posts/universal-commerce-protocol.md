---
title: "AI에게 심부름을 맡기고 결제까지, UCP"
description: "AI 에이전트가 처음 보는 쇼핑몰에서도 물건을 고르고 결제할 수 있게 하는 표준 UCP(Universal Commerce Protocol). 기능 협상, 주문서 상태, 결제 토큰, AP2 위임장까지 장보기 심부름 비유와 Kotlin 코드로 설명합니다."
pubDatetime: 2026-12-22T14:00:00+09:00
tags:
  - 개발
  - AI 에이전트
  - 결제
---

AI에게 "원두 떨어졌으니까 늘 마시던 걸로 두 봉지 사 줘"라고 말했다고 해 봅시다. 상품을 찾아 주는 것까지는 이제 어렵지 않습니다. 문제는 그다음입니다. 쇼핑몰마다 장바구니와 결제 화면이 다르고, 결제하려면 카드 정보가 필요하고, AI가 엉뚱한 물건을 사면 누구 책임인지도 애매합니다.

**UCP(Universal Commerce Protocol)** 는 이 "그다음"을 위한 공개 표준입니다. 2026년 1월 11일 구글이 Shopify, Etsy, Wayfair, Target, Walmart와 함께 만들어 공개했습니다. 이 글에서는 사용자 대신 일을 처리하는 **AI 에이전트가 UCP로 가게를 알아보고, 주문서를 채우고, 카드 번호를 만지지 않은 채 결제를 끝내는 과정**을 차례로 다룹니다. 명세는 `2026-08-25` 버전을 기준으로 합니다.

## 왜 UCP를 쓸까?

**1. 왜 UCP를 쓰나요?**
AI 에이전트가 쇼핑몰의 상품 주문과 결제를 **정해진 하나의 방식**으로 처리하게 하기 위해 씁니다. 쇼핑몰은 기능과 결제 수단을 한 번만 선언하면 되고, 에이전트는 그 선언을 읽어 처음 보는 쇼핑몰과도 거래할 수 있습니다.

**2. 왜 정해진 하나의 방식이 필요한가요?**
주문 API(프로그램이 주문을 넣는 통로)의 주소, 필드 이름, 오류 표현, 결제 절차가 쇼핑몰마다 다르기 때문입니다. 에이전트가 N개, 쇼핑몰이 M개라면 연동도 최대 N×M개가 필요합니다. 새 에이전트나 새 쇼핑몰이 하나 생길 때마다 상대편 수만큼 일이 늘어납니다.

**3. 그전에는 어떻게 했고, 무엇이 한계였나요?**
방법은 두 가지였습니다. 쇼핑몰마다 **전용 연동**을 만들거나, 에이전트가 사람처럼 **웹 화면을 읽고 클릭**하는 것입니다. 전용 연동은 상대가 늘면 감당할 수 없고, 화면 조작은 버튼 위치만 바뀌어도 깨집니다. 게다가 화면에 카드 번호를 입력하려면 에이전트가 카드 번호를 알아야 합니다.

**4. 왜 에이전트가 카드 번호를 아는 것이 문제인가요?**
카드 번호를 다루는 시스템은 카드 업계 보안 표준인 PCI DSS의 적용을 받고, 카드 번호가 유출되면 그 피해가 한 가게에서 끝나지 않습니다. 언어 모델이 읽는 문맥이나 로그에 카드 번호가 남는 것도 막아야 합니다. 그래서 UCP는 결제 수단을 **토큰**(카드 번호 대신 주고받는 값)으로 바꾸는 일을 결제 전문 업체에 맡기고, 에이전트는 내용을 알 수 없는 토큰만 전달하게 했습니다.

**5. 토큰만 있으면 충분하지 않나요? 왜 동의의 증거까지 다루나요?**
기존 온라인 결제는 사람이 직접 화면을 보고 결제 버튼을 누른다고 가정합니다. 에이전트가 대신 결제하면 "사용자가 **이 조건**에 동의했는가"를 버튼 클릭으로 증명할 수 없습니다. UCP는 기본적으로 마지막 확인을 사람에게 돌려주고, 사람 없이 결제해야 할 때는 **AP2 확장**으로 가격과 조건에 묶인 전자서명을 남기게 합니다.

> 🎯 **사용하는 이유:** AI 에이전트와 쇼핑몰이 서로를 미리 몰라도, 하나의 공통 규칙으로 기능을 확인하고 주문과 결제를 끝내기 위해서입니다.
>
> 🎯 **극복한 문제:** 쇼핑몰마다 따로 연동하거나 화면을 흉내 내야 했던 방식의 N×M 연동 부담과, 에이전트에게 카드 번호를 맡겨야 했던 위험을 줄였습니다.

## 기본 개념: 장보기 심부름

> 🍳 **비유: 심부름꾼에게 장보기를 맡기기**
>
> 바쁜 나는 **심부름꾼**에게 장보기를 맡깁니다. 심부름꾼은 동네의 모든 가게를 알지 못합니다. 그래서 가게들은 문 앞에 **똑같은 양식의 안내판**을 세워 둡니다. "주문받습니다, 할인 쿠폰 받습니다, 결제는 이 은행 교환권으로 합니다."
>
> 심부름꾼은 안내판을 읽고 **주문서**를 씁니다. 돈을 낼 때는 내 지갑을 통째로 들고 가지 않습니다. 은행 창구에서 **이 가게에서 쓸 교환권**을 받아 건넬 뿐입니다. 비싼 물건이라 가게가 "주인분이 직접 확인해 주세요"라고 하면 나를 부릅니다. 정말 혼자 다녀와야 하는 심부름이라면 내 도장이 찍힌 **위임장**을 들고 갑니다.

이 비유는 UCP의 용어와 그대로 이어집니다. 표의 위쪽 네 줄이 UCP가 정의하는 역할이고, 그 아래는 이들이 주고받거나 미리 정해 두는 것입니다.

| UCP 용어 | 장보기 심부름 비유 | 설명 |
| --- | --- | --- |
| 플랫폼(Platform) | 심부름꾼 | 사용자를 대신해 가게의 기능을 쓰는 쪽. AI 에이전트, 앱 등 |
| 비즈니스(Business) | 가게 | 상품을 팔고 기능을 제공하는 쪽. 판매 책임자(Merchant of Record)로 남습니다 |
| 자격 증명 제공자(CP) | 교환권을 끊어 주는 은행 창구 | 결제 수단을 보관하고 토큰을 발급. Google Wallet, Apple Pay 등 |
| 결제 대행사(PSP) | 교환권을 돈으로 바꿔 주는 은행 창구 | 실제 승인과 정산을 처리. Stripe, Adyen 등 |
| 프로필(`/.well-known/ucp`) | 가게 앞 안내판 | 지원하는 기능, 접속 주소, 결제 방식, 공개키를 적은 JSON |
| 기능(Capability) | 안내판에 적힌 "주문받습니다" | 체크아웃(주문과 결제), 장바구니, 주문 조회처럼 버전이 붙은 기능 단위 |
| 확장(Extension) | "주문할 때 쿠폰도 받습니다" | 기본 기능에 덧붙이는 기능. 할인, 배송, AP2 등 |
| 체크아웃 세션 | 주문서 | 상품, 금액, 상태를 담은 거래 한 건 |
| 결제 핸들러(Payment Handler) | 교환권 사용 설명서 | 토큰을 어떻게 받고 처리하는지 정한 **규격**. 업체가 아닙니다 |
| 맨데이트(Mandate) | 도장 찍힌 위임장 | 사용자가 허락한 내용을 담은 서명된 증명서 |

자격 증명 제공자와 결제 대행사는 같은 회사일 수도 있고 다른 회사일 수도 있습니다. 이 글에서는 묶어서 "은행 창구"라고 부르겠습니다.

### 안내판 읽기: 기능 협상

가게는 안내판에 자기가 할 수 있는 일을 적습니다. 에이전트도 자기 프로필을 갖고 있고, 요청할 때마다 `UCP-Agent` 헤더로 그 주소를 알려 줍니다. 가게는 두 목록을 비교해 **둘 다 지원하는 것만** 이번 거래에 씁니다.

1. 이름이 같은 기능만 남깁니다.
2. 기능마다 **둘 다 가진 버전** 중 가장 최신 버전을 고릅니다. 겹치는 버전이 없으면 뺍니다.
3. 부모 기능이 빠진 확장은 함께 뺍니다. 주문을 못 받는데 주문용 쿠폰만 남을 수는 없습니다.
4. 더 빠질 것이 없을 때까지 3번을 반복합니다.

아래 그림에서 양쪽 목록 중 어떤 것이 가운데로 남고, 어떤 것이 빠지는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 300" role="img" aria-label="기능 협상. 가게는 주문받기, 쿠폰, 배송 추적을 지원하고 심부름꾼은 주문받기, 쿠폰, 위임장을 지원합니다. 양쪽에 모두 있는 주문받기와 쿠폰만 이번 거래에 쓰이고, 가게에만 있는 배송 추적과 심부름꾼에게만 있는 위임장은 빠집니다.">
<text class="dg-title" x="8" y="20">둘 다 할 줄 아는 것만 이번 거래에 씁니다</text>
<text class="dg-strong dg-center" x="106" y="50">가게 안내판</text>
<text class="dg-strong dg-center" x="320" y="50">이번 거래의 약속</text>
<text class="dg-strong dg-center" x="534" y="50">심부름꾼 프로필</text>
<rect class="dg-surface" x="16" y="68" width="180" height="40" rx="6"/><text class="dg-center" x="106" y="88">주문받기 (checkout)</text>
<rect class="dg-surface" x="16" y="118" width="180" height="40" rx="6"/><text class="dg-center" x="106" y="138">쿠폰 (discount)</text>
<rect class="dg-surface" x="16" y="168" width="180" height="40" rx="6"/><text class="dg-center" x="106" y="188">배송 추적 (order)</text>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="444" y="68" width="180" height="40" rx="6"/><text class="dg-center" x="534" y="88">주문받기 (checkout)</text><rect class="dg-surface" x="444" y="118" width="180" height="40" rx="6"/><text class="dg-center" x="534" y="138">쿠폰 (discount)</text><rect class="dg-surface" x="444" y="168" width="180" height="40" rx="6"/><text class="dg-center" x="534" y="188">위임장 (ap2_mandate)</text></g>
<g class="dg-on dg-on-35"><line class="dg-line" x1="196" y1="88" x2="230" y2="88"/><line class="dg-line" x1="410" y1="88" x2="444" y2="88"/><rect class="dg-b" x="230" y="68" width="180" height="40" rx="6"/><text class="dg-center dg-b-text" x="320" y="88">✓ 주문받기</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="196" y1="138" x2="230" y2="138"/><line class="dg-line" x1="410" y1="138" x2="444" y2="138"/><rect class="dg-b" x="230" y="118" width="180" height="40" rx="6"/><text class="dg-center dg-b-text" x="320" y="138">✓ 쿠폰 (주문의 확장)</text></g>
<g class="dg-on dg-on-75"><rect class="dg-cancel" x="16" y="168" width="180" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="106" y="188">✗ 심부름꾼이 모름</text><rect class="dg-cancel" x="444" y="168" width="180" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="534" y="188">✗ 가게가 모름</text></g>
<g class="dg-on dg-on-85"><rect class="dg-surface" x="16" y="236" width="608" height="40" rx="6"/><text class="dg-center" x="320" y="256">가게는 응답마다 ucp.capabilities에 확정된 기능과 버전을 적어 줍니다</text></g>
</svg>
<figcaption>그림 1. 기능 협상은 두 목록의 교집합입니다. 미리 만나 계약하지 않아도 무엇을 함께 할 수 있는지 정해집니다.</figcaption>
</figure>

기능 이름이 `dev.ucp.shopping.checkout`처럼 **도메인을 뒤집은 형태**인 데에도 이유가 있습니다. 도메인 주인만 자기 이름의 기능을 만들 수 있으므로 중앙 등록소 없이도 이름이 겹치지 않습니다. 에이전트는 기능의 스키마(데이터 형식을 정의한 문서) 주소가 이름 속 도메인과 맞는지 반드시 확인해야 합니다.

## 비슷한 방식과 비교

에이전트 결제를 다루는 이름이 여럿이라 헷갈리기 쉽습니다. 모두 같은 자리를 두고 다투는 것은 아니고, **맡는 층이 다릅니다.**

| 이름 | 맡는 일 | 비유 | UCP와의 관계 |
| --- | --- | --- | --- |
| 전용 API 연동 | 특정 쇼핑몰 하나와의 거래 | 가게마다 다른 주문 양식을 외움 | UCP가 대신하려는 방식 |
| 화면 조작 | 사람용 웹 화면을 읽고 클릭 | 가게에 들어가 직원 흉내를 냄 | UCP가 대신하려는 방식 |
| **UCP** | 상품 탐색부터 주문, 결제, 주문 이후까지의 공통 규칙 | 공통 안내판과 주문서 양식 | - |
| ACP (Agentic Commerce Protocol) | 구매자, 에이전트, 가게를 잇는 구매 규칙 | 다른 단체가 만든 주문서 양식 | 역할이 가장 많이 겹치는 표준. OpenAI와 Stripe가 관리하며 상태는 베타 |
| AP2 (Agent Payments Protocol) | 사용자가 허락했다는 증명 | 도장 찍힌 위임장 | UCP가 **확장으로 끌어다 씀** |
| x402 | HTTP 요청에 붙는 인터넷 결제 | 자판기에 동전 넣기 | API 호출 같은 자원에 값을 치르는 용도로, 주문서나 배송은 다루지 않음 |
| MCP, A2A | 에이전트가 도구나 다른 에이전트와 대화하는 통로 | 전화기 | UCP 메시지를 **실어 나르는 통로** |

UCP는 통신 방법을 하나로 못 박지 않습니다. 같은 체크아웃 기능을 REST(일반적인 웹 API 방식), MCP, A2A로 제공할 수 있고, 가게의 결제 화면을 에이전트 앱 안에 띄우는 임베디드 방식도 있습니다.

## 동작 순서: 원두 두 봉지가 결제되기까지

1. 에이전트가 가게의 `/.well-known/ucp`에서 안내판을 읽습니다.
2. 상품과 수량을 담아 주문서를 만듭니다. (`POST /checkout-sessions`)
3. 가게가 금액, 상태, 부족한 점(`messages`)을 채워 돌려줍니다.
4. 에이전트가 이메일이나 배송지 같은 빈칸을 채웁니다. (`PUT /checkout-sessions/{id}`)
5. 사용자가 신뢰할 수 있는 화면에서 최종 내용을 확인합니다.
6. 에이전트가 자격 증명 제공자(CP)에게서 토큰을 받습니다.
7. 토큰을 주문서에 붙여 제출합니다. (`POST /checkout-sessions/{id}/complete`)
8. 가게가 PSP로 결제하고, 완료된 주문서와 주문 번호를 돌려줍니다.

이 과정에서 이해의 열쇠가 되는 것은 **주문서의 상태**와 **토큰의 이동** 두 가지입니다.

### 주문서의 상태가 다음 할 일을 알려 준다

에이전트는 다음에 무엇을 할지 추측하지 않습니다. 가게가 돌려준 `status`를 보고 정합니다.

| `status` | 뜻 | 에이전트가 할 일 | 비유 |
| --- | --- | --- | --- |
| `incomplete` | 빠졌거나 틀린 정보가 있음 | `messages`를 보고 고쳐서 다시 보냄 | "연락처 칸이 비었어요" |
| `requires_escalation` | API만으로는 진행 불가, 사람이 필요함 | `continue_url`로 사용자를 넘김 | "주인분을 모셔 오세요" |
| `ready_for_complete` | 필요한 정보가 모두 모임 | 완료 요청 가능 | "이제 계산하시면 됩니다" |
| `complete_in_progress` | 완료 요청을 받아 처리 중 | 주문서를 조회하며 기다림 | "계산 중입니다" |
| `completed` | 주문 완료 | 주문 번호를 사용자에게 전달 | "영수증 여기 있습니다" |
| `canceled` | 취소되었거나 만료됨 | 필요하면 새 주문서 작성 | "이 주문서는 못 씁니다" |

아래 그림의 두 주문은 모두 이메일이 비어 `incomplete`로 시작합니다. 에이전트가 이메일을 채우고 나면 바로 결제할 수 있는 주문(위쪽 길)과 그래도 사람이 필요한 주문(아래쪽 길)이 어떻게 갈라지는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 320" role="img" aria-label="체크아웃 상태 변화. 원두 주문은 이메일이 없어 incomplete로 시작하고, 에이전트가 이메일을 채우면 ready_for_complete, 사용자가 확인하고 결제하면 completed가 됩니다. 35만 원 그라인더 주문은 이메일을 채워도 가게가 구매자 확인을 요구해 requires_escalation이 되고, 사용자가 continue_url로 가게 화면에서 직접 확인한 뒤 completed가 됩니다.">
<defs><pattern id="dg-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="dg-hatch-line" x1="0" y1="0" x2="0" y2="8"/></pattern></defs>
<text class="dg-title" x="8" y="20">원두 24,000원: 심부름꾼이 끝까지 처리</text>
<rect class="dg-idle" x="16" y="40" width="160" height="44" rx="6"/><text class="dg-center dg-idle-text" x="96" y="62">incomplete</text>
<text class="dg-label dg-center" x="96" y="102">이메일이 비어 있음</text>
<g class="dg-on dg-on-15"><line class="dg-line" x1="176" y1="62" x2="230" y2="62"/><polygon class="dg-arrowhead" points="230,56 240,62 230,68"/><rect class="dg-a" x="240" y="40" width="160" height="44" rx="6"/><text class="dg-center dg-a-text" x="320" y="62">ready_for_complete</text><text class="dg-label dg-center" x="320" y="102">에이전트가 빈칸을 채움</text></g>
<g class="dg-on dg-on-35"><line class="dg-line" x1="400" y1="62" x2="454" y2="62"/><polygon class="dg-arrowhead" points="454,56 464,62 454,68"/><rect class="dg-b" x="464" y="40" width="160" height="44" rx="6"/><text class="dg-center dg-b-text" x="544" y="62">✓ completed</text><text class="dg-label dg-center" x="544" y="102">사용자 확인 후 결제</text></g>
<line class="dg-sep" x1="0" y1="130" x2="640" y2="130"/>
<text class="dg-title" x="8" y="160">그라인더 350,000원: 중간에 사람을 부름</text>
<g class="dg-on dg-on-45"><rect class="dg-idle" x="16" y="180" width="160" height="44" rx="6"/><text class="dg-center dg-idle-text" x="96" y="202">incomplete</text><text class="dg-label dg-center" x="96" y="242">이메일이 비어 있음</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="176" y1="202" x2="230" y2="202"/><polygon class="dg-arrowhead" points="230,196 240,202 230,208"/><rect class="dg-idle" x="240" y="180" width="160" height="44" rx="6"/><text class="dg-center dg-idle-text" x="320" y="202">requires_escalation</text><text class="dg-label dg-center" x="320" y="242">가게: 고액이라 확인 필요</text></g>
<g class="dg-on dg-on-75"><rect class="dg-surface" x="210" y="264" width="220" height="40" rx="6"/><text class="dg-center" x="320" y="284">👤 continue_url로 사용자 이동</text></g>
<g class="dg-on dg-on-85"><line class="dg-line" x1="400" y1="202" x2="454" y2="202"/><polygon class="dg-arrowhead" points="454,196 464,202 454,208"/><rect class="dg-b" x="464" y="180" width="160" height="44" rx="6"/><text class="dg-center dg-b-text" x="544" y="202">✓ completed</text><text class="dg-label dg-center" x="544" y="242">사용자가 직접 마무리</text></g>
</svg>
<figcaption>그림 2. 가게가 상태로 다음 행동을 알려 줍니다. 사람에게 넘기는 길이 실패가 아니라 정상 흐름의 하나라는 점이 중요합니다.</figcaption>
</figure>

고칠 수 있는 문제인지는 `messages` 안의 `severity`가 알려 줍니다.

| `severity` | 뜻 | 에이전트가 할 일 |
| --- | --- | --- |
| `recoverable` | 에이전트가 고칠 수 있음 | 값을 고쳐 다시 요청 |
| `requires_buyer_input` | API로 받을 수 없는 정보를 구매자가 입력해야 함 | `continue_url`로 넘김 |
| `requires_buyer_review` | 정보는 다 모였지만 구매자 승인이 필요함 | `continue_url`로 넘김 |
| `unrecoverable` | 진행할 주문서 자체가 없음 | 새로 시작하거나 사용자에게 넘김 |

> 💡 품절이나 결제 거절 같은 **업무상 결과**는 HTTP 200에 `messages`로 담아 돌려줍니다. HTTP 오류 코드는 인증 실패, 중복 방지 키(실전 코드에서 다룹니다) 충돌 같은 **통신 규칙 위반**에 씁니다. 상태 코드만 보고 "200이니까 성공"이라고 판단하면 안 됩니다.

### 카드 번호는 심부름꾼의 손을 거치지 않는다

UCP는 결제 과정을 **협상 → 획득 → 완료** 세 단계로 나눕니다.

> 🍳 **비유: 지갑 대신 교환권**
>
> 가게 안내판에 "○○은행 교환권 받습니다"라고 적혀 있습니다(협상). 심부름꾼은 ○○은행 창구에 가서 교환권을 받습니다. 카드는 은행 금고에 그대로 있고, 심부름꾼은 봉투에 든 교환권만 받습니다(획득). 그 봉투를 가게에 건네면, 가게가 은행에서 돈으로 바꿉니다(완료).

아래 그림에서 **카드 번호가 어디에 머무는지**와 **토큰이 어느 방향으로 움직이는지**를 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="결제 토큰의 이동. 카드 번호는 은행 창구 안에만 있습니다. 1 가게가 심부름꾼에게 받을 수 있는 결제 방식을 알립니다. 2 심부름꾼이 은행 창구에 토큰을 요청합니다. 3 은행 창구가 토큰을 발급합니다. 4 심부름꾼이 토큰을 가게에 제출합니다. 5 가게가 은행 창구에 토큰으로 결제를 청구합니다. 6 승인되어 주문이 완료됩니다.">
<text class="dg-title" x="8" y="20">카드 번호는 은행 창구 밖으로 나오지 않습니다</text>
<rect class="dg-surface" x="220" y="40" width="200" height="72" rx="8"/><text class="dg-center dg-strong" x="320" y="62">은행 창구 (CP / PSP)</text><text class="dg-center" x="320" y="90">🔒 카드 번호 보관</text>
<rect class="dg-surface" x="16" y="224" width="180" height="60" rx="8"/><text class="dg-center dg-strong" x="106" y="244">심부름꾼</text><text class="dg-center dg-label" x="106" y="266">AI 에이전트</text>
<rect class="dg-surface" x="444" y="224" width="180" height="60" rx="8"/><text class="dg-center dg-strong" x="534" y="244">가게</text><text class="dg-center dg-label" x="534" y="266">비즈니스</text>
<g class="dg-on dg-on-15"><line class="dg-line" x1="444" y1="236" x2="206" y2="236"/><polygon class="dg-arrowhead" points="206,230 196,236 206,242"/><text class="dg-center dg-label" x="320" y="222">① 이 교환권 받아요 (핸들러)</text></g>
<g class="dg-on dg-on-25"><line class="dg-line" x1="76" y1="224" x2="76" y2="66"/><line class="dg-line" x1="75" y1="66" x2="210" y2="66"/><polygon class="dg-arrowhead" points="210,60 220,66 210,72"/><text class="dg-label" x="84" y="56">② 교환권 주세요</text></g>
<g class="dg-on dg-on-45"><line class="dg-line" x1="220" y1="96" x2="135" y2="96"/><line class="dg-line" x1="136" y1="96" x2="136" y2="214"/><polygon class="dg-arrowhead" points="130,214 136,224 142,214"/><rect class="dg-a" x="146" y="140" width="116" height="34" rx="6"/><text class="dg-center dg-a-text" x="204" y="157">③ 🎫 토큰</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="196" y1="272" x2="434" y2="272"/><polygon class="dg-arrowhead" points="434,266 444,272 434,278"/><rect class="dg-a" x="250" y="255" width="140" height="34" rx="6"/><text class="dg-center dg-a-text" x="320" y="272">④ 🎫 토큰 제출</text></g>
<g class="dg-on dg-on-65"><line class="dg-line" x1="504" y1="224" x2="504" y2="76"/><line class="dg-line" x1="505" y1="76" x2="430" y2="76"/><polygon class="dg-arrowhead" points="430,70 420,76 430,82"/><rect class="dg-a" x="380" y="140" width="116" height="34" rx="6"/><text class="dg-center dg-a-text" x="438" y="157">⑤ 🎫 청구</text></g>
<g class="dg-on dg-on-85"><rect class="dg-b" x="444" y="292" width="180" height="32" rx="6"/><text class="dg-center dg-b-text" x="534" y="308">⑥ ✓ 승인, 주문 완료</text></g>
</svg>
<figcaption>그림 3. 심부름꾼과 가게 사이에서 결제 정보는 가게 쪽으로만 흐릅니다. 가게는 받은 토큰을 응답에 다시 실어 보내면 안 됩니다.</figcaption>
</figure>

토큰에는 `handler_id`가 함께 붙습니다. 가게는 이 값으로 어떤 종류의 교환권인지 확인하고, 안내판에 적은 적 없는 핸들러라면 거절해야 합니다.

> 💡 결제 핸들러는 회사 이름이 아니라 **규격**입니다. `com.google.pay`는 "Google Pay 토큰을 이렇게 받고 이렇게 처리한다"는 설명서이고, 그 토큰으로 실제 돈을 옮기는 곳은 가게가 계약한 PSP입니다. 토큰이 어느 가게에서 얼마까지 통하는지도 핸들러마다 다르므로 규격을 확인해야 합니다. 명세는 에이전트가 원래 카드 번호를 만지지 않도록 권고하지만, 모든 핸들러가 이를 강제하는 것은 아닙니다.

### 혼자 다녀오는 심부름: AP2 위임장

기본 UCP에서 에이전트는 주문서를 채울 수는 있어도 **마지막 확정은 사람이** 신뢰할 수 있는 화면에서 해야 합니다. 언어 모델이 만든 대화창이 아니라, 정해진 대로만 동작하는 화면이어야 합니다. 예외는 AP2 맨데이트 확장(`dev.ucp.common.payment.ap2_mandate`)을 양쪽이 모두 지원할 때입니다.

> 🍳 **비유: 가게 도장 위에 찍는 내 도장**
>
> 가게가 먼저 주문서에 "이 물건을 이 값에 팔겠습니다"라는 **가게 도장**을 찍습니다. 나는 그 도장까지 찍힌 주문서를 보고 **내 도장**을 찍어 위임장을 만듭니다. 누군가 나중에 금액을 고치면 도장이 맞지 않습니다. 가게는 "그 값에 판 적 없다"고 할 수 없고, 나는 "그걸 사라고 한 적 없다"고 할 수 없습니다.

비유의 도장이 **전자서명**입니다. 서명한 뒤에 내용이 바뀌면 확인 과정에서 드러납니다.

위임장은 두 장입니다. 받는 사람이 다르기 때문입니다.

| 맨데이트 | 무엇을 증명하나 | 누가 확인하나 | 요청 안의 위치 |
| --- | --- | --- | --- |
| 체크아웃 맨데이트 | 이 상품과 금액의 주문서에 동의했음 | 가게 | `ap2.checkout_mandate` |
| 결제 맨데이트 | 이 주문에 돈을 쓰는 것을 허락했음 | 결제 처리 쪽 | `payment.instruments[*].credential.token` |

아래 그림에서 서명이 겹겹이 쌓이는 순서와, 금액이 바뀌었을 때 어디에서 걸리는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 310" role="img" aria-label="AP2 서명 흐름. 가게가 24,000원 주문서를 만들고 가게 서명을 붙입니다. 사용자가 신뢰할 수 있는 화면에서 내용을 확인하고 서명해 체크아웃 맨데이트를 만듭니다. 가게는 자기 서명, 사용자 서명, 현재 주문서와의 일치를 확인하고 주문을 완료합니다. 누군가 금액을 240,000원으로 바꾸면 서명이 맞지 않아 거절됩니다.">
<text class="dg-title" x="8" y="20">가게 도장 위에 내 도장을 찍습니다</text>
<rect class="dg-surface" x="16" y="40" width="172" height="130" rx="8"/><text class="dg-center dg-strong" x="102" y="60">① 가게</text><text class="dg-center" x="102" y="86">주문서 24,000원</text>
<g class="dg-on dg-on-15"><rect class="dg-a" x="32" y="116" width="140" height="36" rx="6"/><text class="dg-center dg-a-text" x="102" y="134">🔏 가게 서명</text></g>
<g class="dg-on dg-on-25"><line class="dg-line" x1="188" y1="105" x2="224" y2="105"/><polygon class="dg-arrowhead" points="224,99 234,105 224,111"/><rect class="dg-surface" x="234" y="40" width="172" height="130" rx="8"/><text class="dg-center dg-strong" x="320" y="60">② 나 (신뢰 화면)</text><text class="dg-center" x="320" y="86">24,000원 + 🔏</text></g>
<g class="dg-on dg-on-45"><rect class="dg-b" x="250" y="116" width="140" height="36" rx="6"/><text class="dg-center dg-b-text" x="320" y="134">✍ 사용자 서명</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="406" y1="105" x2="442" y2="105"/><polygon class="dg-arrowhead" points="442,99 452,105 442,111"/><rect class="dg-surface" x="452" y="40" width="172" height="130" rx="8"/><text class="dg-center dg-strong" x="538" y="60">③ 가게가 확인</text><text class="dg-center" x="538" y="84">서명 두 개 유효?</text><text class="dg-center" x="538" y="104">현재 주문서와 같음?</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="468" y="122" width="140" height="36" rx="6"/><text class="dg-center dg-b-text" x="538" y="140">✓ 주문 완료</text></g>
<line class="dg-sep" x1="0" y1="192" x2="640" y2="192"/>
<text class="dg-title" x="8" y="218">중간에 금액이 바뀌었다면</text>
<g class="dg-on dg-on-75"><rect class="dg-idle" x="16" y="238" width="260" height="44" rx="6"/><text class="dg-center dg-idle-text" x="146" y="260">24,000원 → 240,000원 + 옛 서명</text></g>
<g class="dg-on dg-on-85"><line class="dg-line-bad" x1="276" y1="260" x2="352" y2="260"/><rect class="dg-bad" x="352" y="238" width="272" height="44" rx="6"/><text class="dg-center dg-bad-text" x="488" y="260">✗ 서명이 내용과 맞지 않아 거절</text></g>
</svg>
<figcaption>그림 4. 사용자 서명이 가게 서명까지 감싸므로, 양쪽 모두 같은 조건에 동의했다는 증거가 남습니다.</figcaption>
</figure>

그림 4는 사용자가 완성된 주문서를 직접 보고 서명하는 경우입니다. 사용자가 그 자리에 없을 때도 방법이 있습니다. AP2에서는 사용자가 **조건**에 먼저 서명한 위임장(open mandate)을 주고, 에이전트가 그 조건에 맞는 주문서에 자기 키로 서명할 수 있습니다. 🍳 "3만 원 안에서 원두만 사 오라"고 적힌 위임장을 들려 보내는 셈입니다. 확인하는 쪽은 최종 주문이 그 조건 안에 있는지까지 검사합니다.

한번 AP2를 쓰기로 협상되면 그 거래는 끝까지 AP2로 진행해야 합니다. 위임장 없는 완료 요청은 `mandate_required` 오류로 거절해야 하고, 보호 없는 일반 흐름으로 되돌아갈 수 없습니다.

## 실전 준비물

이제부터는 개발자를 위한 실전 코드입니다. UCP `2026-08-25`, JDK 21, Kotlin 2.5.0, Spring Boot 4.2.1 버전 기준입니다.

원두 가게(비즈니스)와 심부름꾼(플랫폼)을 모두 만들어 봅니다. **흐름을 이해하기 위해 줄인 코드이고, 명세 전체를 구현한 것은 아닙니다.** 빠진 부분은 [알아둘 점](#알아둘-점)에 정리했습니다.

```kotlin
// build.gradle.kts
plugins {
    kotlin("jvm") version "2.5.0"
    kotlin("plugin.spring") version "2.5.0"
    id("org.springframework.boot") version "4.2.1"
    id("io.spring.dependency-management") version "1.1.7"
}

repositories {
    mavenCentral()
}

kotlin {
    jvmToolchain(21)
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("tools.jackson.module:jackson-module-kotlin")
    implementation("io.github.erdtman:java-json-canonicalization:1.1")
}
```

JSON 필드 이름은 `line_items`처럼 스네이크 케이스를 씁니다. Kotlin의 `lineItems`를 자동으로 바꾸도록 설정합니다.

```properties
# src/main/resources/application.properties
spring.jackson.property-naming-strategy=SNAKE_CASE
spring.jackson.default-property-inclusion=non_null
```

## 기본 사용: 안내판 세우기

가게는 `/.well-known/ucp`에 프로필을 공개합니다. 접속 주소(`services`), 기능(`capabilities`), 결제 방식(`payment_handlers`) 세 가지를 적습니다.

```kotlin
// src/main/kotlin/ucp/ProfileController.kt
package ucp

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

const val UCP_VERSION = "2026-08-25"
const val HANDLER_ID = "demo_wallet_1"

@RestController
class ProfileController {
    private val base = "https://ucp.dev/$UCP_VERSION"

    @GetMapping("/.well-known/ucp")
    fun profile() = mapOf(
        "ucp" to mapOf(
            "version" to UCP_VERSION,
            // 어디로 말을 걸면 되는가
            "services" to mapOf(
                "dev.ucp.shopping" to listOf(
                    mapOf(
                        "version" to UCP_VERSION,
                        "spec" to "$base/specification/overview/",
                        "transport" to "rest",
                        "schema" to "$base/services/shopping/rest.openapi.json",
                        "endpoint" to "http://localhost:8080/ucp/v1",
                    ),
                ),
            ),
            // 무엇을 할 수 있는가
            "capabilities" to mapOf(
                "dev.ucp.shopping.checkout" to listOf(
                    mapOf(
                        "version" to UCP_VERSION,
                        "spec" to "$base/specification/shopping/checkout",
                        "schema" to "$base/schemas/shopping/checkout.json",
                    ),
                ),
            ),
            // 무엇으로 돈을 받는가
            "payment_handlers" to mapOf(
                "com.example.demo_wallet" to listOf(
                    mapOf(
                        "id" to HANDLER_ID,
                        "version" to UCP_VERSION,
                        "spec" to "https://example.com/specs/demo_wallet",
                        "schema" to "https://example.com/schemas/demo_wallet.json",
                        "available_instruments" to listOf(mapOf("type" to "card")),
                    ),
                ),
            ),
        ),
    )
}
```

| 필드 | 하는 일 | 비유 |
| --- | --- | --- |
| `services` | 통신 방식(REST, MCP 등)과 주소 안내 | "주문은 1번 계산대로 오세요" |
| `capabilities` | 지원하는 기능과 버전 | "주문받습니다" |
| `payment_handlers` | 받을 수 있는 결제 방식 | "이 은행 교환권 받습니다" |
| `payment_handlers.*.id` | 결제 요청의 `handler_id`와 맞춰 볼 값 | 교환권에 적힌 종류 번호 |
| `keys` (이 예제에서는 생략) | 서명을 확인할 공개키 목록 | 가게 도장의 견본 |

> 💡 실제 서비스의 `endpoint`는 반드시 HTTPS여야 합니다. `http://localhost`는 내 컴퓨터에서 실습하기 위한 값입니다.

## 기본 사용: 주문서 만들고 결제하기

먼저 주고받을 데이터의 모양입니다.

```kotlin
// src/main/kotlin/ucp/Checkout.kt
package ucp

import com.fasterxml.jackson.annotation.JsonProperty

enum class Status {
    @JsonProperty("incomplete") INCOMPLETE,
    @JsonProperty("requires_escalation") REQUIRES_ESCALATION,
    @JsonProperty("ready_for_complete") READY_FOR_COMPLETE,
    @JsonProperty("completed") COMPLETED,
}

// 요청
data class CheckoutRequest(val lineItems: List<LineItemRequest>, val buyer: Buyer? = null)
data class LineItemRequest(val item: ItemRef, val quantity: Long)
data class ItemRef(val id: String)
data class Buyer(val email: String? = null)

data class CompleteRequest(val payment: Payment)
data class Payment(val instruments: List<Instrument>)
data class Instrument(val id: String, val handlerId: String, val type: String, val credential: Credential)
data class Credential(val type: String, val token: String) {
    override fun toString() = "Credential(type=$type, token=***)" // 로그에 토큰이 남지 않게
}

// 응답
data class Checkout(
    val ucp: Map<String, Any>,
    val id: String,
    val status: Status,
    val currency: String,
    val lineItems: List<LineItem>,
    val totals: List<Total>,
    val messages: List<Message> = emptyList(),
    val buyer: Buyer? = null,
    val continueUrl: String? = null,
    val order: Order? = null,
    val links: List<Link> = listOf(Link("terms_of_service", "https://shop.example.com/terms")),
)
data class LineItem(val id: String, val item: Item, val quantity: Long, val totals: List<Total>)
data class Item(val id: String, val title: String, val price: Long)
data class Total(val type: String, val amount: Long)
data class Message(
    val type: String, val code: String, val severity: String, val content: String, val path: String? = null,
)
data class Order(val id: String, val permalinkUrl: String)
data class Link(val type: String, val url: String)
```

`data class`는 `toString()`을 자동으로 만들어 주는데, 그대로 두면 로그에 토큰이 찍힙니다. 그래서 `Credential`만 직접 덮어썼습니다.

금액은 정수이고 **통화의 최소 단위**로 적습니다. 달러는 센트 단위라 `2500`이 25달러이지만, 원화는 소수 단위가 없어서 `12000`이 그대로 12,000원입니다. 모든 통화를 100으로 나누면 원화 금액이 100분의 1로 보이는 사고가 납니다.

다음은 가게의 핵심 로직입니다. 상태는 에이전트가 보내는 값이 아니라 **가게가 매번 계산하는 값**입니다.

```kotlin
// src/main/kotlin/ucp/CheckoutService.kt
package ucp

import org.springframework.stereotype.Component
import org.springframework.stereotype.Service
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/** 결제 대행사(PSP). 토큰을 실제 돈으로 바꾸는 곳 */
interface PaymentGateway {
    fun charge(token: String, amount: Long, currency: String): Boolean
}

@Component
class FakePaymentGateway : PaymentGateway {
    override fun charge(token: String, amount: Long, currency: String) = token.startsWith("tok_")
}

@Service
class CheckoutService(private val gateway: PaymentGateway) {
    private val catalog = listOf(
        Item("beans_200g", "원두 200g", 12_000),
        Item("grinder", "전동 그라인더", 350_000),
    ).associateBy { it.id }
    private val sessions = ConcurrentHashMap<String, Checkout>()

    fun create(request: CheckoutRequest): Checkout =
        evaluate("chk_${UUID.randomUUID()}", request).also { sessions[it.id] = it }

    fun get(id: String): Checkout? = sessions[id]

    /** PUT은 부분 수정이 아니라 전체 교체다 */
    fun update(id: String, request: CheckoutRequest): Checkout? =
        sessions.computeIfPresent(id) { _, current ->
            if (current.status == Status.COMPLETED) current else evaluate(id, request)
        }

    /** computeIfPresent가 같은 주문서의 동시 결제를 한 줄로 세운다 */
    fun complete(id: String, request: CompleteRequest): Checkout? =
        sessions.computeIfPresent(id) { _, current ->
            if (current.status != Status.READY_FOR_COMPLETE) return@computeIfPresent current

            val instrument = request.payment.instruments.singleOrNull()
            val total = current.totals.first { it.type == "total" }.amount
            val paid = instrument?.handlerId == HANDLER_ID &&
                gateway.charge(instrument.credential.token, total, current.currency)

            if (paid) {
                val orderId = "ord_${UUID.randomUUID()}"
                current.copy(
                    status = Status.COMPLETED,
                    messages = emptyList(),
                    continueUrl = null,
                    order = Order(orderId, "https://shop.example.com/orders/$orderId"),
                )
            } else {
                current.copy(
                    messages = listOf(
                        Message("error", "payment_failed", "recoverable", "결제가 승인되지 않았습니다. 다른 결제 수단을 써 주세요."),
                    ),
                )
            }
        }

    /** 상태는 요청이 아니라 가게가 계산한다 */
    private fun evaluate(id: String, request: CheckoutRequest): Checkout {
        val lines = request.lineItems.mapIndexed { i, line ->
            val item = requireNotNull(catalog[line.item.id]) { "없는 상품: ${line.item.id}" }
            require(line.quantity > 0) { "수량은 1 이상이어야 합니다" }
            val amount = Math.multiplyExact(item.price, line.quantity)
            LineItem("li_${i + 1}", item, line.quantity, listOf(Total("subtotal", amount), Total("total", amount)))
        }
        val total = lines.sumOf { line -> line.totals.first { it.type == "total" }.amount }

        val messages = buildList {
            if (request.buyer?.email.isNullOrBlank()) {
                add(Message("error", "missing", "recoverable", "구매자 이메일이 필요합니다.", "$.buyer.email"))
            }
            if (total >= 300_000) {
                add(Message("error", "high_value_order", "requires_buyer_review", "30만 원 이상 주문은 구매자가 직접 확인해야 합니다."))
            }
        }
        val status = when {
            messages.any { it.severity == "recoverable" } -> Status.INCOMPLETE
            messages.isNotEmpty() -> Status.REQUIRES_ESCALATION
            else -> Status.READY_FOR_COMPLETE
        }
        return Checkout(
            ucp = mapOf(
                "version" to UCP_VERSION,
                "status" to "success",
                "capabilities" to mapOf("dev.ucp.shopping.checkout" to listOf(mapOf("version" to UCP_VERSION))),
                "payment_handlers" to mapOf(
                    "com.example.demo_wallet" to listOf(
                        mapOf(
                            "id" to HANDLER_ID,
                            "version" to UCP_VERSION,
                            "available_instruments" to listOf(mapOf("type" to "card")),
                        ),
                    ),
                ),
            ),
            id = id,
            status = status,
            currency = "KRW",
            lineItems = lines,
            totals = listOf(Total("subtotal", total), Total("total", total)),
            messages = messages,
            buyer = request.buyer,
            continueUrl = "https://shop.example.com/checkout-sessions/$id",
        )
    }
}
```

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `evaluate(...)` | 가격과 상태를 가게의 상품 정보로 계산 | 가격표는 가게 것만 믿음 |
| `update` = 전체 교체 | 빠진 필드는 지워진 것으로 봄 | 주문서를 고치지 않고 새로 씀 |
| `current.status != READY_FOR_COMPLETE` | 준비 안 된 주문의 결제 차단 | 빈칸 있는 주문서는 계산 안 함 |
| `instrument?.handlerId == HANDLER_ID` | 안내판에 없는 결제 방식 거절 | 모르는 은행의 교환권은 안 받음 |
| `singleOrNull()` | 결제 수단이 정확히 하나인지 확인 | 분할 결제 확장이 없으면 교환권은 한 장만 |

마지막은 HTTP 요청을 받는 컨트롤러입니다. 결제 완료 요청에서는 **같은 요청이 두 번 와도 한 번만 결제**되어야 합니다.

```kotlin
// src/main/kotlin/ucp/CheckoutController.kt
package ucp

import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import tools.jackson.databind.ObjectMapper
import tools.jackson.module.kotlin.readValue
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap

@RestController
@RequestMapping("/ucp/v1/checkout-sessions")
class CheckoutController(
    private val service: CheckoutService,
    private val mapper: ObjectMapper,
) {
    private class Saved(val bodyHash: String, val response: Checkout)
    private val processed = ConcurrentHashMap<String, Saved>()

    @PostMapping
    fun create(
        @RequestHeader("UCP-Agent") agent: String, // 모든 요청에 필수
        @RequestBody request: CheckoutRequest,
    ): ResponseEntity<Checkout> = ResponseEntity.status(HttpStatus.CREATED).body(service.create(request))

    @GetMapping("/{id}")
    fun get(@RequestHeader("UCP-Agent") agent: String, @PathVariable id: String): ResponseEntity<Checkout> =
        ResponseEntity.ofNullable(service.get(id))

    @PutMapping("/{id}")
    fun update(
        @RequestHeader("UCP-Agent") agent: String,
        @PathVariable id: String,
        @RequestBody request: CheckoutRequest,
    ): ResponseEntity<Checkout> = ResponseEntity.ofNullable(service.update(id, request))

    @PostMapping("/{id}/complete")
    fun complete(
        @RequestHeader("UCP-Agent") agent: String,
        @RequestHeader("Idempotency-Key") key: String,
        @PathVariable id: String,
        @RequestBody body: ByteArray, // 해시를 비교하려고 원본 바이트로 받는다
    ): ResponseEntity<Checkout> {
        val hash = MessageDigest.getInstance("SHA-256").digest(body).toHexString()
        // 같은 키가 동시에 들어와도 결제는 한 번만 실행된다
        val saved = processed.compute("$agent|$id|$key") { _, old ->
            old ?: service.complete(id, mapper.readValue<CompleteRequest>(body))?.let { Saved(hash, it) }
        } ?: return ResponseEntity.notFound().build()

        return if (saved.bodyHash == hash) ResponseEntity.ok(saved.response)
        else ResponseEntity.status(HttpStatus.CONFLICT).build()
    }
}
```

> 🍳 **비유: 접수 번호가 찍힌 주문서**
>
> 심부름꾼이 계산을 부탁했는데 주변이 시끄러워 대답을 못 들었습니다. 다시 부탁하면 두 번 계산될 수 있습니다. 그래서 주문서에 **접수 번호**를 적습니다. 같은 번호가 또 오면 가게는 다시 계산하지 않고 아까 준 영수증을 보여 줍니다. 번호는 같은데 내용이 다르면 받지 않습니다.

접수 번호가 `Idempotency-Key`입니다. 명세는 결과를 최소 24시간 보관하고, 본문이 다르면 `409 Conflict`로 거절하라고 정합니다. 다음은 예제 서버에 직접 요청을 보내 확인한 결과입니다.

```text
같은 키 + 같은 본문  → 200, 처음과 똑같은 응답
같은 키 + 다른 본문  → 409
```

> 💡 완료 요청의 응답을 받지 못했다면 곧바로 다시 결제하지 말고, 먼저 `GET`으로 주문서의 상태를 확인해야 합니다. 그래도 알 수 없을 때만 **같은 키와 같은 본문**으로 다시 보냅니다.

## 심화 1: 심부름꾼 만들기

이제 에이전트 쪽입니다. 언어 모델은 "무엇을 살지"를 정하고, 아래 코드는 정해진 규칙대로 주문을 진행합니다. 결제처럼 틀리면 안 되는 일은 모델의 판단이 아니라 **평범한 코드**가 맡는 편이 안전합니다.

```kotlin
// src/main/kotlin/ucp/ShoppingAgent.kt
package ucp

import org.springframework.http.MediaType
import org.springframework.web.client.RestClient
import org.springframework.web.client.body
import java.util.UUID

/** 결제 수단 제공자에게서 이번 결제에 쓸 토큰을 받아 온다 */
fun interface Wallet {
    fun issueToken(handlerId: String, amount: Long, currency: String): String
}

sealed interface Result {
    data class Ordered(val orderId: String) : Result
    data class NeedsHuman(val url: String, val reason: String) : Result
    data class Failed(val reason: String) : Result
}

class ShoppingAgent(
    private val http: RestClient,
    private val wallet: Wallet,
    private val userEmail: String,
    private val userConfirms: (Checkout) -> Boolean, // 에이전트가 아니라 신뢰할 수 있는 화면이 묻는다
) {
    private val path = "/ucp/v1/checkout-sessions"

    fun buy(itemId: String, quantity: Long): Result {
        val request = CheckoutRequest(listOf(LineItemRequest(ItemRef(itemId), quantity)))
        var checkout = http.post().uri(path).json(request)

        // 에이전트가 고칠 수 있는 문제는 스스로 고친다
        if (checkout.messages.any { it.severity == "recoverable" && it.path == "$.buyer.email" }) {
            checkout = http.put().uri("$path/${checkout.id}").json(request.copy(buyer = Buyer(userEmail)))
        }

        return when (checkout.status) {
            Status.READY_FOR_COMPLETE -> pay(checkout)
            Status.REQUIRES_ESCALATION ->
                Result.NeedsHuman(checkout.continueUrl!!, checkout.messages.first().content)
            else -> Result.Failed(checkout.messages.joinToString { it.content })
        }
    }

    private fun pay(checkout: Checkout): Result {
        if (!userConfirms(checkout)) return Result.Failed("사용자가 승인하지 않았습니다")

        val total = checkout.totals.first { it.type == "total" }.amount
        val token = wallet.issueToken(HANDLER_ID, total, checkout.currency)
        val payment = Payment(listOf(Instrument("pi_1", HANDLER_ID, "card", Credential("PAYMENT_GATEWAY", token))))

        val done = http.post().uri("$path/${checkout.id}/complete")
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .json(CompleteRequest(payment))

        return done.order?.let { Result.Ordered(it.id) }
            ?: Result.Failed(done.messages.joinToString { it.content })
    }

    private fun RestClient.RequestBodySpec.json(body: Any): Checkout =
        header("UCP-Agent", """profile="https://agent.example/profile.json"""")
            .contentType(MediaType.APPLICATION_JSON)
            .body(body)
            .retrieve()
            .body<Checkout>()!!
}
```

`sealed interface`로 결과를 세 가지로 묶어 두면, `when`으로 처리할 때 빠뜨린 경우를 컴파일러가 알려 줍니다. 사람을 부르는 것도 정상적인 결과이므로 `NeedsHuman`을 `Failed`와 따로 두었습니다.

다음은 원두와 그라인더를 각각 사 보고, 마지막에는 지갑이 잘못된 토큰을 주게 해 본 결과입니다.

```text
원두:     Ordered(orderId=ord_147c72c8-…)
그라인더: NeedsHuman(url=https://shop.example.com/checkout-sessions/chk_30970c19-…,
                    reason=30만 원 이상 주문은 구매자가 직접 확인해야 합니다.)
거절:     Failed(reason=결제가 승인되지 않았습니다. 다른 결제 수단을 써 주세요.)
```

> 💡 `RestClient`는 기본 설정만으로는 `application.properties`의 스네이크 케이스 설정을 따르지 않습니다. 스프링이 만든 `JsonMapper`를 메시지 변환기로 넣어 주어야 `lineItems`가 `line_items`로 나갑니다.

## 심화 2: 기능 협상 구현하기

그림 1의 교집합 계산을 함수 하나로 옮긴 것입니다.

```kotlin
// src/main/kotlin/ucp/Negotiation.kt
package ucp

data class Capability(val name: String, val versions: Set<String>, val extends: Set<String> = emptySet())

/** 가게와 에이전트가 둘 다 지원하는 기능과 그 버전을 고른다 */
fun negotiate(business: List<Capability>, platform: List<Capability>): Map<String, String> {
    val platformByName = platform.associateBy { it.name }

    // ① 이름이 같은 기능에서 ② 둘 다 가진 버전 중 가장 최신을 고른다
    val agreed = business.mapNotNull { mine ->
        val common = mine.versions intersect platformByName[mine.name]?.versions.orEmpty()
        common.maxOrNull()?.let { mine to it }
    }.toMap().toMutableMap()

    // ③ 부모가 빠진 확장을 제거하고 ④ 더 이상 빠질 것이 없을 때까지 반복한다
    do {
        val names = agreed.keys.map { it.name }.toSet()
        val removed = agreed.keys.removeIf { it.extends.isNotEmpty() && it.extends.none(names::contains) }
    } while (removed)

    return agreed.mapKeys { it.key.name }
}
```

버전이 `2026-08-25` 같은 날짜 형식이라 문자열로 비교해도 최신 버전을 고를 수 있습니다. 그림 1과 비슷하게, 가게만 `order`를 지원하는 상황을 넣어 봅니다.

```kotlin
val old = "2026-04-08"
val new = "2026-08-25"
val checkout = "dev.ucp.shopping.checkout"

val agreed = negotiate(
    business = listOf(
        Capability(checkout, setOf(old, new)),
        Capability("dev.ucp.shopping.discount", setOf(new), extends = setOf(checkout)),
        Capability("dev.ucp.shopping.order", setOf(new)),
    ),
    platform = listOf(
        Capability(checkout, setOf(old, new)),
        Capability("dev.ucp.shopping.discount", setOf(new), extends = setOf(checkout)),
    ),
)
println(agreed)
```

```text
{dev.ucp.shopping.checkout=2026-08-25, dev.ucp.shopping.discount=2026-08-25}
```

체크아웃의 버전이 서로 맞지 않으면 체크아웃이 빠지고, 그 확장인 할인도 함께 빠져 빈 결과가 나옵니다.

## 심화 3: 가게 도장 찍기

AP2 확장에서 가게가 주문서에 붙이는 서명(`ap2.merchant_authorization`)입니다. 서명의 원리는 [RSA 글](/posts/rsa-encryption/)의 "봉인"과 같고, 여기서는 타원곡선 방식인 ES256을 씁니다.

까다로운 점은 JSON입니다. 필드 순서나 공백이 달라져도 뜻은 같지만 바이트는 달라져서 서명이 깨집니다. 그래서 서명하기 전에 **JCS(RFC 8785)** 라는 규칙으로 JSON을 한 가지 모양으로 정리합니다. 🍳 글씨체가 달라도 같은 주문서로 읽히도록 정해진 양식에 옮겨 적은 뒤 도장을 찍는 것입니다.

```kotlin
// src/main/kotlin/ucp/MerchantAuthorization.kt
package ucp

import org.erdtman.jcs.JsonCanonicalizer
import tools.jackson.databind.ObjectMapper
import tools.jackson.databind.node.ObjectNode
import java.security.PrivateKey
import java.security.PublicKey
import java.security.Signature
import java.util.Base64

private val b64 = Base64.getUrlEncoder().withoutPadding()
private val mapper = ObjectMapper()

/** 서명 대상: ap2 필드를 뺀 주문서 전체를 RFC 8785(JCS)로 정규화한 바이트 */
private fun signingInput(header: String, checkoutJson: String): ByteArray {
    val payload = (mapper.readTree(checkoutJson) as ObjectNode).apply { remove("ap2") }
    val canonical = JsonCanonicalizer(payload.toString()).encodedUTF8
    return "$header.${b64.encodeToString(canonical)}".toByteArray()
}

/** 가게가 "이 조건으로 팔겠다"고 찍는 도장. 결과는 <header>..<signature> 형태 */
fun signCheckout(checkoutJson: String, key: PrivateKey, kid: String): String {
    val header = b64.encodeToString("""{"alg":"ES256","kid":"$kid"}""".toByteArray())
    val signature = Signature.getInstance("SHA256withECDSAinP1363Format").run {
        initSign(key)
        update(signingInput(header, checkoutJson))
        sign()
    }
    return "$header..${b64.encodeToString(signature)}"
}

fun verifyCheckout(checkoutJson: String, jws: String, key: PublicKey): Boolean {
    val parts = jws.split(".")
    if (parts.size != 3 || parts[1].isNotEmpty()) return false
    val header = mapper.readTree(Base64.getUrlDecoder().decode(parts[0]))
    if (header["alg"]?.asString() != "ES256") return false // 알고리즘 바꿔치기 차단

    return Signature.getInstance("SHA256withECDSAinP1363Format").run {
        initVerify(key)
        update(signingInput(parts[0], checkoutJson))
        verify(Base64.getUrlDecoder().decode(parts[2]))
    }
}
```

`SHA256withECDSAinP1363Format`은 JWS(JSON 기반 서명 표준)가 요구하는 서명 형식입니다. 흔히 쓰는 `SHA256withECDSA`는 다른 형식(DER)으로 결과를 내기 때문에 JWS 검증기에서 실패합니다.

```kotlin
val keys = KeyPairGenerator.getInstance("EC")
    .apply { initialize(ECGenParameterSpec("secp256r1")) }
    .generateKeyPair()

val original = """{"id":"chk_1","currency":"KRW","totals":[{"type":"total","amount":24000}]}"""
val reordered = """{ "currency":"KRW", "totals":[{"amount":24000,"type":"total"}], "id":"chk_1" }"""
val tampered = original.replace("24000", "2400")

val jws = signCheckout(original, keys.private, kid = "shop_2026")
println("원본: ${verifyCheckout(original, jws, keys.public)}")
println("순서만 바뀐 JSON: ${verifyCheckout(reordered, jws, keys.public)}")
println("금액을 바꾼 JSON: ${verifyCheckout(tampered, jws, keys.public)}")
```

```text
원본: true
순서만 바뀐 JSON: true
금액을 바꾼 JSON: false
```

이 코드는 가게 쪽 서명까지만 다룹니다. 사용자 쪽 맨데이트는 SD-JWT라는 형식을 쓰며 [AP2 명세](https://github.com/google-agentic-commerce/AP2/blob/main/docs/ap2/specification.md)가 따로 정의합니다. 검증할 항목이 많으므로 직접 만들기보다 AP2 저장소의 SDK(Python)를 참고하는 편이 안전합니다.

## 알아둘 점

- **UCP는 돈을 옮기지 않습니다.** UCP는 주문과 결제의 대화 규칙이고, 실제 승인과 정산은 여전히 PSP와 카드사가 합니다. 가게는 PSP 계약을 그대로 유지해야 합니다.
- **표준이 빠르게 바뀝니다.** 2026년에만 `01-11`, `01-23`, `04-08`, `08-25` 버전이 나왔고, `08-25`에는 스키마 위치, 결제 확장 이름, 배송 필드가 바뀌는 호환되지 않는 변경이 들어 있습니다. 예전 자료에 나오는 `signing_keys` 필드도 `keys`로 통합되었습니다. 연동할 상대가 어느 버전을 쓰는지 먼저 확인하세요.
- **사기와 오주문이 사라지지는 않습니다.** 서명은 "이 조건에 동의했다"를 증명할 뿐, 에이전트가 좋은 물건을 골랐는지는 보장하지 않습니다. 상품 설명에 숨겨 둔 문장으로 에이전트를 속이는 프롬프트 인젝션도 별도로 막아야 합니다. 금액 한도와 사용자 확인은 코드로 강제하세요.
- **국내에서는 규제와 표준을 따로 확인해야 합니다.** 2026년 12월 15일 [ZDNet Korea 보도](https://zdnet.co.kr/view/?no=20261215082605)에 따르면 국내에서는 현행 규제 때문에 에이전트 결제를 당장 상용화하기 어렵고, 금융결제원과 금융사들이 별도의 국내 표준을 실증하고 있습니다. 구글 검색과 Gemini의 UCP 결제도 [대기자 명단](https://developers.google.com/merchant/ucp?hl=ko)을 통해 참여하는 방식입니다.
- **예제에서 줄인 것:** 에이전트 프로필을 가져와 협상하는 과정, 요청 인증과 서명, 배송과 세금, 주문서 만료와 취소, 주문 완료 이메일, 웹훅이 빠져 있습니다. 주문과 중복 방지 기록도 메모리에만 있어 서버를 다시 켜면 사라집니다. 실제로는 데이터베이스에 저장하고, PSP 호출에도 중복 방지 키를 넘겨야 합니다.
- **검증 범위:** Kotlin 코드는 JDK 21, Kotlin 2.5.0, Spring Boot 4.2.1에서 **직접 컴파일하고 실행해** 위 출력을 확인했습니다. 결제는 가짜 PSP로 흉내 냈고, 실제 결제 업체 연동이나 UCP 공식 적합성 테스트는 돌려 보지 않았습니다.

## 정리

UCP는 **AI 심부름꾼이 처음 가는 가게에서도 같은 안내판과 주문서로 장을 볼 수 있게 하는 공통 규칙**입니다.

- **발견과 협상:** 가게는 `/.well-known/ucp`에 기능을 적고, 양쪽이 함께 지원하는 것만 씁니다.
- **상태로 이끄는 주문:** 가게가 돌려준 `status`와 `severity`가 다음 할 일을 정하고, 필요하면 사람에게 넘깁니다.
- **토큰 결제:** 카드 번호는 결제 전문 업체에 머물고, 에이전트는 토큰만 전달합니다.
- **AP2 확장:** 사람 없이 결제할 때는 가게와 사용자의 서명을 겹쳐 동의의 증거를 남깁니다.

> 🎯 **사용하는 이유:** AI 에이전트와 쇼핑몰이 서로를 미리 몰라도, 하나의 공통 규칙으로 기능을 확인하고 주문과 결제를 끝내기 위해서입니다.
>
> 🎯 **극복한 문제:** 쇼핑몰마다 따로 연동하거나 화면을 흉내 내야 했던 방식의 N×M 연동 부담과, 에이전트에게 카드 번호를 맡겨야 했던 위험을 줄였습니다.

더 나아가 보고 싶다면, 같은 체크아웃을 언어 모델이 도구로 바로 부를 수 있게 하는 **MCP 바인딩**과, 배송과 반품 소식을 서명된 웹훅으로 받는 **주문(Order) 기능**을 이어서 살펴보세요.

### 참고 자료

- [UCP 공식 명세](https://ucp.dev/2026-08-25/specification/overview/)와 [GitHub 저장소](https://github.com/Universal-Commerce-Protocol/ucp)
- [Under the Hood: Universal Commerce Protocol](https://developers.googleblog.com/en/under-the-hood-universal-commerce-protocol-ucp/) (Google Developers Blog, 2026년 1월 11일)
- [AP2 저장소](https://github.com/google-agentic-commerce/AP2), [ACP 저장소](https://github.com/agentic-commerce-protocol/agentic-commerce-protocol), [x402 저장소](https://github.com/x402-foundation/x402)
