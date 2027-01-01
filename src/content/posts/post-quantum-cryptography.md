---
title: "지금 훔쳐 두고 나중에 여는 금고, 양자내성암호"
description: "양자컴퓨터가 지금의 공개키 암호를 어떻게 위협하는지, NIST가 표준으로 정한 ML-KEM·ML-DSA·SLH-DSA와 HQC가 무엇인지, TLS 하이브리드 키 교환이 어떻게 동작하는지를 자물쇠 택배 비유와 Kotlin 코드로 설명합니다."
pubDatetime: 2026-12-10T22:00:00+09:00
modDatetime: 2026-12-25T13:00:00+09:00
tags:
  - 개발
  - 보안
  - 암호
---

브라우저 주소창의 자물쇠 아이콘, 은행 앱 로그인, 서버끼리 주고받는 API 호출은 모두 **공개키 암호**에 기대고 있습니다. 처음 만난 두 컴퓨터가 남들이 엿듣는 인터넷 위에서도 둘만 아는 비밀 열쇠를 나눠 가질 수 있는 것이 공개키 암호 덕분입니다. 그리고 지금 쓰이는 공개키 암호의 대부분은 RSA와 타원곡선 암호(ECC)입니다. RSA가 어떤 원리로 동작하는지는 [RSA 글](/posts/rsa-encryption/)에서 따로 다룹니다.

문제는 이 두 암호가 **충분히 큰 양자컴퓨터 앞에서는 무너진다**는 사실이 이미 수학적으로 알려져 있다는 점입니다. 그런 양자컴퓨터는 아직 없습니다. 그런데도 NIST(미국 국립표준기술연구소)는 새 암호 표준을 발표하면서 "지금 바로 전환을 시작하라"고 권하고, 브라우저와 클라우드는 이미 기본 설정을 바꾸고 있습니다. 이 글에서는 **왜 아직 오지 않은 위협 때문에 지금 암호를 바꾸는지, 새 암호는 무엇이고 어떻게 동작하는지, Kotlin에서 어떻게 쓰는지**를 차례로 다룹니다.

## 왜 양자내성암호를 쓸까?

**1. 왜 양자내성암호를 쓰나요?**
지금 쓰는 공개키 암호인 RSA와 ECC는 충분히 큰 양자컴퓨터가 등장하면 깨집니다. 그래서 **양자컴퓨터로도 풀기 어려운 문제**에 기반한 새 공개키 암호로 바꾸기 위해 씁니다.

**2. 왜 RSA와 ECC는 양자컴퓨터에 약한가요?**
RSA는 큰 수의 소인수분해가, ECC와 Diffie-Hellman 키 교환(처음 만난 둘이 비밀 키를 합의하는 방식)은 이산로그 문제가 어렵다는 데 안전성을 기댑니다. 1994년 피터 쇼어(Peter Shor)가 발표한 **쇼어 알고리즘**은 양자컴퓨터에서 이 두 문제를 효율적으로 풀 수 있음을 보였습니다. 키 길이를 늘려도 근본적으로 막을 수 없습니다.

**3. 그런 양자컴퓨터가 아직 없는데 왜 지금 바꾸나요?**
두 가지 이유가 있습니다. 첫째, 공격자는 지금 암호화된 통신을 **저장해 두었다가 나중에 해독**할 수 있습니다. 10년 뒤에도 비밀이어야 하는 데이터라면 이미 위험합니다. 둘째, 암호 교체는 라이브러리, 프로토콜, 인증서, 하드웨어까지 함께 바뀌어야 해서 수년이 걸립니다. NIST는 2026년 10월 확정한 전환 지침(NIST IR 8547)에서 RSA, ECDSA, ECDH 같은 양자 취약 알고리즘을 **2030년 이후 사용 중단 권고(deprecated), 2035년 이후 사용 금지(disallowed)** 로 정했습니다.

**4. 지금까지는 어떻게 해 왔고, 무엇이 한계였나요?**
1970년대에 Diffie-Hellman 키 교환과 RSA가 등장한 뒤로, 인터넷의 키 교환과 전자서명(보낸 사람과 내용을 증명하는 기술)은 정수론 문제 두 가지(소인수분해, 이산로그)에 기대 왔습니다. 같은 키로 잠그고 여는 대칭키 암호(AES)는 양자컴퓨터의 영향이 상대적으로 작아 키를 충분히 길게 쓰면 대응할 수 있지만, 대칭키만으로는 처음 만나는 상대와 키를 나누는 문제를 풀 수 없습니다. 결국 공개키 암호가 필요한데, 널리 쓰이던 공개키 암호가 모두 같은 종류의 수학 문제에 몰려 있어서 **한 번의 돌파로 한꺼번에 무너지는 구조**였습니다. 게다가 알고리즘이 프로토콜과 인증서 곳곳에 고정되어 있어 다른 알고리즘으로 바꾸기도 어려웠습니다.

**5. 양자내성암호는 이 한계를 어떻게 극복했나요?**
양자컴퓨터로도 효율적인 풀이법이 알려지지 않은 **다른 종류의 수학 문제**(격자, 해시 함수, 오류 정정 부호)를 바탕으로 삼았습니다. NIST는 2016년 공개 공모를 시작해 전 세계에서 제출된 82개 후보를 여러 해 동안 공개적으로 공격·검증했고, 2024년 8월 첫 세 표준을 확정했습니다. 또 서로 다른 수학에 기반한 예비 표준을 따로 두고, 새 암호를 기존 암호와 **함께 쓰는 하이브리드 방식**으로 도입해 전환 과정의 위험도 줄였습니다.

> 🎯 **사용하는 이유:** 지금 주고받는 데이터가 미래의 양자컴퓨터에 의해 해독되지 않도록, 양자컴퓨터로도 풀기 어려운 문제에 기반한 공개키 암호로 키 교환과 전자서명을 바꾸기 위해서입니다.
>
> 🎯 **극복한 문제:** 모든 공개키 암호가 소인수분해·이산로그라는 같은 종류의 문제에 기대어 쇼어 알고리즘 하나에 함께 무너질 수 있던 구조를, 다른 수학 문제와 하이브리드 도입으로 해결했습니다.

## 기본 개념: 자물쇠 택배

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

