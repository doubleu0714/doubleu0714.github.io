---
title: "곱하기는 쉽고 나누기는 어려운 자물쇠, RSA"
description: "RSA가 왜 소인수분해의 어려움에 기대는지, 공개키로 잠그고 개인키로 여는 원리와 서명, OAEP·PSS 패딩, 하이브리드 암호화, TLS 키 교환에서 RSA가 맡는 역할까지 자물쇠 택배 비유와 Kotlin 코드로 설명합니다."
pubDatetime: 2026-12-11T08:00:00+09:00
modDatetime: 2026-12-25T13:00:00+09:00
tags:
  - 개발
  - 보안
  - 암호
---

HTTPS 인증서를 열어 보면 "서명 알고리즘: SHA256withRSA" 같은 글자를 자주 만납니다. 코드 서명, SSH 키, JWT 토큰, 전자 문서 서명에도 RSA가 여전히 많이 쓰입니다. 처음 만난 상대에게 비밀 편지를 보내고, 내가 보낸 것이 맞다고 증명하는 일을 수십 년 동안 맡아 온 암호가 RSA입니다.

그런데 RSA를 쓰면서도 "왜 소수 두 개를 곱하는지", "왜 2048비트보다 짧으면 안 되는지", "왜 데이터를 직접 RSA로 암호화하지 말라고 하는지"는 잘 설명하지 못하는 경우가 많습니다. 이 글에서는 **RSA가 어떤 원리로 동작하는지, 실무에서 어떤 방식으로 써야 안전한지, Kotlin에서 어떻게 쓰는지**를 차례로 다룹니다. 그리고 이 RSA가 양자컴퓨터 앞에서 왜 무너지는지는 [양자내성암호 글](/posts/post-quantum-cryptography/)로 이어집니다.

## 왜 RSA를 쓸까?

**1. 왜 RSA를 쓰나요?**
미리 비밀을 나눠 갖지 않은 상대에게 데이터를 암호화해 보내고, 내가 보낸 데이터라는 것을 **전자서명**으로 증명하기 위해 씁니다. RSA 하나로 공개키 암호화와 전자서명을 모두 할 수 있습니다.

**2. 왜 미리 비밀을 나눠 갖지 않은 상태가 문제인가요?**
RSA 이전의 암호는 모두 **대칭키 암호**였습니다. 대칭키 암호는 잠그는 키와 여는 키가 같아서, 통신하려는 양쪽이 같은 키를 미리 갖고 있어야 합니다. 그런데 인터넷처럼 처음 만나는 상대가 끝없이 생기는 환경에서는 상대마다 키를 미리 안전하게 나눠 둘 방법이 없습니다. 사람이 n명이면 필요한 키는 n(n-1)/2개로 늘어납니다.

**3. 그전에는 키를 어떻게 나눴고, 무엇이 한계였나요?**
키를 사람이 직접 운반하거나, 미리 정해 둔 키 목록을 배포하는 식이었습니다. 이 방식은 키를 옮기는 과정 자체가 가장 약한 고리였고, 상대가 늘어날수록 관리가 불가능해졌습니다. 1976년 Whitfield Diffie와 Martin Hellman이 **공개해도 되는 키와 비밀 키를 나누는** 공개키 암호의 개념을 발표했지만, 공개키로 암호화하고 서명까지 하는 구체적인 방법은 아직 없었습니다.

**4. RSA는 이 한계를 어떻게 극복했나요?**
1977년 MIT의 Ron Rivest, Adi Shamir, Leonard Adleman이 **큰 소수 두 개를 곱하기는 쉽지만, 곱한 결과에서 원래 두 소수를 찾기(소인수분해)는 매우 어렵다**는 성질을 이용해 공개키 암호를 실제로 구현했습니다. 소수는 1과 자기 자신으로만 나누어지는 수입니다. 곱한 수는 공개키로 누구에게나 나눠 주고, 두 소수로 만든 값은 개인키로 혼자 갖습니다. 덕분에 키를 미리 운반하지 않고도 누구나 암호화할 수 있고, 같은 원리를 거꾸로 써서 서명도 할 수 있게 되었습니다.

**5. 왜 지금까지 소인수분해의 어려움을 믿고 쓰나요?**
수십 년간 연구했지만 일반 컴퓨터로 큰 수를 효율적으로 소인수분해하는 방법은 나오지 않았습니다. 공개적으로 소인수분해에 성공한 가장 큰 RSA 도전 수는 2020년의 RSA-250(829비트)인데, 약 2,700 코어-년(CPU 코어 하나로 계산하면 약 2,700년 걸리는 양)의 계산이 필요했습니다. 지금 권장되는 2048비트 이상의 키와는 여전히 큰 차이가 있어서, RSA는 인증서와 서명 표준 곳곳에 자리 잡았습니다.

> 🎯 **사용하는 이유:** 미리 비밀을 나누지 않은 상대와도 안전하게 데이터를 주고받고, 보낸 사람과 내용을 전자서명으로 증명하기 위해서입니다.
>
> 🎯 **극복한 문제:** 대칭키 암호만 있던 시절, 통신하려면 키를 미리 직접 운반해 나눠야 했고 상대가 늘수록 관리가 불가능했던 키 배송 문제를 해결했습니다.

## 기본 개념: 자물쇠 택배

[양자내성암호 글](/posts/post-quantum-cryptography/)에서 쓴 **자물쇠 택배** 비유를 이 글에서도 그대로 이어 씁니다. 그 글이 "새 자물쇠"를 다뤘다면, 이 글은 지금까지 가장 많이 쓰인 **기존 자물쇠** 하나를 뜯어보는 셈입니다.

> 🍳 **비유: 열린 자물쇠를 나눠 주는 택배**
>
> 친구에게 비밀 편지를 택배로 보내려 합니다. 그런데 택배 상자는 배송 중에 누구나 열어 볼 수 있습니다. 그래서 이렇게 합니다.
>
> 1. 친구가 **자물쇠 하나와 그 자물쇠를 여는 열쇠 하나**를 준비합니다. 열쇠는 친구만 갖고 절대 남에게 주지 않습니다.
> 2. 친구는 똑같은 자물쇠를 **열린 상태로** 여러 개 복사해 누구에게나 나눠 줍니다. 열린 자물쇠는 철컥 눌러 **잠글 수는 있지만, 열쇠 없이는 열 수 없습니다.**
> 3. 나는 편지를 상자에 넣고 친구의 자물쇠로 철컥 잠가 보냅니다. 잠근 나조차 이제 이 상자를 다시 열 수 없습니다.
> 4. 상자를 열 수 있는 사람은 **열쇠를 가진 친구 한 사람**뿐입니다. 배송 중에 상자를 본 사람은 잠긴 상자만 볼 수 있습니다.
>
> 핵심은 **잠그는 도구(자물쇠)와 여는 도구(열쇠)가 따로**라는 점입니다. 잠그는 도구는 아무리 많이 퍼뜨려도 비밀이 새지 않습니다.

이 이야기를 실제 암호로 바꾸면 **열린 자물쇠 = 공개키**, **친구의 열쇠 = 개인키**, **잠긴 상자 = 암호문**, **배송 중에 상자를 보는 사람 = 네트워크 중간의 공격자**입니다. 브라우저가 처음 접속한 웹사이트와도 비밀 대화를 시작할 수 있는 것은, 웹사이트가 자기 공개키(열린 자물쇠)를 누구에게나 나눠 주기 때문입니다.