> 🍳 **비유: 양자 열쇠공**
>
> 그런데 지금 쓰는 자물쇠에는 약점이 있습니다. 열린 자물쇠는 누구나 받아서 구조를 뜯어볼 수 있습니다. 언젠가 **양자 열쇠공**이라는 기술자가 나타나면, 자물쇠 구조만 보고 그에 맞는 열쇠를 거꾸로 깎아 낼 수 있습니다. 이 기술자가 지금 자물쇠를 열 수 있다는 것은 이미 수학적으로 증명되어 있고, 아직 그만한 장비를 가진 사람이 없을 뿐입니다. 그래서 양자 열쇠공도 열지 못하는 **새 자물쇠**가 필요합니다.

실제로는 **양자 열쇠공 = 충분히 큰 양자컴퓨터에서 돌아가는 쇼어 알고리즘**, **새 자물쇠 = 양자내성암호**입니다. 공개키에서 개인키를 계산해 내는 일이 지금 컴퓨터로는 사실상 불가능하지만, 양자컴퓨터로는 가능해진다는 뜻입니다.

| 용어 | 자물쇠 택배 비유 | 설명 |
| --- | --- | --- |
| 공개키 | 누구에게나 나눠 주는 열린 자물쇠 | 공개해도 되는 키. 암호화나 서명 확인에 씁니다 |
| 개인키 | 나만 가진 열쇠 | 절대 공개하지 않는 키. 복호화나 서명에 씁니다 |
| 대칭키 | 둘이 똑같이 나눠 가진 비밀 열쇠 | 같은 키로 잠그고 엽니다. 빠르지만 먼저 나눠 가져야 합니다 |
| 키 교환 | 비밀 열쇠를 안전하게 나눠 갖는 과정 | 처음 만난 둘이 대칭키를 합의하는 과정 (HTTPS 연결을 보호하는 TLS의 핵심) |
| 전자서명 | 상자에 찍는 나만의 봉인 | 보낸 사람이 맞고, 내용이 바뀌지 않았음을 증명합니다 |
| 양자컴퓨터 | 양자 열쇠공 | 특정 수학 문제를 기존 컴퓨터보다 압도적으로 빨리 푸는 컴퓨터 |
| 양자내성암호(PQC) | 양자 열쇠공도 못 여는 새 자물쇠 | 양자컴퓨터로도 풀기 어려운 문제에 기반한 암호. Post-Quantum Cryptography의 줄임말입니다 |

### 양자 열쇠공이 여는 것과 못 여는 것

양자컴퓨터가 모든 암호를 깨는 것은 아닙니다. 위협이 큰 쪽은 **공개키 암호**입니다.

| 분류 | 예 | 양자컴퓨터의 영향 | 대응 |
| --- | --- | --- | --- |
| 공개키 키 교환 | RSA 키 전송, (EC)DH, X25519 | 쇼어 알고리즘으로 **깨짐** | ML-KEM 등으로 교체 |
| 공개키 서명 | RSA 서명, ECDSA, Ed25519 | 쇼어 알고리즘으로 **깨짐** | ML-DSA, SLH-DSA 등으로 교체 |
| 대칭키 암호 | AES | 그로버 알고리즘으로 무차별 대입(키를 하나씩 넣어 보기)이 빨라지지만 제한적 | 충분히 긴 키(예: AES-256) 사용 |
| 해시 함수 | SHA-256, SHA-3 | 영향이 제한적 | 그대로 사용하거나 출력이 긴 것 사용 |

🍳 양자 열쇠공은 "모든 자물쇠"를 여는 사람이 아니라, **나눠 주는 열린 자물쇠(공개키)** 를 잘 여는 사람입니다. 둘이 이미 나눠 가진 비밀 열쇠(대칭키)는 여전히 튼튼합니다. 문제는 그 비밀 열쇠를 나눠 갖는 과정이 공개키에 기대고 있다는 점입니다.

> 💡 RSA 자물쇠에는 비밀 숫자 두 개를 곱한 **번호**가 새겨져 있고, 그 번호가 어떤 두 숫자의 곱인지 알아내야만 열쇠를 깎을 수 있습니다(소인수분해). 쇼어 알고리즘이 푸는 것이 바로 이 소인수분해입니다. 자세한 원리는 [RSA 글](/posts/rsa-encryption/)의 그림 1과 그림 2에서 볼 수 있습니다.

### 지금 훔쳐 두고 나중에 연다

"아직 양자컴퓨터가 없으니 괜찮다"는 생각이 틀린 이유는, 지금 훔쳐 두었다가 나중에 여는 공격이 있기 때문입니다. 영어로는 **Harvest Now, Decrypt Later**(지금 수집하고 나중에 해독)라고 부릅니다.

> 🍳 **비유: 창고에 쌓아 두는 도둑**
>
> 도둑은 지금 당장 상자를 열 수 없다는 것을 압니다. 그래서 오가는 택배 상자를 **몰래 복사해 창고에 쌓아 둡니다.** 몇 년 뒤 양자 열쇠공을 구하면 그때 창고의 상자를 하나씩 엽니다. 상자 속 편지가 10년 뒤에도 비밀이어야 하는 내용이라면, 오늘 보낸 순간 이미 위험해진 것입니다.

실제로는 공격자가 **암호화된 네트워크 통신을 통째로 저장**해 두는 것입니다. 저장한 데이터에는 키 교환 과정(열린 자물쇠와 잠긴 상자)이 함께 들어 있어서, 나중에 공개키로 개인키를 계산할 수 있게 되면 그 통신을 모두 풀 수 있습니다.

아래 그림에서 위쪽은 지금의 자물쇠, 아래쪽은 양자내성 자물쇠입니다. 같은 도둑이 같은 방법을 쓸 때 마지막에 무엇이 달라지는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="지금 수집하고 나중에 해독하는 공격. 지금 보낸 택배 상자를 도둑이 복사해 창고에 보관합니다. 몇 년 뒤 양자 열쇠공이 나타나면, 기존 자물쇠로 잠근 상자는 열려 비밀이 드러나지만 양자내성 자물쇠로 잠근 상자는 여전히 잠겨 있습니다.">
<text class="dg-title" x="8" y="20">지금: 택배가 오가는 동안</text>
<text class="dg-title" x="408" y="20">몇 년 뒤</text>
<line class="dg-sep" x1="392" y1="8" x2="392" y2="322"/>
<text class="dg-strong" x="8" y="62">기존 자물쇠</text>
<text class="dg-label" x="8" y="80">RSA · ECC</text>
<rect class="dg-surface" x="100" y="44" width="120" height="40" rx="6"/><text class="dg-center" x="160" y="64">🔒 택배 상자</text>
<line class="dg-line" x1="220" y1="64" x2="370" y2="64"/><polygon class="dg-arrowhead" points="370,58 380,64 370,70"/>
<text class="dg-label" x="300" y="54" text-anchor="middle">친구에게</text>
<g class="dg-on dg-on-15"><line class="dg-line-bad" x1="160" y1="84" x2="160" y2="112"/><rect class="dg-idle" x="100" y="112" width="200" height="36" rx="6"/><text class="dg-center dg-idle-text" x="200" y="130">도둑이 복사해 창고에 보관</text></g>
<g class="dg-on dg-on-45"><rect class="dg-bad" x="408" y="44" width="216" height="40" rx="6"/><text class="dg-center dg-bad-text" x="516" y="64">양자 열쇠공 등장</text></g>
<g class="dg-on dg-on-65"><line class="dg-line-bad" x1="300" y1="130" x2="408" y2="130"/><rect class="dg-bad" x="408" y="112" width="216" height="36" rx="6"/><text class="dg-center dg-bad-text" x="516" y="130">✗ 상자가 열림: 비밀 노출</text></g>
<line class="dg-sep" x1="0" y1="166" x2="640" y2="166"/>
<text class="dg-strong" x="8" y="214">새 자물쇠</text>
<text class="dg-label" x="8" y="232">양자내성암호</text>
<rect class="dg-surface" x="100" y="196" width="120" height="40" rx="6"/><text class="dg-center" x="160" y="216">🔐 택배 상자</text>
<line class="dg-line" x1="220" y1="216" x2="370" y2="216"/><polygon class="dg-arrowhead" points="370,210 380,216 370,222"/>
<text class="dg-label" x="300" y="206" text-anchor="middle">친구에게</text>
<g class="dg-on dg-on-25"><line class="dg-line-bad" x1="160" y1="236" x2="160" y2="264"/><rect class="dg-idle" x="100" y="264" width="200" height="36" rx="6"/><text class="dg-center dg-idle-text" x="200" y="282">도둑이 복사해 창고에 보관</text></g>
<g class="dg-on dg-on-45"><rect class="dg-bad" x="408" y="196" width="216" height="40" rx="6"/><text class="dg-center dg-bad-text" x="516" y="216">양자 열쇠공 등장</text></g>
<g class="dg-on dg-on-75"><line class="dg-line" x1="300" y1="282" x2="408" y2="282"/><rect class="dg-b" x="408" y="264" width="216" height="36" rx="6"/><text class="dg-center dg-b-text" x="516" y="282">✓ 여전히 잠겨 있음</text></g>
</svg>
<figcaption>그림 1. 공격은 "지금" 일어나고 피해는 "나중에" 드러납니다. 그래서 키 교환부터 먼저 바꿉니다.</figcaption>
</figure>

**키 교환은 지금 바꿔야 하고, 서명은 상대적으로 덜 급합니다.** 창고에 쌓인 상자는 나중에 열 수 있지만, TLS 접속처럼 그 자리에서 확인하고 끝나는 봉인(서명)은 나중에 위조해 봐야 그 거래는 끝난 뒤이기 때문입니다. 실제로 업계도 TLS 키 교환부터 먼저 바꾸고 있습니다.

### 새 자물쇠는 무엇으로 만들었나

> 🍳 **비유: 안개 낀 거대한 바둑판**
>
> 새 자물쇠의 대표인 **격자(lattice) 암호**는 바둑판으로 상상하면 됩니다.
>
> 1. 친구는 줄이 비뚤게 그어진 거대한 바둑판을 만듭니다. 실제로는 2차원이 아니라 수백 차원입니다.
> 2. 교차점 하나를 고른 뒤, 그 자리에서 **살짝 옆으로 비켜선** 곳에 점을 찍습니다. 바둑판과 이 비켜선 점만 공개합니다.
> 3. 공격자는 "이 점은 원래 어느 교차점이었나"를 찾아야 합니다. 차원이 수백 개면 가까운 교차점 후보가 너무 많아서, 안개 속에서 길을 찾듯 헤매게 됩니다.
> 4. 친구는 **어느 교차점을 골랐는지(개인키)** 처음부터 알고 있으므로 찾을 필요가 없습니다.
>
> RSA 자물쇠가 "번호가 어떤 두 숫자의 곱인지"를 숨겼다면, 격자 자물쇠는 "점이 어느 교차점에서 비켜났는지"를 숨깁니다. 양자 열쇠공이 이 문제를 빨리 푸는 방법은 알려져 있지 않습니다.

실제로 ML-KEM은 **작은 오차가 섞인 연립방정식에서 비밀 값을 찾는 문제**(Module-LWE)를 씁니다. "살짝 비켜선 점"이 바로 이 작은 오차입니다.

NIST가 확정했거나 표준화 중인 알고리즘은 다음과 같습니다.

| 표준 | 알고리즘 (원래 이름) | 용도 | 기반 문제 | 상태 |
| --- | --- | --- | --- | --- |
| FIPS 203 | **ML-KEM** (CRYSTALS-Kyber) | 키 교환 | 격자 | 2024년 8월 13일 확정 |
| FIPS 204 | **ML-DSA** (CRYSTALS-Dilithium) | 전자서명 | 격자 | 2024년 8월 13일 확정 |
| FIPS 205 | **SLH-DSA** (SPHINCS+) | 전자서명 (ML-DSA의 예비) | 해시 함수 | 2024년 8월 13일 확정 |
| FIPS 206 | **FN-DSA** (FALCON) | 전자서명 | 격자 | 표준화 진행 중 |
| (예정) | **HQC** | 키 교환 (ML-KEM의 예비) | 오류 정정 부호 | 2025년 3월 선정, NIST는 2027년 확정을 계획 |

HQC는 ML-KEM이 깨지는 상황에 대비한 예비 자물쇠입니다. NIST는 ML-KEM과 **다른 수학**에 기반한 예비 표준이 필요해서 HQC를 골랐다고 밝혔습니다. SLH-DSA도 같은 이유로 ML-DSA와 다른 해시 기반 방식을 씁니다.

🍳 자물쇠 공장이 한 가지 설계만 쓰면, 그 설계의 약점 하나로 모든 자물쇠가 열립니다. 그래서 설계가 전혀 다른 **예비 자물쇠**를 따로 준비해 둡니다.

### 기존 자물쇠와 새 자물쇠 비교