> 🍳 **비유: 번호가 새겨진 RSA 자물쇠**
>
> RSA 자물쇠는 만드는 방법이 특별합니다.
>
> 1. 친구는 아무도 모르게 **비밀 숫자 두 개**를 고릅니다. 예: 61과 53
> 2. 두 숫자를 곱한 **3233**을 자물쇠에 **번호로 새깁니다.** 자물쇠를 받은 사람은 누구나 이 번호를 볼 수 있습니다.
> 3. 열쇠는 번호를 만든 **두 비밀 숫자를 알아야만** 깎을 수 있습니다.
>
> 그러니 도둑이 열쇠를 만들려면 "3233은 어떤 두 숫자의 곱인가"를 알아내야 합니다. 3233 정도는 금방 알아내지만, 실제 자물쇠의 번호는 **600자리가 넘는 숫자**라서 지금 알려진 방법으로는 현실적인 시간 안에 알아낼 수 없습니다.

실제로는 **자물쇠 번호 = n**(공개키), **비밀 숫자 두 개 = 소수 p, q**, **열쇠 = d**(개인키), **번호에서 두 숫자를 알아내기 = 소인수분해**입니다.

| 용어 | 자물쇠 택배 비유 | 설명 |
| --- | --- | --- |
| 소수 p, q | 자물쇠를 만드는 비밀 숫자 두 개 | 1과 자기 자신으로만 나누어지는 큰 수. 절대 공개하지 않습니다 |
| 모듈러스 n (= p × q) | 자물쇠에 새겨진 번호 | 공개키의 일부. 키 길이(2048비트 등)는 이 n의 크기입니다 |
| 공개 지수 e | 자물쇠를 잠그는 방식 (보통 모두 같은 값) | 공개키의 나머지 일부. 보통 65537을 씁니다 |
| 개인 지수 d | 친구만 가진 열쇠 | p, q를 알아야 계산할 수 있는 값. 개인키의 핵심입니다 |
| 암호화 | 열린 자물쇠로 상자를 잠금 | 누구나 공개키로 할 수 있습니다 |
| 복호화 | 열쇠로 상자를 엶 | 개인키를 가진 사람만 할 수 있습니다 |
| 전자서명 | 상자에 찍는 나만의 봉인 | 개인키로 만들고, 누구나 공개키로 확인합니다 |
| 소인수분해 | 자물쇠 번호만 보고 비밀 숫자 두 개를 알아내기 | 공격자가 풀어야 하는 문제입니다 |

### 한쪽으로만 쉬운 문

RSA의 안전성은 "한쪽 방향은 쉽고 반대 방향은 어려운" 계산 하나에 기대고 있습니다.

> 🍳 **비유: 번호는 금방 새기지만, 번호만 보고 숫자를 되찾기는 어렵다**
>
> 친구가 61과 53을 곱해 번호 3233을 새기는 데는 1초도 걸리지 않습니다. 하지만 도둑이 번호 3233만 보고 두 숫자를 되찾으려면 2로 나눠 보고, 3으로 나눠 보고, 5로 나눠 보고… 하나씩 대 보는 수밖에 없습니다. 3233은 53까지 대 보면 끝나지만, 600자리 번호는 끝까지 대 볼 수 없습니다.

실제 공격자는 하나씩 나눠 보는 것보다 훨씬 똑똑한 방법(수체 체, Number Field Sieve)을 쓰지만, 그 방법으로도 2048비트 이상의 번호는 현실적인 시간 안에 풀리지 않습니다.

아래 그림에서 위쪽(곱하기)은 한 번에 끝나고, 아래쪽(소인수분해)은 하나씩 시도해야 한다는 차이를 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 300" role="img" aria-label="곱셈과 소인수분해의 비대칭. 위쪽에서 61과 53을 곱하면 한 번에 3233이 나옵니다. 아래쪽에서 3233만 보고 두 소수를 찾으려면 2, 3, 5, 7로 차례로 나눠 보며 실패하다가 53에 가서야 53 곱하기 61임을 알아냅니다. 2048비트, 617자리 수에서는 알려진 방법으로 현실적인 시간 안에 찾을 수 없습니다.">
<defs><pattern id="dg-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="dg-hatch-line" x1="0" y1="0" x2="0" y2="8"/></pattern></defs>
<text class="dg-title" x="8" y="20">쉬운 방향: 비밀 숫자로 자물쇠 번호 만들기 (곱셈)</text>
<rect class="dg-surface" x="16" y="36" width="80" height="40" rx="6"/><text class="dg-center" x="56" y="56">61</text>
<text class="dg-center dg-strong" x="116" y="56">×</text>
<rect class="dg-surface" x="136" y="36" width="80" height="40" rx="6"/><text class="dg-center" x="176" y="56">53</text>
<line class="dg-line" x1="216" y1="56" x2="300" y2="56"/><polygon class="dg-arrowhead" points="300,50 310,56 300,62"/>
<g class="dg-on dg-on-15"><rect class="dg-b" x="314" y="36" width="120" height="40" rx="6"/><text class="dg-center dg-b-text" x="374" y="56">🔓 3233</text><text class="dg-label" x="450" y="60">✓ 계산 한 번이면 끝</text></g>
<line class="dg-sep" x1="0" y1="96" x2="640" y2="96"/>
<text class="dg-title" x="8" y="122">어려운 방향: 자물쇠 번호만 보고 비밀 숫자 찾기 (소인수분해)</text>
<rect class="dg-surface" x="16" y="138" width="120" height="40" rx="6"/><text class="dg-center" x="76" y="158">3233 = ? × ?</text>
<g class="dg-on dg-on-25"><rect class="dg-idle" x="148" y="138" width="76" height="40" rx="6"/><text class="dg-center dg-idle-text" x="186" y="158">÷2 ✗</text></g>
<g class="dg-on dg-on-35"><rect class="dg-idle" x="232" y="138" width="76" height="40" rx="6"/><text class="dg-center dg-idle-text" x="270" y="158">÷3 ✗</text></g>
<g class="dg-on dg-on-45"><rect class="dg-idle" x="316" y="138" width="76" height="40" rx="6"/><text class="dg-center dg-idle-text" x="354" y="158">÷5 ✗</text></g>
<g class="dg-on dg-on-55"><rect class="dg-idle" x="400" y="138" width="76" height="40" rx="6"/><text class="dg-center dg-idle-text" x="438" y="158">… ✗</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="484" y="138" width="140" height="40" rx="6"/><text class="dg-center dg-b-text" x="554" y="158">÷53 ✓ 53 × 61</text></g>
<line class="dg-sep" x1="0" y1="198" x2="640" y2="198"/>
<text class="dg-title" x="8" y="224">실제 크기의 자물쇠라면</text>
<rect class="dg-surface" x="16" y="240" width="208" height="40" rx="6"/><text class="dg-center" x="120" y="260">2048비트 (617자리) = ? × ?</text>
<g class="dg-on dg-on-75"><line class="dg-line-bad" x1="224" y1="260" x2="316" y2="260"/></g>
<g class="dg-on dg-on-85"><rect class="dg-bad" x="316" y="240" width="308" height="40" rx="6"/><text class="dg-center dg-bad-text" x="470" y="260">✗ 알려진 방법으로는 현실적 시간 안에 불가</text></g>
</svg>
<figcaption>그림 1. 번호를 만드는 방향(곱셈)은 쉽고, 번호에서 비밀 숫자를 되찾는 방향(소인수분해)은 어렵습니다. RSA는 이 차이 위에 서 있습니다.</figcaption>
</figure>