새 자물쇠는 **훨씬 큽니다.** 이것이 전환에서 가장 현실적인 비용입니다. 표에서 X25519와 Ed25519는 각각 기존 타원곡선 암호로 하는 키 교환과 서명입니다.

| 알고리즘 | 용도 | 공개키 크기 | 암호문/서명 크기 | 비유 |
| --- | --- | --- | --- | --- |
| X25519 | 키 교환 (기존) | 32바이트 | 32바이트 | 주머니에 들어가는 자물쇠 |
| ML-KEM-768 | 키 교환 (PQC) | 1,184바이트 | 1,088바이트 | 손으로 들어야 하는 자물쇠 |
| Ed25519 | 서명 (기존) | 32바이트 | 64바이트 | 작은 봉인 |
| ML-DSA-65 | 서명 (PQC) | 1,952바이트 | 3,309바이트 | 큼직한 봉인 |
| SLH-DSA-SHA2-128s | 서명 (PQC) | 32바이트 | 7,856바이트 | 자물쇠는 작은데 봉인이 매우 큼 |

키 교환은 TLS 연결마다 한 번씩만 오가므로 1KB 남짓 늘어나는 것을 감당할 만합니다. 반면 서명은 인증서 체인(서버 인증서와 그것을 보증하는 인증서들의 묶음)에 여러 개가 들어가므로 크기 증가가 더 부담스럽고, 인증서 생태계 전체가 바뀌어야 해서 전환이 더 느립니다.

## 동작 순서

### KEM: 상자에 비밀 열쇠를 넣어 잠그기

ML-KEM은 이름 끝의 **KEM**(Key Encapsulation Mechanism, 키 캡슐화 메커니즘)이 말해 주듯, "비밀 열쇠를 상자에 넣고 잠그는" 방식입니다. 기존 Diffie-Hellman이 "두 사람이 각자 재료를 섞어 같은 열쇠를 만드는" 방식이었다면, KEM은 **한쪽이 비밀 열쇠를 만들어 상대의 자물쇠로 잠가 보내는** 방식입니다.

> 🍳 **비유: 비밀 열쇠를 넣은 작은 상자**
>
> 1. 친구가 열린 자물쇠(공개키)를 보내 줍니다.
> 2. 나는 새 **비밀 열쇠**를 하나 깎고, 작은 상자에 넣어 친구의 자물쇠로 잠급니다. 이 상자가 **캡슐**(암호문)입니다.
> 3. 캡슐을 친구에게 보냅니다.
> 4. 친구는 자기 열쇠(개인키)로 캡슐을 열어 비밀 열쇠를 꺼냅니다.
> 5. 이제 둘은 **똑같은 비밀 열쇠**를 갖고 있으니, 그 뒤의 대화는 빠른 대칭키 암호(AES 등)로 합니다.

실제로는 **작은 상자 = ML-KEM 암호문(캡슐)**, **상자 속 비밀 열쇠 = 32바이트 공유 비밀**입니다. 이 32바이트가 이후 AES 암호화의 키가 됩니다.

아래 그림에서 초록색 열쇠가 어디서 만들어지고 어떻게 양쪽에 같은 것이 생기는지 보면 됩니다. 중간에서 엿보는 사람은 자물쇠와 잠긴 캡슐만 볼 수 있습니다.

<figure class="dg">
<svg viewBox="0 0 640 330" role="img" aria-label="ML-KEM 키 캡슐화 순서. 받는 사람이 공개키인 열린 자물쇠를 보냅니다. 보내는 사람이 새 비밀 열쇠를 만들어 자물쇠로 잠근 캡슐을 만들고 돌려보냅니다. 받는 사람이 개인키로 캡슐을 열어 같은 비밀 열쇠를 얻습니다. 중간에서 엿보는 사람은 자물쇠와 캡슐만 볼 수 있습니다.">
<text class="dg-title" x="8" y="20">ML-KEM: 비밀 열쇠를 캡슐에 넣어 보냅니다</text>
<rect class="dg-sep" x="16" y="40" width="180" height="270" rx="10" fill="none"/>
<rect class="dg-sep" x="444" y="40" width="180" height="270" rx="10" fill="none"/>
<text class="dg-strong dg-center" x="106" y="58">친구 (받는 쪽)</text>
<text class="dg-strong dg-center" x="534" y="58">나 (보내는 쪽)</text>
<text class="dg-label dg-center" x="320" y="58">택배 길 (누구나 엿봄)</text>
<rect class="dg-surface" x="28" y="76" width="156" height="36" rx="6"/><text class="dg-center" x="106" y="94">🔑 개인키 (나만)</text>
<g class="dg-on dg-on-15"><rect class="dg-surface" x="28" y="124" width="156" height="36" rx="6"/><text class="dg-center" x="106" y="142">🔓 공개키 보냄</text><line class="dg-line" x1="184" y1="142" x2="446" y2="142"/><polygon class="dg-arrowhead" points="436,136 446,142 436,148"/><text class="dg-label dg-center" x="320" y="130">① 열린 자물쇠</text></g>
<g class="dg-on dg-on-35"><rect class="dg-b" x="456" y="124" width="156" height="36" rx="6"/><text class="dg-center dg-b-text" x="534" y="142">② 비밀 열쇠 생성</text></g>
<g class="dg-on dg-on-45"><rect class="dg-a" x="456" y="172" width="156" height="36" rx="6"/><text class="dg-center dg-a-text" x="534" y="190">③ 캡슐에 넣고 잠금</text></g>
<g class="dg-on dg-on-55"><line class="dg-line" x1="456" y1="222" x2="194" y2="222"/><polygon class="dg-arrowhead" points="204,216 194,222 204,228"/><text class="dg-label dg-center" x="320" y="210">④ 잠긴 캡슐 (암호문)</text></g>
<g class="dg-on dg-on-65"><rect class="dg-a" x="28" y="204" width="156" height="36" rx="6"/><text class="dg-center dg-a-text" x="106" y="222">⑤ 개인키로 캡슐 열기</text></g>
<g class="dg-on dg-on-75"><rect class="dg-b" x="28" y="252" width="156" height="36" rx="6"/><text class="dg-center dg-b-text" x="106" y="270">같은 비밀 열쇠</text><rect class="dg-b" x="456" y="252" width="156" height="36" rx="6"/><text class="dg-center dg-b-text" x="534" y="270">같은 비밀 열쇠</text></g>
<g class="dg-on dg-on-85"><rect class="dg-idle" x="220" y="252" width="200" height="36" rx="6"/><text class="dg-center dg-idle-text" x="320" y="270">엿본 사람: 자물쇠·캡슐뿐</text></g>
</svg>
<figcaption>그림 2. 비밀 열쇠는 한쪽에서 만들어 캡슐로 건너갑니다. 길 위에는 열쇠가 한 번도 맨몸으로 지나가지 않습니다.</figcaption>
</figure>

### 하이브리드: 자물쇠 두 개를 함께 채우기

새 자물쇠는 수년간 검증을 거쳤지만, 기존 자물쇠만큼 오래 쓰이지는 않았습니다. 혹시 모를 설계 결함이나 구현 실수가 걱정됩니다. 그래서 지금 인터넷은 **기존 자물쇠와 새 자물쇠를 함께 채우는** 하이브리드 방식을 씁니다.

> 🍳 **비유: 자물쇠 두 개를 채운 상자**
>
> 상자에 기존 자물쇠(X25519)와 새 자물쇠(ML-KEM)를 **둘 다** 채웁니다. 도둑이 상자를 열려면 두 자물쇠를 모두 열어야 합니다. 양자 열쇠공이 와도 새 자물쇠가 버티고, 새 자물쇠에 숨은 결함이 발견되어도 기존 자물쇠가 버팁니다.

실제로는 X25519와 ML-KEM으로 공유 비밀을 하나씩 얻고, **두 비밀을 섞어** 최종 키를 만듭니다. 공격자는 두 비밀을 모두 알아내야 최종 키를 얻을 수 있습니다.

아래 그림의 두 줄은 서로 다른 사고를 가정합니다. 어느 쪽 자물쇠가 부서지든 결과가 같다는 점을 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 260" role="img" aria-label="하이브리드 키 교환. 상자에 X25519와 ML-KEM 자물쇠를 함께 채웁니다. 양자 열쇠공이 와서 X25519가 부서져도 ML-KEM이 버텨 상자는 안전합니다. ML-KEM에서 결함이 발견되어 부서져도 X25519가 버텨 상자는 안전합니다.">
<text class="dg-title" x="8" y="20">① 양자 열쇠공이 나타난다면</text>
<rect class="dg-sep" x="16" y="34" width="392" height="60" rx="8" fill="none"/>
<text class="dg-label" x="24" y="112">자물쇠 두 개를 채운 상자 하나</text>
<rect class="dg-surface" x="28" y="44" width="180" height="40" rx="6"/><text class="dg-center" x="118" y="64">🔒 X25519 (기존)</text>
<rect class="dg-surface" x="216" y="44" width="180" height="40" rx="6"/><text class="dg-center" x="306" y="64">🔐 ML-KEM (새것)</text>
<rect class="dg-surface" x="440" y="44" width="184" height="40" rx="6"/><text class="dg-center dg-label" x="532" y="64">상자는?</text>
<g class="dg-on dg-on-25"><rect class="dg-bad" x="28" y="44" width="180" height="40" rx="6"/><text class="dg-center dg-bad-text" x="118" y="64">✗ 쇼어 알고리즘에 부서짐</text></g>
<g class="dg-on dg-on-45"><rect class="dg-b" x="216" y="44" width="180" height="40" rx="6"/><text class="dg-center dg-b-text" x="306" y="64">✓ 버팀</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="440" y="44" width="184" height="40" rx="6"/><text class="dg-center dg-b-text" x="532" y="64">✓ 여전히 잠김</text></g>
<line class="dg-sep" x1="0" y1="128" x2="640" y2="128"/>
<text class="dg-title" x="8" y="156">② 새 자물쇠에 숨은 결함이 발견된다면</text>
<rect class="dg-sep" x="16" y="170" width="392" height="60" rx="8" fill="none"/>
<text class="dg-label" x="24" y="248">자물쇠 두 개를 채운 상자 하나</text>
<rect class="dg-surface" x="28" y="180" width="180" height="40" rx="6"/><text class="dg-center" x="118" y="200">🔒 X25519 (기존)</text>
<rect class="dg-surface" x="216" y="180" width="180" height="40" rx="6"/><text class="dg-center" x="306" y="200">🔐 ML-KEM (새것)</text>
<rect class="dg-surface" x="440" y="180" width="184" height="40" rx="6"/><text class="dg-center dg-label" x="532" y="200">상자는?</text>
<g class="dg-on dg-on-25"><rect class="dg-bad" x="216" y="180" width="180" height="40" rx="6"/><text class="dg-center dg-bad-text" x="306" y="200">✗ 결함으로 부서짐</text></g>
<g class="dg-on dg-on-45"><rect class="dg-b" x="28" y="180" width="180" height="40" rx="6"/><text class="dg-center dg-b-text" x="118" y="200">✓ 버팀</text></g>
<g class="dg-on dg-on-65"><rect class="dg-b" x="440" y="180" width="184" height="40" rx="6"/><text class="dg-center dg-b-text" x="532" y="200">✓ 여전히 잠김</text></g>
</svg>
<figcaption>그림 3. 하이브리드는 "둘 중 하나만 버텨도 안전"하도록 만든 보험입니다.</figcaption>
</figure>

### TLS 1.3에서 실제로 일어나는 일

이 하이브리드 방식은 2026년 8월 **RFC 10024**로 표준이 되었고, 가장 널리 쓰이는 조합의 이름이 `X25519MLKEM768`입니다. 그림 2에서 열린 자물쇠를 보내던 친구가 여기서는 브라우저이고, 캡슐을 만들어 보내던 '나'가 서버입니다. HTTPS 연결이 시작될 때 순서는 다음과 같습니다.

1. **클라이언트 인사(ClientHello):** 브라우저가 "X25519MLKEM768을 쓸 수 있다"고 알리며, X25519 공개키(32바이트)와 ML-KEM-768 공개키(1,184바이트)를 **함께** 보냅니다.
2. **서버 응답(ServerHello):** 서버도 지원하면 이 조합을 고르고, 자신의 X25519 공개키와 ML-KEM **캡슐**(1,088바이트)을 돌려보냅니다.
3. **비밀 두 개 얻기:** 양쪽은 X25519로 공유 비밀 하나, ML-KEM 캡슐로 공유 비밀 하나를 얻습니다.
4. **하나로 섞기:** 두 비밀을 이어 붙여 TLS의 키 생성 과정에 넣습니다.
5. **대칭키로 대화:** 이후의 데이터는 이렇게 만든 키로 AES 등을 써서 암호화합니다.