이 비대칭이 영원하지는 않습니다. 양자내성암호 글에는 자물쇠만 보고 열쇠를 거꾸로 깎아 내는 **양자 열쇠공**이 나옵니다. 충분히 큰 양자컴퓨터에서 돌아가는 쇼어 알고리즘을 빗댄 기술자인데, 이 알고리즘이 바로 소인수분해를 효율적으로 풉니다. 그림 1의 아래쪽 빨간 상자가 양자컴퓨터 앞에서는 초록 상자로 바뀌는 셈입니다. 이 이야기는 [알아둘 점](#알아둘-점)에서 다시 다룹니다.

### 장난감 RSA로 직접 잠그고 열기

실제 RSA는 600자리가 넘는 수를 쓰지만, 원리는 작은 수로도 그대로 볼 수 있습니다.

1. 비밀 숫자 두 개를 고릅니다: p = 61, q = 53
2. 자물쇠 번호를 만듭니다: n = 61 × 53 = 3233
3. 열쇠를 깎을 재료를 만듭니다: (p - 1) × (q - 1) = 60 × 52 = 3120. 이 값은 p, q를 알아야만 계산할 수 있습니다.
4. 잠금 방식 e = 17을 고릅니다. 공개키는 **n = 3233, e = 17**입니다.
5. 17 × d를 3120으로 나눈 나머지가 1이 되는 d를 찾습니다. d = 2753입니다(17 × 2753 = 46801 = 3120 × 15 + 1). 개인키는 **d = 2753**입니다.

이제 편지를 보냅니다. 컴퓨터는 글자도 숫자로 다루므로, 편지 내용을 숫자 65라고 하겠습니다.

- **잠그기:** 65를 17번 곱하고 3233으로 나눈 나머지를 구합니다. 65¹⁷ mod 3233 = **2790**
- **열기:** 2790을 2753번 곱하고 3233으로 나눈 나머지를 구합니다. 2790²⁷⁵³ mod 3233 = **65**

"mod"는 나눈 나머지만 남기는 계산입니다. 🍳 시계가 12를 넘으면 다시 1부터 세듯, 3233을 넘으면 다시 처음부터 세는 셈입니다.

아래 그림에서 편지 65가 어떻게 2790으로 바뀌어 길을 건너고, 열쇠 d를 가진 친구에게서만 다시 65로 돌아오는지 보면 됩니다. 길 위의 사람은 n, e, 2790은 모두 볼 수 있지만 d가 없어서 65로 되돌리지 못합니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="장난감 RSA 암호화 순서. 친구가 공개키 n 3233, e 17을 보냅니다. 나는 편지 숫자 65를 65의 17제곱 mod 3233으로 잠가 암호문 2790을 만들어 보냅니다. 친구는 개인키 d 2753으로 2790의 2753제곱 mod 3233을 계산해 65를 되찾습니다. 엿보는 사람은 n, e, 2790만 볼 수 있습니다.">
<text class="dg-title" x="8" y="20">장난감 RSA: 65를 잠가 보내고 다시 열기</text>
<rect class="dg-sep" x="16" y="40" width="180" height="270" rx="10" fill="none"/>
<rect class="dg-sep" x="444" y="40" width="180" height="270" rx="10" fill="none"/>
<text class="dg-strong dg-center" x="106" y="58">친구 (받는 쪽)</text>
<text class="dg-strong dg-center" x="534" y="58">나 (보내는 쪽)</text>
<text class="dg-label dg-center" x="320" y="58">택배 길 (누구나 엿봄)</text>
<rect class="dg-surface" x="28" y="76" width="156" height="36" rx="6"/><text class="dg-center" x="106" y="94">🔑 열쇠 d = 2753</text>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="28" y="124" width="156" height="36" rx="6"/><text class="dg-center" x="106" y="142">🔓 n=3233, e=17</text><line class="dg-line" x1="184" y1="142" x2="446" y2="142"/><polygon class="dg-arrowhead" points="436,136 446,142 436,148"/><text class="dg-label dg-center" x="320" y="130">① 열린 자물쇠 (공개키)</text></g>
<g class="dg-on dg-on-25"><rect class="dg-surface" x="456" y="76" width="156" height="36" rx="6"/><text class="dg-center" x="534" y="94">📄 편지 m = 65</text></g>
<g class="dg-on dg-on-35"><rect class="dg-a" x="456" y="124" width="156" height="36" rx="6"/><text class="dg-center dg-a-text" x="534" y="142">② 65¹⁷ mod 3233</text></g>
<g class="dg-on dg-on-45"><rect class="dg-a" x="456" y="172" width="156" height="36" rx="6"/><text class="dg-center dg-a-text" x="534" y="190">③ 암호문 2790</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="456" y1="222" x2="194" y2="222"/><polygon class="dg-arrowhead" points="204,216 194,222 204,228"/><text class="dg-label dg-center" x="320" y="210">④ 잠긴 상자 2790</text></g>
<g class="dg-on dg-on-65"><rect class="dg-a" x="28" y="204" width="156" height="36" rx="6"/><text class="dg-center dg-a-text" x="106" y="222">⑤ 2790²⁷⁵³ mod 3233</text></g>
<g class="dg-on dg-on-75"><rect class="dg-b" x="28" y="252" width="156" height="36" rx="6"/><text class="dg-center dg-b-text" x="106" y="270">✓ 편지 65 복원</text></g>
<g class="dg-on dg-on-85"><rect class="dg-idle" x="220" y="252" width="200" height="36" rx="6"/><text class="dg-center dg-idle-text" x="320" y="270">엿본 사람: n·e·2790뿐</text></g>
</svg>
<figcaption>그림 2. 공개키(n, e)와 암호문(2790)은 모두 길 위에 드러나 있습니다. 65로 되돌리는 데 필요한 d만 친구 손에 있습니다.</figcaption>
</figure>

길 위의 사람이 d를 알아내려면 3120이라는 재료가 필요하고, 3120을 구하려면 p와 q가 필요합니다. 결국 **3233을 소인수분해**해야 합니다. 장난감 크기라서 금방 풀리지만, 그림 1에서 본 것처럼 실제 크기에서는 그 길이 막혀 있습니다.

### 봉인: 같은 원리를 거꾸로 쓰기

RSA는 잠그고 여는 방향을 바꾸면 **전자서명**이 됩니다.

> 🍳 **비유: 나만 찍을 수 있는 봉인**
>
> 이번에는 내가 보내는 상자가 진짜 내 것이라는 것을 증명하고 싶습니다. 나는 **내 열쇠**(개인키)로 상자에 봉인을 찍습니다. 받는 사람은 내가 나눠 준 **열린 자물쇠**(공개키)를 견본 삼아 봉인을 대 보고 딱 맞는지 확인합니다. 봉인은 내 열쇠로만 만들 수 있으니, 딱 맞으면 내가 보낸 것이고 상자 내용도 그대로라는 뜻입니다.

실제로는 **봉인 = 서명값**(3072비트 키라면 384바이트), **견본에 대 보기 = 공개키로 서명을 검증하는 계산**입니다. 편지가 한 글자라도 바뀌면 봉인이 맞지 않습니다.

| 용도 | 누가 무엇으로 만드나 | 누가 무엇으로 확인하나 | 비유 |
| --- | --- | --- | --- |
| 암호화 | 보내는 사람이 **받는 사람의 공개키**로 잠금 | 받는 사람이 **자기 개인키**로 엶 | 친구의 열린 자물쇠로 잠가 보냄 |
| 서명 | 보내는 사람이 **자기 개인키**로 봉인 | 누구나 **보낸 사람의 공개키**로 확인 | 내 열쇠로 찍은 봉인을 견본과 대조 |

## 기존 방식과 비교

RSA가 나오기 전의 대칭키 방식, RSA와 같은 시기의 Diffie-Hellman, 그리고 RSA 이후의 방식을 함께 놓고 보면 RSA의 자리가 보입니다.

| 방식 | 하는 일 | 비유 | 장점 | 한계 |
| --- | --- | --- | --- | --- |
| 대칭키만 (AES 등) | 같은 키로 잠그고 엶 | 똑같은 열쇠 두 개를 미리 나눠 가짐 | 빠르고 크기 제한 없음 | 키를 미리 직접 나눠야 함 |
| Diffie-Hellman | 둘이 공유 비밀을 합의 | 둘이 각자 재료를 섞어 같은 열쇠를 만듦 | 키를 운반하지 않아도 됨 | 그 자체로는 서명을 못 함 |
| **RSA** | 공개키 암호화 + 서명 | 열린 자물쇠 + 나만의 봉인 | 하나의 원리로 두 가지를 모두 함 | 키가 크고 느림, 양자컴퓨터에 깨짐 |
| 타원곡선 (ECDH, ECDSA) | 키 합의 + 서명 | 작고 단단한 자물쇠 | 같은 안전성에 키가 훨씬 작음 | 양자컴퓨터에 깨짐 |
| 양자내성암호 (ML-KEM, ML-DSA) | 키 캡슐화 + 서명 | 양자 열쇠공도 못 여는 새 자물쇠 | 양자컴퓨터에 내성 | 키와 서명이 큼 |

키 크기를 같은 안전성 기준으로 비교하면 차이가 더 뚜렷합니다. NIST SP 800-57은 RSA 2048비트를 112비트 안전성, 3072비트를 128비트 안전성으로 봅니다. N비트 안전성은 깨는 데 약 2의 N제곱 번의 계산이 필요하다는 뜻입니다.

| 방식 | 128비트 안전성 기준 공개키 크기 | 비유 |
| --- | --- | --- |
| RSA-3072 | n이 384바이트 | 크고 무거운 자물쇠 |
| X25519 (타원곡선) | 32바이트 | 주머니에 들어가는 자물쇠 |
| ML-KEM-768 (양자내성) | 1,184바이트 | 양자 열쇠공도 못 여는 큰 자물쇠 |

## 동작 순서: 실제 RSA는 편지를 직접 잠그지 않는다

장난감 RSA에서는 편지 숫자를 그대로 잠갔지만, 실제로는 두 가지 이유로 그렇게 하지 않습니다.

1. **크기 제한:** RSA는 n보다 작은 숫자만 잠글 수 있습니다. 3072비트 키에 아래에서 설명할 OAEP 패딩(잠그기 전에 무작위 값을 섞어 채우는 방식)을 쓰면 한 번에 **최대 318바이트**까지만 잠급니다.
2. **속도:** RSA 계산은 AES 같은 대칭키 암호보다 훨씬 느립니다.

그래서 실무에서는 **하이브리드 암호화**를 씁니다. 편지는 빠른 AES로 잠그고, 그 AES 열쇠만 RSA로 감싸서 보냅니다.

> 🍳 **비유: 큰 상자와 작은 열쇠 상자**
>
> 긴 편지는 **큰 상자**에 넣고, 이번 한 번만 쓸 **AES 열쇠**로 잠급니다. 그 AES 열쇠는 **작은 상자**에 넣고 친구의 RSA 자물쇠로 잠급니다. 친구는 RSA 열쇠로 작은 상자를 열어 AES 열쇠를 꺼내고, 그 열쇠로 큰 상자를 엽니다. RSA 자물쇠는 작은 상자 하나만 잠그면 됩니다.

실제로는 **큰 상자 = AES로 암호화한 데이터**, **작은 상자 = RSA로 암호화한 AES 키**입니다.

아래 그림에서 RSA가 맡는 부분(작은 상자)이 얼마나 작은지, 그리고 친구 쪽에서 상자를 여는 순서가 보내는 쪽과 반대라는 점을 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 260" role="img" aria-label="RSA 하이브리드 암호화. 보내는 쪽은 긴 편지와 이번 한 번만 쓸 AES 열쇠를 준비합니다. 편지는 AES로 잠근 큰 상자에, AES 열쇠는 친구의 RSA 공개키로 감싼 384바이트 작은 상자에 넣어 함께 보냅니다. 친구는 RSA 개인키로 작은 상자를 열어 AES 열쇠를 꺼내고, 그 열쇠로 큰 상자를 열어 편지를 복원합니다.">
<text class="dg-title" x="8" y="20">하이브리드 암호화: 편지는 AES로, AES 열쇠만 RSA로</text>
<text class="dg-strong" x="16" y="48">나 (보내는 쪽)</text>
<text class="dg-strong" x="448" y="48">친구 (받는 쪽)</text>
<rect class="dg-surface" x="16" y="60" width="150" height="40" rx="6"/><text class="dg-center" x="91" y="80">📄 긴 편지 110KB</text>
<g class="dg-on dg-on-15"><rect class="dg-b" x="16" y="116" width="150" height="40" rx="6"/><text class="dg-center dg-b-text" x="91" y="136">새 AES 열쇠</text></g>
<g class="dg-on dg-on-25"><line class="dg-line" x1="166" y1="80" x2="190" y2="80"/><rect class="dg-a" x="192" y="60" width="200" height="40" rx="6"/><text class="dg-center dg-a-text" x="292" y="80">큰 상자: AES로 잠근 편지</text></g>
<g class="dg-on dg-on-35"><line class="dg-line" x1="166" y1="136" x2="190" y2="136"/><rect class="dg-a" x="192" y="116" width="200" height="40" rx="6"/><text class="dg-center dg-a-text" x="292" y="136">작은 상자: RSA로 감싼 열쇠</text></g>
<g class="dg-on dg-on-45"><line class="dg-line" x1="392" y1="80" x2="436" y2="80"/><polygon class="dg-arrowhead" points="436,74 446,80 436,86"/><line class="dg-line" x1="392" y1="136" x2="436" y2="136"/><polygon class="dg-arrowhead" points="436,130 446,136 436,142"/></g>
<g class="dg-on dg-on-55"><rect class="dg-surface" x="448" y="116" width="176" height="40" rx="6"/><text class="dg-center" x="536" y="136">① 🔑 RSA로 열쇠 꺼냄</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="448" y="60" width="176" height="40" rx="6"/><text class="dg-center dg-b-text" x="536" y="80">② ✓ AES로 편지 복원</text></g>
<g class="dg-on dg-on-75"><rect class="dg-idle" x="192" y="184" width="432" height="40" rx="6"/><text class="dg-center dg-idle-text" x="408" y="204">RSA가 잠근 것: 3072비트 키 기준 384바이트 작은 상자 하나</text></g>
</svg>
<figcaption>그림 3. RSA는 열쇠를 나르는 데만 쓰고, 실제 데이터는 대칭키 암호가 맡습니다.</figcaption>
</figure>

이 구조는 양자내성암호 글의 **KEM**(키 캡슐화)과 같은 발상입니다. 그 글에서 다루는 ML-KEM도 비밀 열쇠를 캡슐에 넣어 보내고, 실제 데이터는 AES로 암호화합니다. 자물쇠의 재료가 소인수분해에서 격자라는 다른 수학 문제로 바뀌었을 뿐, "공개키로는 열쇠만 나른다"는 설계는 그대로 이어집니다.

### 패딩: 상자를 채우는 완충재

교과서 RSA(패딩 없이 숫자를 그대로 잠그는 방식)는 실무에서 쓰면 안 됩니다. 같은 편지는 항상 같은 암호문이 되어, 도둑이 "혹시 이 내용인가?" 하고 직접 잠가 보는 것만으로 내용을 맞힐 수 있기 때문입니다.

🍳 그래서 상자에 편지를 넣을 때 **매번 다르게 무작위 완충재**를 함께 채워 넣습니다. 같은 편지라도 잠긴 상자의 생김새가 매번 달라져서 겉만 보고는 아무것도 알 수 없습니다.

| 패딩 | 용도 | 하는 일 | 비유 | 권장 여부 |
| --- | --- | --- | --- | --- |
| 없음 (교과서 RSA) | 암호화 | 숫자를 그대로 잠금 | 완충재 없이 편지만 넣음 | 쓰지 않음 |
| PKCS#1 v1.5 | 암호화 | 정해진 형식 + 무작위 바이트 | 오래된 방식의 완충재 | 새 코드에서는 쓰지 않음 |
| **OAEP** | 암호화 | 해시 기반으로 무작위성을 섞음 | 매번 다르게 섞이는 완충재 | 권장 |
| PKCS#1 v1.5 서명 | 서명 | 해시값을 정해진 형식으로 감쌈 | 오래된 봉인 양식 | 인증서 등에서 아직 널리 쓰임 |
| **PSS** | 서명 | 해시값에 무작위 값인 소금(salt)을 섞음 | 매번 무늬가 달라지는 봉인 | 새 코드에서 권장 |

PKCS#1 v1.5 암호화 패딩은 1998년 Daniel Bleichenbacher가 발표한 공격으로, 서버가 "패딩이 맞는지"를 알려 주기만 해도 암호문을 풀어낼 수 있다는 것이 알려졌습니다. 이후 새 코드에서는 OAEP를 쓰는 것이 원칙입니다.

## TLS에서 RSA가 하는 일: 키 교환 방식

HTTPS 연결(TLS)이 시작될 때 브라우저와 서버는 **이번 연결에서만 쓸 AES 열쇠**를 정해야 합니다. 이 과정을 **키 교환**이라고 하고, RSA는 여기서 두 가지 방식으로 쓰여 왔습니다.

> 🍳 **비유: 가게와 손님의 택배**
>
> 서버를 **가게**, 브라우저를 **손님**이라고 하겠습니다. 가게는 입구에 **인증서**를 걸어 둡니다. 인증서는 "이 RSA 자물쇠는 진짜 이 가게 것"이라고 공증 기관이 도장을 찍어 준 증명서입니다.
>
> - **방식 1: RSA 자물쇠로 열쇠 보내기.** 손님이 이번 대화에 쓸 비밀 열쇠를 깎아 작은 상자에 넣고, 가게의 RSA 자물쇠로 잠가 보냅니다. 가게는 자기 RSA 열쇠로 상자를 엽니다. 단순하지만, 가게는 **같은 RSA 열쇠를 오랫동안** 씁니다.
> - **방식 2: 일회용 자물쇠 + RSA 봉인.** 손님과 가게가 이번 대화에서만 쓸 **일회용 자물쇠**를 각자 새로 만들어 교환하고, 이것으로 같은 비밀 열쇠를 함께 만들어 냅니다. 가게의 RSA 열쇠는 상자를 여는 데 쓰지 않고, "이 일회용 자물쇠는 진짜 우리 가게가 보낸 것"이라는 **봉인**을 찍는 데만 씁니다. 대화가 끝나면 일회용 자물쇠와 열쇠는 버립니다.

실제로는 방식 1이 **RSA 키 전송**(TLS 1.2까지 있던 `TLS_RSA_WITH_...` 암호 스위트), 방식 2가 **ECDHE 키 교환 + RSA 서명**(TLS 1.2의 `TLS_ECDHE_RSA_WITH_...`, 그리고 TLS 1.3의 방식)입니다. 암호 스위트는 연결에 쓸 암호 방식들을 묶은 조합입니다. ECDHE는 타원곡선 Diffie-Hellman 키 교환을 연결마다 새 임시 키(Ephemeral)로 하는 방식이고, 일회용 자물쇠가 바로 이 임시 키입니다. 공증 기관은 인증서를 발급하는 **CA**(Certificate Authority)입니다.

두 방식의 차이는 평소에는 드러나지 않습니다. 도둑이 오가는 상자를 몰래 복사해 두었는데(통신 녹화) **몇 년 뒤 가게의 RSA 열쇠가 유출되면** 드러납니다. 아래 그림에서 같은 도둑이 같은 방법을 쓸 때 마지막 결과가 어떻게 갈리는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="TLS 키 교환 방식에 따른 순방향 비밀성 차이. 위쪽 RSA 키 전송 방식에서는 손님이 비밀 열쇠를 가게의 RSA 자물쇠로 잠가 보내고, 도둑이 이를 녹화해 둡니다. 몇 년 뒤 가게의 RSA 열쇠가 유출되면 녹화해 둔 과거 상자가 모두 열립니다. 아래쪽 ECDHE와 RSA 서명 방식에서는 매번 일회용 자물쇠를 쓰고 RSA는 봉인에만 씁니다. 같은 도둑이 녹화해 두고 RSA 열쇠를 훔쳐도 일회용 열쇠는 이미 버려져 과거 상자는 열리지 않습니다.">
<text class="dg-title" x="8" y="20">택배를 주고받는 날</text>
<text class="dg-title" x="408" y="20">몇 년 뒤</text>
<line class="dg-sep" x1="392" y1="8" x2="392" y2="322"/>
<text class="dg-strong" x="8" y="62">방식 1</text>
<text class="dg-label" x="8" y="80">RSA 키 전송</text>
<rect class="dg-surface" x="100" y="44" width="200" height="40" rx="6"/><text class="dg-center" x="200" y="64">🔒 RSA로 잠근 비밀 열쇠</text>
<line class="dg-line" x1="300" y1="64" x2="370" y2="64"/><polygon class="dg-arrowhead" points="370,58 380,64 370,70"/>
<g class="dg-on dg-on-15"><line class="dg-line-bad" x1="160" y1="84" x2="160" y2="112"/><rect class="dg-idle" x="100" y="112" width="200" height="36" rx="6"/><text class="dg-center dg-idle-text" x="200" y="130">도둑이 녹화해 보관</text></g>
<g class="dg-on dg-on-45"><rect class="dg-bad" x="408" y="44" width="216" height="40" rx="6"/><text class="dg-center dg-bad-text" x="516" y="64">가게 RSA 열쇠 유출</text></g>
<g class="dg-on dg-on-65"><line class="dg-line-bad" x1="300" y1="130" x2="408" y2="130"/><rect class="dg-bad" x="408" y="112" width="216" height="36" rx="6"/><text class="dg-center dg-bad-text" x="516" y="130">✗ 과거 상자가 모두 열림</text></g>
<line class="dg-sep" x1="0" y1="166" x2="640" y2="166"/>
<text class="dg-strong" x="8" y="214">방식 2</text>
<text class="dg-label" x="8" y="232">ECDHE + 서명</text>
<rect class="dg-surface" x="100" y="196" width="200" height="40" rx="6"/><text class="dg-center" x="200" y="216">🔐 일회용 자물쇠 + RSA 봉인</text>
<line class="dg-line" x1="300" y1="216" x2="370" y2="216"/><polygon class="dg-arrowhead" points="370,210 380,216 370,222"/>
<g class="dg-on dg-on-25"><line class="dg-line-bad" x1="160" y1="236" x2="160" y2="264"/><rect class="dg-idle" x="100" y="264" width="200" height="36" rx="6"/><text class="dg-center dg-idle-text" x="200" y="282">도둑이 녹화해 보관</text></g>
<g class="dg-on dg-on-35"><text class="dg-label" x="316" y="250">일회용 열쇠는</text><text class="dg-label" x="316" y="266">대화 후 폐기</text></g>
<g class="dg-on dg-on-45"><rect class="dg-bad" x="408" y="196" width="216" height="40" rx="6"/><text class="dg-center dg-bad-text" x="516" y="216">가게 RSA 열쇠 유출</text></g>
<g class="dg-on dg-on-75"><line class="dg-line" x1="300" y1="282" x2="408" y2="282"/><rect class="dg-b" x="408" y="264" width="216" height="36" rx="6"/><text class="dg-center dg-b-text" x="516" y="282">✓ 과거 상자는 그대로 잠김</text></g>
</svg>
<figcaption>그림 4. RSA 열쇠로 비밀을 직접 나르면 열쇠 하나가 털릴 때 과거가 모두 열립니다. RSA를 봉인에만 쓰면 과거는 안전합니다(순방향 비밀성).</figcaption>
</figure>

방식 1에서는 RSA 열쇠 하나로 과거에 녹화한 모든 상자가 열립니다. 방식 2에서는 RSA 열쇠가 봉인 도장일 뿐이라, 이미 버린 일회용 열쇠를 되살릴 수 없습니다. 이 성질을 **순방향 비밀성**(Forward Secrecy)이라고 합니다.

### 순서로 보기

**방식 1: TLS 1.2 RSA 키 전송**

1. 클라이언트가 지원하는 암호 스위트 목록을 보냅니다(ClientHello).
2. 서버가 `TLS_RSA_WITH_AES_128_GCM_SHA256` 같은 스위트를 고르고 인증서를 보냅니다.
3. 클라이언트가 48바이트 비밀 값(pre-master secret)을 만들어, 인증서의 RSA 공개키로 암호화해 보냅니다(ClientKeyExchange).
4. 서버가 RSA 개인키로 풀어 같은 비밀 값을 얻고, 양쪽이 이 값으로 AES 키를 만듭니다.

**방식 2: TLS 1.3 ECDHE + RSA 서명**

1. 클라이언트가 ClientHello에 **임시 공개키**(예: X25519)를 함께 보냅니다.
2. 서버도 임시 키 쌍을 만들어 공개키를 보냅니다(ServerHello). 양쪽은 상대의 임시 공개키와 자기 임시 개인키로 같은 공유 비밀을 계산합니다.
3. 서버가 인증서를 보내고, 지금까지 주고받은 핸드셰이크(연결을 시작하며 주고받는 메시지) 내용 전체에 **RSA 개인키로 서명**해 보냅니다(CertificateVerify). TLS 1.3은 이 서명에 RSA를 쓸 때 **RSA-PSS**만 쓰도록 정해 두었습니다.
4. 클라이언트는 인증서의 RSA 공개키로 서명을 검증해, 중간에 누가 끼어들어 임시 공개키를 바꿔치기하지 않았다는 것을 확인합니다.
5. 연결이 끝나면 임시 키를 버립니다.

| 방식 | 비밀 열쇠가 생기는 방법 | RSA의 역할 | RSA 개인키가 나중에 유출되면 | 쓰이는 곳 | 비유 |
| --- | --- | --- | --- | --- | --- |
| RSA 키 전송 | 클라이언트가 만들어 RSA로 잠가 보냄 | 암호화 (열쇠 운반) | 녹화된 과거 통신이 모두 풀림 | TLS 1.2 이하의 `TLS_RSA_*` 스위트 | 가게 RSA 자물쇠로 잠근 작은 상자 |
| ECDHE + RSA 서명 | 양쪽이 임시 키로 함께 계산 | 서명 (서버 신원 증명) | 과거 통신은 안전 (순방향 비밀성) | TLS 1.2 `TLS_ECDHE_RSA_*`, TLS 1.3 | 일회용 자물쇠 + 가게의 봉인 |
| 하이브리드 PQC(양자내성암호) + RSA 서명 | X25519와 ML-KEM 비밀을 섞음 | 서명 (서버 신원 증명) | 과거 통신은 안전, 양자컴퓨터로 녹화본을 풀기도 어려움 | TLS 1.3 `X25519MLKEM768` | 일회용 자물쇠 두 개 + 가게의 봉인 |

TLS 1.3(RFC 8446)은 방식 1을 아예 없앴습니다. 그래서 지금 HTTPS에서 RSA는 주로 **인증서와 핸드셰이크 서명**에 쓰입니다. 이 키 교환 자리를 양자내성 방식으로 바꾸는 이야기가 [양자내성암호 글](/posts/post-quantum-cryptography/)의 하이브리드 키 교환입니다. 여기서 하이브리드는 앞에서 본 RSA와 AES의 조합이 아니라, X25519와 ML-KEM을 함께 쓴다는 뜻입니다. 서명은 여전히 RSA인 경우가 많지만, 서명 위조는 녹화본을 나중에 여는 공격과 달리 **위조할 수 있게 된 뒤의 연결**에만 영향을 줍니다. 그래서 키 교환부터 먼저 바뀌고 있습니다.

## 실전 준비물

이제부터는 개발자를 위한 실전 코드입니다. JDK 21, Kotlin 2.5.0 기준입니다.

RSA, OAEP, PSS, AES-GCM은 모두 JDK에 들어 있어서 외부 라이브러리가 필요 없습니다.

```kotlin
// build.gradle.kts
plugins {
    kotlin("jvm") version "2.5.0"
}

repositories {
    mavenCentral()
}

kotlin {
    jvmToolchain(21)
}

dependencies {
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
}
```

## 기본 사용: 장난감 RSA를 코드로

그림 2의 계산을 `BigInteger`로 그대로 옮깁니다. **원리를 보기 위한 코드이고, 실무에서 쓰면 안 됩니다.**

```kotlin
// src/main/kotlin/rsa/ToyRsa.kt
package rsa

import java.math.BigInteger

fun main() {
    // ① 자물쇠 공장: 비밀 소수 두 개를 고름
    val p = BigInteger.valueOf(61)
    val q = BigInteger.valueOf(53)

    // ② 자물쇠 번호(n)와 열쇠를 깎는 데 쓰는 비밀 값(φ)
    val n = p * q                                          // 3233 (공개)
    val phi = (p - BigInteger.ONE) * (q - BigInteger.ONE)  // 3120 (비밀)

    // ③ 공개 지수 e와 개인 지수 d
    val e = BigInteger.valueOf(17)                         // 공개
    val d = e.modInverse(phi)                              // 2753 (비밀)

    // ④ 잠그기: c = m^e mod n
    val m = BigInteger.valueOf(65)
    val c = m.modPow(e, n)

    // ⑤ 열기: m = c^d mod n
    val opened = c.modPow(d, n)

    println("n=$n, φ=$phi, d=$d")
    println("평문 $m → 암호문 $c → 복호 $opened")
}
```

```text
n=3233, φ=3120, d=2753
평문 65 → 암호문 2790 → 복호 65
```

Kotlin은 `BigInteger`의 `multiply`, `subtract`에 연산자 `*`, `-`를 연결해 두어서 `p * q`처럼 수식 그대로 쓸 수 있습니다.

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `p * q` | 모듈러스 n 계산 | 비밀 숫자 두 개로 자물쇠 번호 만들기 |
| `(p - 1) * (q - 1)` | 오일러 피 함수 φ(n) 계산 | 열쇠를 깎을 재료 (p, q를 알아야 구함) |
| `e.modInverse(phi)` | e × d ≡ 1 (mod φ)인 d 계산 | 자물쇠에 맞는 열쇠 깎기 |
| `m.modPow(e, n)` | mᵉ mod n | 열린 자물쇠로 잠그기 |
| `c.modPow(d, n)` | cᵈ mod n | 열쇠로 열기 |

## 기본 사용: RSA-OAEP로 짧은 비밀 잠그기

실제 키 길이와 OAEP 패딩을 씁니다.

```kotlin
// src/main/kotlin/rsa/RsaOaepExample.kt
package rsa

import java.security.KeyPairGenerator
import java.security.spec.MGF1ParameterSpec
import javax.crypto.Cipher
import javax.crypto.spec.OAEPParameterSpec
import javax.crypto.spec.PSource

// OAEP의 해시와 MGF1 해시를 모두 SHA-256으로 명시
val OAEP_SHA256 = OAEPParameterSpec(
    "SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT,
)

fun main() {
    // 친구: 3072비트 자물쇠와 열쇠 한 쌍
    val friendKeys = KeyPairGenerator.getInstance("RSA").apply {
        initialize(3072)
    }.generateKeyPair()

    // 나: 친구의 공개키로 잠금
    val box = Cipher.getInstance("RSA/ECB/OAEPPadding").run {
        init(Cipher.ENCRYPT_MODE, friendKeys.public, OAEP_SHA256)
        doFinal("오늘 저녁 7시, 정문 앞".toByteArray())
    }

    // 친구: 개인키로 열기
    val letter = Cipher.getInstance("RSA/ECB/OAEPPadding").run {
        init(Cipher.DECRYPT_MODE, friendKeys.private, OAEP_SHA256)
        String(doFinal(box))
    }

    println("암호문 ${box.size}바이트, 복호 결과: $letter")
}
```

```text
암호문 384바이트, 복호 결과: 오늘 저녁 7시, 정문 앞
```

`apply { ... }`는 객체를 만든 직후 설정을 하고 그 객체를 돌려주고, `run { ... }`은 블록의 마지막 값을 돌려줍니다. Java처럼 변수를 만들어 메서드를 여러 번 부르는 코드를 한 덩어리로 묶은 것입니다.

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `KeyPairGenerator.getInstance("RSA")` + `initialize(3072)` | 3072비트 키 쌍 생성 | 큰 비밀 숫자 두 개로 자물쇠와 열쇠 만들기 |
| `"RSA/ECB/OAEPPadding"` | OAEP 패딩을 쓰는 RSA 암호 | 완충재를 채워 잠그는 자물쇠 |
| `OAEPParameterSpec(..., SHA256, ...)` | OAEP 내부 해시를 SHA-256으로 지정 | 완충재 섞는 방식을 양쪽이 똑같이 맞춤 |
| `ENCRYPT_MODE` + 공개키 | 암호화 | 친구의 열린 자물쇠로 잠금 |
| `DECRYPT_MODE` + 개인키 | 복호화 | 친구가 자기 열쇠로 엶 |

> 💡 `"RSA/ECB/OAEPWithSHA-256AndMGF1Padding"`처럼 이름에 SHA-256을 넣어도, JDK 기본 제공자는 OAEP 해시만 SHA-256으로 쓰고 **MGF1의 해시는 SHA-1**로 둡니다(JDK 21에서 직접 확인했습니다). 다른 언어나 라이브러리는 둘 다 SHA-256으로 쓰는 경우가 많아서 서로 복호화가 실패하는 원인이 됩니다. 위 코드처럼 `OAEPParameterSpec`으로 양쪽 해시를 모두 명시하세요.

> 💡 3072비트 키에 SHA-256 OAEP를 쓰면 한 번에 잠글 수 있는 크기는 384 - 2×32 - 2 = **318바이트**입니다. 319바이트를 넣으면 `IllegalBlockSizeException`이 납니다. 긴 데이터는 아래의 하이브리드 암호화를 쓰세요.

## 기본 사용: RSA-PSS로 서명하기

봉인은 내 개인키로 찍고, 누구나 공개키로 확인합니다.

```kotlin
// src/main/kotlin/rsa/RsaPssExample.kt
package rsa

import java.security.KeyPairGenerator
import java.security.Signature
import java.security.spec.MGF1ParameterSpec
import java.security.spec.PSSParameterSpec

val PSS_SHA256 = PSSParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, 32, 1)

fun main() {
    val keys = KeyPairGenerator.getInstance("RSA").apply {
        initialize(3072)
    }.generateKeyPair()
    val message = "주문 #1024: 배송지 변경 없음".toByteArray()

    // 봉인 찍기 (개인키)
    val seal = Signature.getInstance("RSASSA-PSS").run {
        setParameter(PSS_SHA256)
        initSign(keys.private)
        update(message)
        sign()
    }

    // 봉인 확인 (공개키)
    fun check(data: ByteArray): Boolean = Signature.getInstance("RSASSA-PSS").run {
        setParameter(PSS_SHA256)
        initVerify(keys.public)
        update(data)
        verify(seal)
    }

    println("서명 ${seal.size}바이트")
    println("원본 검증: ${check(message)}")
    println("변조 검증: ${check("주문 #1024: 배송지 변경 있음".toByteArray())}")
}
```

```text
서명 384바이트
원본 검증: true
변조 검증: false
```

`check`처럼 함수 안에 함수를 둘 수 있는 것은 Kotlin의 지역 함수입니다. 이 함수의 이름을 `verify`로 지으면 `run` 블록 안의 `verify(seal)`이 `Signature.verify`가 아니라 자기 자신을 다시 불러 `StackOverflowError`가 나므로 이름을 다르게 지었습니다.

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `Signature.getInstance("RSASSA-PSS")` | PSS 방식 RSA 서명 | 매번 무늬가 달라지는 봉인 도장 |
| `PSSParameterSpec("SHA-256", "MGF1", SHA256, 32, 1)` | 해시 SHA-256, 소금 길이 32바이트 | 봉인에 섞을 무작위 무늬의 크기 |
| `initSign(privateKey)` + `sign()` | 서명 생성 | 내 열쇠로 봉인 찍기 |
| `initVerify(publicKey)` + `verify(sig)` | 서명 검증 | 열린 자물쇠(견본)에 봉인을 대 봄 |

서명 크기는 키 길이와 같은 384바이트입니다. 양자내성암호 글의 ML-DSA-65 서명(3,309바이트)보다는 작고, Ed25519 서명(64바이트)보다는 훨씬 큽니다.

## 심화: 하이브리드 암호화

그림 3을 그대로 코드로 옮깁니다. 편지는 AES-GCM으로 잠그고, AES 열쇠는 RSA-OAEP로 감쌉니다.

```kotlin
// src/main/kotlin/rsa/HybridEncryption.kt
package rsa

import java.security.KeyPairGenerator
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

fun main() {
    val friendKeys = KeyPairGenerator.getInstance("RSA").apply {
        initialize(3072)
    }.generateKeyPair()
    val bigLetter = "긴 편지 ".repeat(10_000).toByteArray()   // RSA로 직접 잠글 수 없는 크기

    // 나: ① 이번 한 번만 쓸 AES 열쇠를 깎음
    val aesKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()

    // ② 편지는 AES로 잠금 (빠름, 크기 제한 없음)
    val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
    val lockedLetter = Cipher.getInstance("AES/GCM/NoPadding").run {
        init(Cipher.ENCRYPT_MODE, aesKey, GCMParameterSpec(128, iv))
        doFinal(bigLetter)
    }

    // ③ AES 열쇠만 친구의 RSA 공개키로 감쌈
    val wrappedKey = Cipher.getInstance("RSA/ECB/OAEPPadding").run {
        init(Cipher.WRAP_MODE, friendKeys.public, OAEP_SHA256)
        wrap(aesKey)
    }

    // 친구: ④ RSA 개인키로 AES 열쇠를 꺼내고 ⑤ 편지를 엶
    val unwrapped = Cipher.getInstance("RSA/ECB/OAEPPadding").run {
        init(Cipher.UNWRAP_MODE, friendKeys.private, OAEP_SHA256)
        unwrap(wrappedKey, "AES", Cipher.SECRET_KEY) as SecretKey
    }
    val opened = Cipher.getInstance("AES/GCM/NoPadding").run {
        init(Cipher.DECRYPT_MODE, unwrapped, GCMParameterSpec(128, iv))
        doFinal(lockedLetter)
    }

    println("편지 ${bigLetter.size}바이트, 감싼 열쇠 ${wrappedKey.size}바이트")
    println("복원 성공? ${opened.contentEquals(bigLetter)}")
}
```

```text
편지 110000바이트, 감싼 열쇠 384바이트
복원 성공? true
```

`OAEP_SHA256`은 앞의 `RsaOaepExample.kt`에서 최상위(top-level) 값으로 선언해 두어서, 같은 패키지의 다른 파일에서 바로 씁니다. Kotlin은 클래스 밖에도 값과 함수를 둘 수 있습니다. `ByteArray`의 내용 비교는 `==`가 아니라 `contentEquals`로 합니다.

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `KeyGenerator.getInstance("AES").init(256)` | 1회용 AES-256 키 생성 | 이번 편지만을 위한 열쇠 깎기 |
| `AES/GCM/NoPadding` + 12바이트 IV | 인증 암호화 (내용 변조도 감지) | 큰 상자를 잠그고 뜯긴 흔적도 남게 함 |
| `WRAP_MODE` + `wrap(aesKey)` | 키를 RSA로 감쌈 | AES 열쇠를 작은 상자에 넣어 잠금 |
| `UNWRAP_MODE` + `unwrap(...)` | RSA로 키를 꺼냄 | 친구가 작은 상자를 열어 열쇠를 꺼냄 |

> 💡 GCM의 IV(12바이트)는 비밀이 아니라 함께 보내도 되지만, **같은 키로 같은 IV를 두 번 쓰면 안 됩니다.** 이 코드는 편지마다 AES 키를 새로 만들어서 문제가 없습니다.

> 💡 실무에서는 이 조립을 직접 하기보다 TLS, JWE, CMS, Google Tink 같은 검증된 형식과 라이브러리를 쓰는 것이 안전합니다. 위 코드는 그 안에서 일어나는 일을 보여 주는 용도입니다.

## 심화: TLS에서 RSA 키 전송 막기

Java의 TLS 클라이언트·서버(`javax.net.ssl`)에서 방식 1(`TLS_RSA_*` 스위트)이 켜져 있는지 확인하고, 켜져 있다면 빼는 코드입니다.

```kotlin
// src/main/kotlin/rsa/TlsSuites.kt
package rsa

import javax.net.ssl.SSLContext

fun main() {
    val params = SSLContext.getDefault().defaultSSLParameters
    val staticRsa = params.cipherSuites.filter { it.startsWith("TLS_RSA_") }
    println("기본 활성 스위트 ${params.cipherSuites.size}개 중 RSA 키 전송 ${staticRsa.size}개")

    // RSA 키 전송 스위트를 빼고 TLS 1.2 이상만 허용
    params.cipherSuites = params.cipherSuites.filterNot { it.startsWith("TLS_RSA_") }.toTypedArray()
    params.protocols = arrayOf("TLSv1.3", "TLSv1.2")
    println("정리 후 ${params.cipherSuites.size}개, 프로토콜 ${params.protocols.joinToString()}")
    println(params.cipherSuites.first { it.startsWith("TLS_ECDHE_RSA_") })
}
```

```text
기본 활성 스위트 31개 중 RSA 키 전송 0개
정리 후 31개, 프로토콜 TLSv1.3, TLSv1.2
TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384
```

이 글에서 실행한 JDK 21.0.13에서는 이미 0개였습니다. 이 JDK의 `conf/security/java.security` 파일을 열어 보면 `jdk.tls.disabledAlgorithms`에 `TLS_RSA_*`가 들어 있어서, 기본 설정만으로 방식 1이 꺼져 있습니다. 더 오래된 JDK를 쓰거나 이 설정을 바꾼 환경이라면 위 코드처럼 직접 빼거나, 같은 패턴을 `jdk.tls.disabledAlgorithms`에 추가하세요.

Java의 `getCipherSuites()`/`setCipherSuites()` 같은 getter와 setter는 Kotlin에서 `params.cipherSuites`처럼 프로퍼티로 읽고 대입합니다. `filterNot`은 조건에 맞는 것을 뺀 새 목록을 돌려줍니다.

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `SSLContext.getDefault().defaultSSLParameters` | 기본 TLS 설정 읽기 | 가게가 받아 주는 택배 방식 목록 보기 |
| `startsWith("TLS_RSA_")` | RSA 키 전송 스위트 찾기 | 가게 RSA 자물쇠로 열쇠를 나르는 방식 고르기 |
| `cipherSuites = ...filterNot { ... }` | 그 스위트를 목록에서 뺌 | "일회용 자물쇠 방식만 받습니다" |
| `protocols = arrayOf("TLSv1.3", "TLSv1.2")` | 오래된 TLS 버전 금지 | 오래된 택배 규칙은 받지 않음 |

## 알아둘 점

- **키 길이는 최소 2048비트, 새로 만든다면 3072비트:** NIST SP 800-57 기준으로 2048비트는 112비트 안전성, 3072비트는 128비트 안전성입니다. 1024비트 이하는 쓰면 안 됩니다.
- **패딩 없는 RSA와 PKCS#1 v1.5 암호화는 쓰지 마세요.** 암호화는 OAEP, 새로 만드는 서명은 PSS가 원칙입니다. `Cipher.getInstance("RSA")`처럼 패딩을 생략하면 JDK는 PKCS#1 v1.5를 고릅니다.
- **TLS에서는 RSA로 열쇠를 나르지 마세요.** [TLS 키 교환](#tls에서-rsa가-하는-일-키-교환-방식)에서 본 것처럼 RSA 키 전송은 순방향 비밀성이 없어서 TLS 1.3에서 빠졌습니다. RSA는 인증서와 핸드셰이크 서명에만 쓰는 것이 원칙입니다.
- **RSA 개인키 연산을 직접 구현하지 마세요.** 실행 시간이나 오류 메시지의 차이로 비밀이 새는 공격이 많습니다. JDK, OpenSSL 같은 검증된 구현을 쓰세요.
- **양자 열쇠공 앞에서는 무너집니다.** 쇼어 알고리즘은 소인수분해를 효율적으로 풀기 때문에, 충분히 큰 양자컴퓨터가 나오면 키 길이와 상관없이 RSA는 깨집니다. Google의 Craig Gidney는 2025년 논문에서 2048비트 RSA를 **100만 개 미만의 오류 있는 큐비트로 일주일 안에** 소인수분해할 수 있다고 추정했습니다. 큐비트는 양자컴퓨터가 정보를 다루는 단위입니다. 2019년 Gidney와 Martin Ekerå가 낸 추정(2,000만 큐비트, 8시간)보다 필요한 큐비트 수가 20분의 1 이하로 줄었습니다. 그런 양자컴퓨터는 아직 없지만, **지금 녹화해 두고 나중에 여는** 공격 때문에 대비는 지금 시작해야 합니다. 그 대비가 무엇인지는 [양자내성암호 글](/posts/post-quantum-cryptography/)에서 자세히 다룹니다.
- **검증 범위:** 이 글의 Kotlin 코드는 JDK 21과 Kotlin 2.5.0으로 **직접 컴파일하고 실행해** 위에 적은 출력을 확인했습니다. 암호문과 서명의 바이트 값은 실행할 때마다 달라지지만 크기는 같습니다.

## 정리

RSA는 **곱하기는 쉽고 소인수분해는 어렵다는 차이로 만든, 누구나 잠글 수 있고 한 사람만 열 수 있는 자물쇠**입니다.

- **원리:** 비밀 소수 p, q를 곱한 n과 e를 공개키로, p와 q로 계산한 d를 개인키로 씁니다. 잠그기는 mᵉ mod n, 열기는 cᵈ mod n입니다.
- **두 가지 용도:** 공개키로 잠그고 개인키로 열면 암호화, 개인키로 봉인하고 공개키로 확인하면 서명입니다.
- **TLS에서의 자리:** 예전에는 RSA로 AES 열쇠를 날랐지만(RSA 키 전송), 지금은 ECDHE 같은 일회용 키로 열쇠를 만들고 RSA는 서버를 증명하는 서명에만 씁니다.
- **실무 규칙:** 키는 2048비트 이상(새 키는 3072비트), 암호화는 OAEP, 서명은 PSS, 긴 데이터는 AES와 함께 하이브리드로 씁니다.
- **한계:** 키와 연산이 크고 느리며, 쇼어 알고리즘을 돌릴 수 있는 양자컴퓨터 앞에서는 깨집니다.

> 🎯 **사용하는 이유:** 미리 비밀을 나누지 않은 상대와도 안전하게 데이터를 주고받고, 보낸 사람과 내용을 전자서명으로 증명하기 위해서입니다.
>
> 🎯 **극복한 문제:** 대칭키 암호만 있던 시절, 통신하려면 키를 미리 직접 운반해 나눠야 했고 상대가 늘수록 관리가 불가능했던 키 배송 문제를 해결했습니다.

더 나아가 보고 싶다면, 같은 안전성을 훨씬 작은 키로 얻는 **타원곡선 암호**(ECDH, ECDSA)와, RSA와 타원곡선을 함께 대체할 새 자물쇠인 [양자내성암호](/posts/post-quantum-cryptography/)를 이어서 살펴보세요.