🍳 상자 하나에 자물쇠 두 개를 채운 효과는 이렇게 나옵니다. 기존 방식과 새 방식으로 비밀 열쇠 조각을 하나씩 얻고, 두 조각을 **붙여서** 하나의 열쇠로 깎습니다. 조각 하나만 훔쳐서는 열쇠를 만들 수 없습니다.

이 조합은 이미 널리 쓰이고 있습니다. Cloudflare는 2025년 10월 말 기준으로 **자사로 들어오는 사람(브라우저) 트래픽의 절반 이상**이 양자내성 키 교환을 쓴다고 밝혔고, 주요 브라우저의 최신 버전과 OpenSSL, Go 등이 `X25519MLKEM768`을 기본으로 켰다고 설명했습니다.

### 방식 비교

| 방식 | 하는 일 | 비유 | 장점 | 단점 |
| --- | --- | --- | --- | --- |
| 기존만 (X25519) | 타원곡선 키 교환 | 작은 기존 자물쇠 하나 | 작고 빠름, 오래 검증됨 | 양자컴퓨터에 깨짐, 지금 수집 공격에 노출 |
| PQC만 (ML-KEM) | 격자 기반 키 캡슐화 | 큰 새 자물쇠 하나 | 양자컴퓨터에 내성 | 상대적으로 새로움, 크기가 큼 |
| 하이브리드 (X25519MLKEM768) | 두 방식을 함께 쓰고 비밀을 섞음 | 자물쇠 두 개 | 둘 중 하나만 버텨도 안전 | 크기가 가장 크고 계산을 두 번 함 |

## 실전 준비물

이제부터는 개발자를 위한 실전 코드입니다. JDK 25, Kotlin 2.5.0 기준입니다.

JDK는 **JDK 24부터** ML-KEM(JEP 496)과 ML-DSA(JEP 497)를 표준 API로 제공합니다. 외부 라이브러리 없이 `java.security`와 `javax.crypto`만으로 쓸 수 있습니다. 이 글은 이 기능이 들어간 첫 LTS(장기 지원 버전)인 JDK 25를 기준으로 합니다.

```kotlin
// build.gradle.kts
plugins {
    kotlin("jvm") version "2.5.0"
}

kotlin {
    jvmToolchain(25)
}

repositories {
    mavenCentral()
}

dependencies {
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
}
```

JDK 23 이하에서 써야 한다면 Bouncy Castle 같은 외부 보안 제공자가 필요합니다.

## 기본 사용: ML-KEM으로 비밀 열쇠 나누기

그림 2의 순서를 그대로 코드로 옮깁니다.

```kotlin
// src/main/kotlin/pqc/MlKemExample.kt
package pqc

import java.security.KeyPairGenerator
import javax.crypto.KEM

fun main() {
    // ① 친구(받는 쪽): 자물쇠와 열쇠 한 쌍을 만들고, 열린 자물쇠(공개키)를 공개
    val friendKeys = KeyPairGenerator.getInstance("ML-KEM-768").generateKeyPair()

    // ②③ 나(보내는 쪽): 공개키로 비밀 열쇠를 만들고 캡슐에 잠금
    val encapsulator = KEM.getInstance("ML-KEM").newEncapsulator(friendKeys.public)
    val encapsulated = encapsulator.encapsulate()
    val mySecret = encapsulated.key()             // 내가 가진 비밀 열쇠 (32바이트)
    val capsule = encapsulated.encapsulation()    // ④ 친구에게 보낼 캡슐 (1,088바이트)

    // ⑤ 친구: 개인키로 캡슐을 열어 비밀 열쇠를 꺼냄
    val decapsulator = KEM.getInstance("ML-KEM").newDecapsulator(friendKeys.private)
    val friendSecret = decapsulator.decapsulate(capsule)

    println("공개키 ${friendKeys.public.encoded.size}바이트, 캡슐 ${capsule.size}바이트")
    println("같은 비밀 열쇠인가? ${mySecret.encoded.contentEquals(friendSecret.encoded)}")
}
```

Kotlin에서 배열끼리 `==`로 비교하면 내용이 아니라 같은 객체인지를 비교하므로, 바이트 배열의 내용 비교는 `contentEquals`로 합니다.

`friendKeys.public.encoded`는 X.509 형식으로 감싼 값이라 순수 공개키(1,184바이트)보다 조금 더 깁니다. 캡슐은 감싸지 않은 값이라 1,088바이트 그대로입니다.

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `KeyPairGenerator.getInstance("ML-KEM-768")` | ML-KEM-768 키 쌍 생성 | 자물쇠와 열쇠 한 쌍 만들기 |
| `KEM.newEncapsulator(publicKey)` | 공개키로 캡슐화 준비 | 친구의 열린 자물쇠 받아 들기 |
| `encapsulate()` | 공유 비밀 생성 + 캡슐 생성 | 비밀 열쇠를 깎아 상자에 넣고 잠금 |
| `Encapsulated.key()` | 보내는 쪽의 공유 비밀 | 내 손에 남은 비밀 열쇠 |
| `Encapsulated.encapsulation()` | 상대에게 보낼 암호문 | 잠긴 캡슐 |
| `KEM.newDecapsulator(privateKey).decapsulate(capsule)` | 개인키로 공유 비밀 복원 | 친구가 자기 열쇠로 캡슐을 엶 |

ML-KEM에는 세 가지 강도가 있습니다. `"ML-KEM-512"`, `"ML-KEM-768"`, `"ML-KEM-1024"` 순으로 안전성 수준과 크기가 함께 커지고, 이름 없이 `"ML-KEM"`으로 만들면 ML-KEM-768이 기본입니다. TLS 하이브리드가 768을 쓰는 것처럼 보통은 768을 고르면 됩니다.

> 💡 KEM이 만들어 주는 것은 **비밀 열쇠뿐**입니다. 실제 데이터는 이 비밀로 AES-GCM 같은 대칭키 암호를 써서 암호화합니다. "ML-KEM으로 파일을 직접 암호화"하는 API는 없습니다.

## 기본 사용: ML-DSA로 서명하기

서명은 상자에 찍는 봉인입니다. 나만 가진 열쇠(개인키)로 봉인을 찍고, 받는 사람은 누구나 내가 나눠 준 열린 자물쇠(공개키)를 견본 삼아 봉인이 진짜인지 확인합니다.

```kotlin
// src/main/kotlin/pqc/MlDsaExample.kt
package pqc

import java.security.KeyPairGenerator
import java.security.Signature

fun main() {
    val keys = KeyPairGenerator.getInstance("ML-DSA-65").generateKeyPair()
    val message = "주문 #1024: 배송지 변경".toByteArray()

    // 봉인 찍기 (개인키)
    val seal = Signature.getInstance("ML-DSA").run {
        initSign(keys.private)
        update(message)
        sign()
    }

    // 봉인 확인 (공개키)
    val valid = Signature.getInstance("ML-DSA").run {
        initVerify(keys.public)
        update(message)
        verify(seal)
    }

    println("서명 ${seal.size}바이트, 검증 결과: $valid")
}
```

`run { ... }`은 블록 안에서 `Signature` 객체를 `this`로 두고 마지막 식의 값을 돌려줍니다. Java처럼 변수를 만들어 메서드를 여러 번 부르는 코드를 한 덩어리로 묶은 것입니다.

서명은 ML-DSA-65 기준으로 3,309바이트입니다. Ed25519의 64바이트와 비교하면 크기 차이를 실감할 수 있습니다.

| 코드 | 하는 일 | 비유 |
| --- | --- | --- |
| `getInstance("ML-DSA-65")` | ML-DSA-65 키 쌍 생성 (44, 65, 87 중 선택) | 봉인을 찍을 열쇠와 확인용 견본(열린 자물쇠) 만들기 |
| `initSign(privateKey)` + `sign()` | 서명 생성 | 내 열쇠로 봉인 찍기 |
| `initVerify(publicKey)` + `verify(sig)` | 서명 검증 | 견본과 대조해 진짜 봉인인지 확인 |

## 심화: TLS에서 하이브리드 키 교환 쓰기

대부분의 개발자는 ML-KEM을 직접 부를 일이 거의 없습니다. 실제로 가장 많이 만나는 곳은 **HTTPS 연결**이고, 여기서는 TLS 라이브러리가 그림 3의 하이브리드를 알아서 처리합니다.

JDK는 **JDK 27**에서 TLS 1.3 하이브리드 키 교환(JEP 527)을 넣었습니다. `X25519MLKEM768`, `SecP256r1MLKEM768`, `SecP384r1MLKEM1024` 세 가지를 지원하고, **`X25519MLKEM768`이 기본 목록의 첫 번째**라서 `javax.net.ssl`을 쓰는 애플리케이션은 코드를 바꾸지 않아도 상대가 지원하면 하이브리드로 연결됩니다. Oracle은 이 기능을 LTS 버전에도 차례로 내려보내는(backport) 계획을 밝혔으니, 쓰는 JDK 배포판의 릴리스 노트에서 지원 여부를 확인하세요.

어떤 키 교환 방식을 어떤 순서로 쓸지 직접 정하고 싶다면 `SSLParameters`의 `namedGroups`를 지정합니다. 앞의 예제와 달리, 아래 코드로 하이브리드 연결을 하려면 JDK 27 이상이나 이 기능이 backport된 JDK가 필요합니다.

```kotlin
// src/main/kotlin/pqc/HybridTlsClient.kt
package pqc

import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import javax.net.ssl.SSLParameters

fun main() {
    val params = SSLParameters().apply {
        protocols = arrayOf("TLSv1.3")
        namedGroups = arrayOf("X25519MLKEM768", "x25519")   // 하이브리드 우선, 안 되면 기존 방식
    }

    val client = HttpClient.newBuilder()
        .sslParameters(params)
        .build()

    val response = client.send(
        HttpRequest.newBuilder(URI.create("https://www.cloudflare.com/")).build(),
        HttpResponse.BodyHandlers.discarding(),
    )
    println("status=${response.statusCode()}")
}
```

`apply { ... }`는 객체를 만든 직후 설정을 몰아서 하고 그 객체를 그대로 돌려줍니다. Java의 `setNamedGroups(...)` 같은 setter는 Kotlin에서 `namedGroups = ...`처럼 프로퍼티 대입으로 씁니다.

애플리케이션 전체에 적용하려면 코드 대신 JVM 옵션을 씁니다.

```text
-Djdk.tls.namedGroups=X25519MLKEM768,x25519,secp256r1
```

| 설정 | 하는 일 | 비유 |
| --- | --- | --- |
| `X25519MLKEM768` | X25519 + ML-KEM-768 하이브리드 | 기존 자물쇠와 새 자물쇠를 함께 채움 |
| `SecP256r1MLKEM768` | P-256 + ML-KEM-768 하이브리드 | 다른 모양의 기존 자물쇠와 새 자물쇠 |
| `SecP384r1MLKEM1024` | P-384 + ML-KEM-1024 하이브리드 | 더 크고 튼튼한 자물쇠 두 개 |
| `x25519` | 기존 타원곡선 키 교환 | 기존 자물쇠 하나 (상대가 새 자물쇠를 모를 때의 대비) |
| 목록의 순서 | 서로 지원하는 것 중 앞쪽을 우선 | "가능하면 이걸로, 안 되면 저걸로" |

> 💡 목록에서 기존 방식(`x25519`)을 빼면 하이브리드를 지원하지 않는 서버와는 **연결 자체가 실패**합니다. 전환 기간에는 하이브리드를 앞에, 기존 방식을 뒤에 두는 것이 안전합니다.

> 💡 실제로 어떤 방식이 협상됐는지는 `-Djavax.net.debug=ssl:handshake`로 핸드셰이크 로그를 켜서 확인할 수 있습니다. 서버 쪽의 지원 여부는 Cloudflare 같은 CDN을 앞에 두었다면 CDN이, 서버가 TLS 연결을 직접 받는다면 그 서버(Nginx, Tomcat 등)의 TLS 라이브러리 버전이 결정합니다.

### 심화: 하이브리드를 손으로 조립해 보기 (학습용)

TLS가 내부에서 하는 일을 이해하기 위해, X25519와 ML-KEM 비밀을 직접 섞어 봅니다. **실무에서는 이렇게 직접 조립하지 말고 TLS나 검증된 라이브러리를 쓰세요.** 아래 코드는 원리를 보여 주는 용도입니다.

```kotlin
// src/main/kotlin/pqc/HybridByHand.kt
package pqc

import java.security.KeyPairGenerator
import java.security.MessageDigest
import javax.crypto.KEM
import javax.crypto.KeyAgreement

fun main() {
    // 친구: 자물쇠 두 종류를 준비
    val friendX = KeyPairGenerator.getInstance("X25519").generateKeyPair()
    val friendMl = KeyPairGenerator.getInstance("ML-KEM-768").generateKeyPair()

    // 나: X25519 키 쌍을 만들고, ML-KEM 캡슐을 만듦
    val myX = KeyPairGenerator.getInstance("X25519").generateKeyPair()
    val encapsulated = KEM.getInstance("ML-KEM").newEncapsulator(friendMl.public).encapsulate()

    val myCombined = combine(
        mlKemSecret = encapsulated.key().encoded,
        x25519Secret = x25519(myX.private, friendX.public),
    )

    // 친구: 내 X25519 공개키와 캡슐을 받아 같은 계산
    val friendMlSecret = KEM.getInstance("ML-KEM").newDecapsulator(friendMl.private)
        .decapsulate(encapsulated.encapsulation()).encoded
    val friendCombined = combine(
        mlKemSecret = friendMlSecret,
        x25519Secret = x25519(friendX.private, myX.public),
    )

    println("최종 열쇠가 같은가? ${myCombined.contentEquals(friendCombined)}")
}

private fun x25519(myPrivate: java.security.PrivateKey, otherPublic: java.security.PublicKey): ByteArray =
    KeyAgreement.getInstance("X25519").run {
        init(myPrivate)
        doPhase(otherPublic, true)
        generateSecret()
    }

// 학습용: 두 비밀을 이어 붙여 해시. 실제 TLS는 이어 붙인 값을 TLS 1.3 키 생성 과정(HKDF)에 넣습니다.
private fun combine(mlKemSecret: ByteArray, x25519Secret: ByteArray): ByteArray =
    MessageDigest.getInstance("SHA-256").digest(mlKemSecret + x25519Secret)
```

Kotlin에서는 `ByteArray`끼리 `+`로 이어 붙일 수 있습니다. 매개변수에 이름을 붙여 부르면(`mlKemSecret = ...`) 두 비밀의 순서를 헷갈리지 않습니다.

`X25519MLKEM768`은 이름과 달리 **ML-KEM 비밀을 앞에, X25519 비밀을 뒤에** 붙입니다. 위 코드도 같은 순서로 맞췄습니다.

## 알아둘 점

- **크기가 커져서 생기는 문제:** 하이브리드 키 교환을 쓰면 ClientHello가 1KB 넘게 커집니다. 큰 ClientHello를 제대로 처리하지 못하는 일부 오래된 네트워크 장비(방화벽, 프록시 등) 때문에 연결이 실패하는 사례가 보고되었습니다. 사내망에서 PQC를 켠 뒤 특정 구간에서만 연결이 끊긴다면 이 문제를 의심해 보세요.
- **서명 전환은 더 느립니다.** 키 교환은 연결하는 양쪽만 지원하면 되지만, 서명은 인증서를 발급하는 CA와 이를 검증하는 모든 클라이언트가 함께 바뀌어야 합니다.
- **직접 구현하지 마세요.** 격자 암호는 수학뿐 아니라 실행 시간 차이로 비밀이 새는 부채널 공격 등 구현상의 함정이 많습니다. JDK, OpenSSL, BoringSSL처럼 검증된 구현을 쓰세요.
- **암호 민첩성(crypto agility):** 알고리즘 이름이 코드 곳곳에 하드코딩되어 있으면 나중에 또 바꾸기 어렵습니다. 알고리즘을 설정으로 빼 두고, 우리 시스템이 어디서 어떤 암호를 쓰는지 목록을 만들어 두는 것이 전환의 첫걸음입니다.
- **대칭키 암호와 해시는 그대로 써도 됩니다.** 다만 키 길이가 짧은 설정(예: 128비트 미만)은 이번 기회에 점검하세요.
- **양자컴퓨터가 언제 나올지는 아무도 확실히 말하지 못합니다.** 대신 NIST가 정한 2030년(사용 중단 권고)과 2035년(사용 금지)이 실무 일정의 기준이 됩니다.
- **검증 범위:** 이 글의 Kotlin 코드는 Kotlin 2.5.0으로 **컴파일까지만 확인했고, JDK 25 이상에서 직접 실행해 보지는 못했습니다.** API 이름과 사용법은 JEP 496·497·527 문서와 JDK 릴리스 노트를 기준으로 확인했고, 크기 수치는 FIPS 표준과 RFC에 정의된 값입니다.

## 정리

양자내성암호는 **양자 열쇠공도 열지 못하는 새 자물쇠로 공개키 암호를 바꾸는 일**입니다.

- **위협:** 쇼어 알고리즘은 RSA와 ECC를 깨뜨립니다. 대칭키와 해시는 영향이 제한적입니다.
- **지금 바꾸는 이유:** 지금 수집하고 나중에 해독하는 공격 때문에, 키 교환은 양자컴퓨터가 나오기 **전에** 바뀌어야 합니다.
- **표준:** 키 교환은 ML-KEM(FIPS 203), 서명은 ML-DSA(FIPS 204)와 SLH-DSA(FIPS 205)가 확정됐고, FN-DSA(FIPS 206)와 예비 키 교환 HQC가 표준화 중입니다.
- **하이브리드:** TLS는 `X25519MLKEM768`처럼 기존 방식과 새 방식을 함께 써서, 둘 중 하나만 버텨도 안전하게 만듭니다.
- **Kotlin/JDK:** JDK 24부터 `KEM`, `Signature` API로 ML-KEM과 ML-DSA를 쓸 수 있고, JDK 27부터 TLS 하이브리드가 기본으로 켜집니다.

> 🎯 **사용하는 이유:** 지금 주고받는 데이터가 미래의 양자컴퓨터에 의해 해독되지 않도록, 양자컴퓨터로도 풀기 어려운 문제에 기반한 공개키 암호로 키 교환과 전자서명을 바꾸기 위해서입니다.
>
> 🎯 **극복한 문제:** 모든 공개키 암호가 소인수분해·이산로그라는 같은 종류의 문제에 기대어 쇼어 알고리즘 하나에 함께 무너질 수 있던 구조를, 다른 수학 문제와 하이브리드 도입으로 해결했습니다.

기존 자물쇠인 RSA의 원리가 궁금하다면 [RSA 글](/posts/rsa-encryption/)을 함께 읽어 보세요. 더 나아가 보고 싶다면, 인증서까지 양자내성으로 바꾸는 **PQC 인증서와 하이브리드 서명** 논의와, 우리 서비스가 쓰는 암호를 목록으로 만드는 **암호 자산 목록(CBOM)** 을 이어서 살펴보세요.
