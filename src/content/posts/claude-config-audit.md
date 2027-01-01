---
title: "주방 점검하는 날: 내가 쓴 Claude 설정, 제대로 썼는지 확인하고 덜어 내기"
description: "내가 쓴 CLAUDE.md, 규칙, 스킬, 훅, 서브에이전트가 제대로 작동하는지, 필요 없는 부분은 없는지 확인하는 방법을 정리합니다. 읽히는가, 맞는가, 효과가 있는가, 아직 필요한가 네 가지 질문과 직접 돌려 본 점검 스크립트를 식당 주방 비유로 설명합니다."
pubDatetime: 2027-01-01T14:00:00+09:00
tags:
  - 개발
  - Claude
  - AI 에이전트
---

`CLAUDE.md`에 규칙을 적고, 스킬을 몇 개 만들고, 위험한 수정을 막는 훅도 달았습니다. 몇 달이 지나자 파일은 꽤 길어졌습니다. 그런데 이 중에서 실제로 읽히는 것은 몇 개일까요? 지워도 아무 일이 없는 줄은 어느 것일까요? 설정에는 컴파일러가 없어서, 잘못 써도 대개 오류 없이 조용히 무시됩니다.

이 글은 이미 써 둔 설정을 점검하는 방법을 다룹니다. 잘 작성됐는지 확인하고, 불필요한 부분을 찾아 덜어 내고, 부족한 곳을 보완하는 순서입니다.

> 💡 각 설정이 무엇인지는 [주방 하나를 차리는 일, Claude 에이전트 구성하기](/posts/claude-agent-setup/)에서, 처음에 잘 쓰는 법은 [레시피는 짧게, 주방은 가볍게](/posts/claude-skill-harness-authoring/)에서 다뤘습니다. 이 글만 읽어도 따라올 수 있게 필요한 용어는 다시 풀었습니다.

## 왜 설정을 점검할까?

**1. 왜 이미 쓴 설정을 다시 점검해야 하나요?**
적어 둔 것과 실제로 작동하는 것이 다를 수 있기 때문입니다. 파일 위치가 틀린 스킬은 목록에 나타나지 않고, 종료 코드(프로그램이 끝나면서 남기는 숫자)를 잘못 쓴 훅은 막아야 할 일을 그대로 통과시킵니다.

**2. 왜 잘못된 설정을 바로 알아채지 못하나요?**
모델은 설정이 빠져도 일을 계속하기 때문입니다. 규칙을 못 읽은 모델도 그럴듯한 결과를 내놓으므로, 결과만 봐서는 규칙을 읽고 지킨 것인지 우연히 맞은 것인지 구분되지 않습니다.

**3. 그러면 지금까지는 어떻게 관리했나요?**
문제가 생길 때마다 한 줄씩 더했습니다. 규칙이 안 지켜지면 강조를 붙이고, 비슷한 규칙을 다른 파일에 또 적었습니다. 잘 되는지는 한두 번 써 본 느낌으로 판단했습니다.

**4. 그 방식의 한계는 무엇이었나요?**
더하기만 하니 파일이 길어지고, 서로 어긋나는 지시와 사라진 폴더를 가리키는 지시가 쌓였습니다. 공식 문서는 파일이 길수록 지시를 덜 따르고, 두 지시가 어긋나면 모델이 그중 하나를 임의로 고를 수 있다고 설명합니다. 어떤 줄이 효과가 있는지 모르니 지울 수도 없었습니다.

**5. 점검은 이 한계를 어떻게 극복하나요?**
느낌을 확인 가능한 질문으로 바꿉니다. 무엇이 읽혔는지는 명령으로 보고, 형식은 검사 도구로 확인하고, 효과는 설정이 있을 때와 없을 때를 비교해서 잽니다. 차이가 없는 설정은 근거를 가지고 지울 수 있습니다.

> 🎯 **사용하는 이유:** 내가 쓴 설정이 실제로 읽히고 효과를 내는지 확인하고, 필요 없는 부분을 안심하고 덜어 내기 위해서입니다.
>
> 🎯 **극복한 문제:** 문제가 생길 때마다 지시를 더하기만 하고, 잘못된 설정은 조용히 무시되어 무엇이 효과 있는지 알 수 없던 문제를 해결합니다.

## 기본 개념: 네 가지 질문으로 점검하기

> 🍳 **비유: 주방 점검하는 날**
>
> 식당을 몇 년 운영하면 주방에 물건이 쌓입니다. 벽의 규칙판에는 없어진 메뉴의 주의 사항이 남아 있고, 레시피 카드 한 장은 냉장고 뒤로 넘어가 아무도 못 봅니다. 가스 차단기는 달려 있지만 마지막으로 시험해 본 날이 언제인지 모릅니다.
>
> 그래서 사장님이 하루 날을 잡습니다. 물건마다 네 가지를 묻습니다. **요리사 눈에 보이는 곳에 있나? 적힌 내용이 지금도 맞나? 실제로 효과가 있나? 치워도 똑같지 않나?**

이 비유에서 요리사는 모델(Claude)이고, 주방에 갖춰 둔 것들이 우리가 쓴 설정입니다. 모델을 둘러싼 이 실행 환경 전체를 **하네스**라고 부릅니다.

| 설정 | 주방 비유 | 하는 일 |
| --- | --- | --- |
| `CLAUDE.md` | 벽의 규칙판 | 세션마다 읽히는 프로젝트 지시 |
| 규칙(`.claude/rules/`) | 코너별 안내문 | `paths`를 적으면 그 경로의 파일을 다룰 때만 읽힘 |
| 스킬 | 레시피 카드 | 평소에는 이름과 설명만 보이고, 필요할 때 본문을 펼침 |
| 훅 | 가스 차단기 | 정해진 시점에 모델의 판단과 상관없이 실행되는 스크립트 |
| 권한(`deny`) | 잠긴 창고 | 쓰지 못하게 막아 둔 도구와 파일 |
| 서브에이전트 | 보조 요리사 | 따로 일하고 결과만 돌려주는 일꾼 |

네 질문은 순서가 중요합니다. 읽히지도 않는 규칙의 문장을 다듬는 것은 헛일이기 때문입니다. 아래 그림에서 설정 다섯 개가 질문을 하나씩 지나며 어디서 걸리고, 걸린 뒤 어떻게 처리되는지 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 318" role="img" aria-label="설정 다섯 개가 네 가지 질문을 차례로 지나는 과정. 경로를 잘못 적은 규칙은 첫 질문인 읽히나에서 걸려 위치를 고칩니다. 없어진 폴더를 안내하는 줄은 맞나에서 걸려 지우거나 고칩니다. 자꾸 어기는 금지 줄은 효과 있나에서 걸려 훅으로 옮깁니다. 모델이 이미 아는 상식은 필요한가에서 걸려 지웁니다. 우리 팀만의 테스트 규칙은 모두 통과해 남습니다.">
<text class="dg-title dg-center" x="234" y="20">① 읽히나</text><text class="dg-title dg-center" x="350" y="20">② 맞나</text><text class="dg-title dg-center" x="466" y="20">③ 효과 있나</text><text class="dg-title dg-center" x="582" y="20">④ 필요한가</text>
<text x="4" y="64">경로를 잘못 적은 규칙</text><text x="4" y="110">없어진 폴더 안내</text><text x="4" y="156">자꾸 어기는 금지 줄</text><text x="4" y="202">모델이 이미 아는 상식</text><text x="4" y="248">우리 팀만의 테스트 규칙</text>
<line class="dg-sep" x1="292" y1="8" x2="292" y2="270"/><line class="dg-sep" x1="408" y1="8" x2="408" y2="270"/><line class="dg-sep" x1="524" y1="8" x2="524" y2="270"/>
<g class="dg-on dg-on-15"><rect class="dg-bad" x="182" y="42" width="104" height="34" rx="6"/><text class="dg-center dg-bad-text" x="234" y="59">✗ 경로 고침</text><text class="dg-center" x="234" y="105">✓</text><text class="dg-center" x="234" y="151">✓</text><text class="dg-center" x="234" y="197">✓</text><text class="dg-center" x="234" y="243">✓</text></g>
<g class="dg-on dg-on-35"><rect class="dg-bad" x="298" y="88" width="104" height="34" rx="6"/><text class="dg-center dg-bad-text" x="350" y="105">✗ 내용 고침</text><text class="dg-center" x="350" y="151">✓</text><text class="dg-center" x="350" y="197">✓</text><text class="dg-center" x="350" y="243">✓</text></g>
<g class="dg-on dg-on-55"><rect class="dg-a" x="414" y="134" width="104" height="34" rx="6"/><text class="dg-center dg-a-text" x="466" y="151">✗ 훅으로</text><text class="dg-center" x="466" y="197">✓</text><text class="dg-center" x="466" y="243">✓</text></g>
<g class="dg-on dg-on-75"><rect class="dg-cancel" x="530" y="180" width="104" height="34" rx="6"/><text class="dg-center dg-cancel-text" x="582" y="197">✗ 지움</text><rect class="dg-b" x="530" y="226" width="104" height="34" rx="6"/><text class="dg-center dg-b-text" x="582" y="243">✓ 남김</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="300" text-anchor="middle">걸린 질문이 다르면 처방도 다릅니다</text></g>
</svg>
<figcaption>그림 1. 설정은 네 질문을 순서대로 지나고, 어디서 걸렸는지에 따라 고치기, 옮기기, 지우기로 갈립니다.</figcaption>
</figure>

## 무엇으로 확인할까: 점검 방법 비교

눈으로 다시 읽는 것 말고도 세 가지 방법이 있습니다. 빠르고 공짜인 것부터 쓰고, 비싼 것은 꼭 필요한 곳에만 씁니다.

| 방법 | 답해 주는 질문 | 비용 | 한계 | 비유 |
| --- | --- | --- | --- | --- |
| 눈으로 다시 읽기 | 거의 없음 | 내 시간 | 쓴 사람은 뜻을 이미 알아서 모호한 곳을 못 봄 | 사장님이 자기 글씨 읽기 |
| 상태 확인 명령, 검사 도구 | ① 읽히나, ② 맞나 | 거의 없음 | 내용이 좋은지는 모름 | 전원과 유통기한 확인 |
| 모델에게 검토 맡기기 (`/doctor`) | ② 맞나, ④ 필요한가 | 모델 호출 몇 번 | 제안일 뿐, 실제 효과를 잰 것은 아님 | 경력자에게 둘러봐 달라고 하기 |
| 있을 때와 없을 때 비교 | ③ 효과 있나, ④ 필요한가 | 모델 호출 여러 번 | 드물게 나는 사고는 안 잡힘 | 같은 요리를 카드 있이, 없이 만들어 보기 |

설정 종류마다 확인할 것도 다릅니다.

| 설정 | 읽히나 | 맞나 | 효과 있나 | 필요한가 |
| --- | --- | --- | --- | --- |
| `CLAUDE.md` | `/context all`의 Memory files | 없는 경로·명령, 서로 어긋나는 줄 | 규칙을 지킨 횟수 | 그 줄을 빼도 같은가 |
| 규칙 | `InstructionsLoaded` 훅 기록 | `paths`가 실제 폴더와 맞는가 | 규칙을 지킨 횟수 | 지금도 그 폴더를 쓰는가 |
| 스킬 | `/skills` | `claude plugin validate` | 불러야 할 때 부르는가, 결과가 나아지는가 | `/skill-doctor`의 사용 횟수 |
| 훅 | `/hooks` | 스크립트 존재, 실행 권한 | 샘플 입력의 종료 코드 | 취향을 막고 있지는 않은가 |
| 권한 | `/permissions` | 규칙 문법 | 막힐 일을 시켜 보기 | 더는 없는 파일을 막고 있는가 |
| 서브에이전트 | `/context all`의 서브에이전트 목록 | `claude plugin validate`, 도구 이름 | 심어 둔 문제를 찾는가 | 메인이 직접 해도 같은가 |

## 동작 순서: 점검 하루 일정

1. **지금 상태를 커밋합니다.** 지웠다가 되돌릴 수 있어야 과감하게 덜어 냅니다.
2. **읽히는지 봅니다.** 세션에서 `/context all`, `/skills`, `/hooks`를 열어 내가 쓴 파일이 모두 있는지 셉니다.
3. **기계 검사를 돌립니다.** 형식 오류, 없는 경로, 실행 권한을 확인합니다.
4. **모델에게 검토를 맡깁니다.** `/doctor`와 `/doctor prompt-audit`의 제안을 읽습니다.
5. **의심스러운 것만 비교 실험을 합니다.** 중요한 규칙과 지울까 말까 망설여지는 규칙이 대상입니다.
6. **처방합니다.** 고치기, 옮기기, 지우기 가운데 하나를 고르고, 한 번에 하나씩 바꿉니다.

🍳 전원이 꺼진 차단기를 분해해 볼 필요는 없습니다. 전원부터 확인하고, 그다음에 눌러 봅니다.

## 실전 준비물

이제부터는 개발자를 위한 실전 설정입니다. Claude Code 2.1.358 기준이고, 스크립트에는 `git`과 `jq`가 필요합니다. 예제는 Kotlin + Spring Boot 프로젝트를 가정했지만, 점검 대상이 설정 파일이라 코드는 셸 스크립트와 JSON으로 썼습니다.

세션 안에서 쓰는 명령은 다음과 같습니다. 터미널에서 쓰는 `claude doctor`와 세션 안의 `/doctor`는 하는 일이 다르니 구분해 두세요.

| 명령 | 하는 일 | 비유 |
| --- | --- | --- |
| `/context all` | 지금 모델이 보고 있는 것과 크기를 항목별로 보여 줌 | 요리사에게 지금 보이는 것 전부 읊어 보게 하기 |
| `/memory`, `/skills`, `/hooks`, `/permissions` | 종류별로 읽힌 설정을 보여 줌 | 코너별 점검표 |
| `/doctor` | 안 쓰는 확장, 코드만 봐도 알 수 있는 `CLAUDE.md` 내용 등을 찾아 수정을 제안 | 경력자의 전체 점검 |
| `/doctor prompt-audit` | 옛 모델용 지시, 없는 파일이나 명령, 서로 어긋나는 지시를 찾음 (2.1.283 이상) | 규칙판과 카드 내용 대조 |
| `/skill-doctor` | 스킬마다 차지하는 크기와 사용 횟수를 보여 줌 (2.1.252 이상) | 먼지 쌓인 카드 찾기 |
| `claude doctor` (터미널) | 세션 없이 설치 상태와 잘못된 설정 파일을 확인 | 문 열기 전 전기 점검 |

`/doctor`와 `/doctor prompt-audit`은 결과를 먼저 보여 주고, 내가 적용하라고 해야 파일을 고칩니다.

## 질문 1. 읽히는가

가장 먼저 `/context all`을 엽니다. 여기에 없는 `CLAUDE.md`는 모델에게 없는 것과 같습니다. 단, 하위 폴더의 `CLAUDE.md`와 `paths`가 있는 규칙은 해당 파일을 다룰 때 읽히므로 처음에는 안 보이는 것이 정상입니다.

그래서 이런 파일은 언제 읽혔는지 기록을 남겨 확인합니다. `InstructionsLoaded`는 `CLAUDE.md`나 규칙 파일이 읽힐 때마다 실행되는 훅입니다. `.claude/settings.local.json`에 잠시 넣어 둡니다.

```json
{
  "hooks": {
    "InstructionsLoaded": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "jq -r '[.load_reason, .file_path] | @tsv' >> ~/.claude/loaded.log"
          }
        ]
      }
    ]
  }
}
```

며칠 일한 뒤 `sort ~/.claude/loaded.log | uniq -c`로 세어 봅니다. 횟수 다음에 나오는 `session_start`는 세션 시작 때, `path_glob_match`는 `paths`가 맞아서 읽혔다는 뜻입니다. 예를 들어 Kotlin 파일에만 적용할 규칙을 `.claude/rules/kotlin.md`에 적어 두고 Kotlin 파일을 여러 번 고쳤는데, 기록에 `kotlin.md`가 한 번도 없다면 `paths`를 잘못 쓴 것입니다.

읽히지 않을 때 자주 나오는 원인은 정해져 있습니다.

| 증상 | 흔한 원인 | 고치는 법 |
| --- | --- | --- |
| 스킬이 `/skills`에 없음 | `.claude/skills/deploy.md`처럼 파일로 둠 | `.claude/skills/deploy/SKILL.md`로 옮기기 |
| 스킬은 보이는데 모델이 안 부름 | `disable-model-invocation: true`이거나 설명이 내가 쓰는 말과 다름 | 그 설정을 빼거나, 설명에 실제로 쓰는 표현 넣기 |
| 훅이 실행되지 않음 | `matcher`를 `"bash"`처럼 소문자로 씀 | 대소문자를 맞춰 `"Bash"`로 |
| 전역 훅과 권한이 무시됨 | `~/.claude.json`에 적음 | `~/.claude/settings.json`으로 옮기기 |
| 설정값이 안 먹힘 | `settings.local.json`의 같은 항목이 덮어씀 | `/status`로 읽힌 파일 확인 |

> 💡 설정 때문에 생긴 문제인지조차 모르겠다면 `claude --safe-mode`로 시작해 보세요. `CLAUDE.md`, 스킬, 훅, MCP 서버(외부 서비스 연결) 같은 사용자 설정을 끄고 시작합니다. 여기서 문제가 사라지면 원인은 꺼진 것들 가운데 있습니다.

## 질문 2. 맞는가

### 공식 검사 도구와 그 빈틈

`claude plugin validate`는 이름과 달리 플러그인(스킬과 훅 등을 묶어 설치하는 꾸러미)이 아닌 스킬과 서브에이전트 폴더도 검사합니다.

```bash
claude plugin validate --strict .claude/skills
claude plugin validate --strict .claude/agents
claude doctor
```

어디까지 잡아 주는지 궁금해서 설정을 일부러 망가뜨리고 돌려 봤습니다.

| 망가뜨린 것 | 결과 (`--strict` 없이) |
| --- | --- |
| 스킬 `description`의 따옴표를 닫지 않음 | `validate`가 오류로 잡음 |
| 스킬 맨 위 설정 블록의 닫는 `---`를 빠뜨림 | 경고만 나오고 종료 코드는 0 |
| 서브에이전트에 `description`이 없음 | 경고만 나오고 종료 코드는 0 |
| 훅의 `matcher`를 배열로 씀 | `claude doctor`가 잡음 |
| 스킬을 폴더 없이 `.claude/skills/flat.md`로 둠 | 아무 말 없음 |
| 서브에이전트 `tools`에 `Glob`을 `Globb`으로 씀 | 아무 말 없음 |

세 번째 줄은 경고치고 결과가 큽니다. 공식 문서에 따르면 `description`이 없는 서브에이전트는 실행할 때 아예 건너뜁니다. 그래서 경고도 실패로 처리하는 `--strict`를 붙여야 합니다.

### 빈틈을 메우는 점검 스크립트

너무 긴 파일, 없는 경로, 잘못 놓인 스킬, 실행할 수 없는 훅은 스크립트로 찾습니다. 파일은 고치지 않습니다. `scripts/check-config.sh`로 저장합니다. 도구 이름의 오타(`Globb`)는 이 스크립트도 찾지 못하니 직접 확인해야 합니다.

```bash
#!/bin/bash
# Claude 설정에서 기계가 찾을 수 있는 문제만 찾는다. 파일은 고치지 않는다.
cd "$(git rev-parse --show-toplevel)" || exit 1
shopt -s nullglob globstar
found=0
report() { echo "[$1] $2"; found=1; }

# 1. 너무 긴 파일
for f in CLAUDE.md .claude/rules/**/*.md; do
  [ -f "$f" ] && n=$(wc -l < "$f") && [ "$n" -gt 200 ] && report "길이" "$f 가 ${n}줄입니다 (권장 200줄 이하)"
done
for f in .claude/skills/*/SKILL.md; do
  n=$(wc -l < "$f"); [ "$n" -gt 500 ] && report "길이" "$f 가 ${n}줄입니다 (권장 500줄 이하)"
done

# 2. 백틱으로 적은 경로 중 지금은 없는 것 (예시일 수도 있으니 알리기만 하고 실패로 치지 않음)
for f in CLAUDE.md .claude/rules/**/*.md .claude/skills/*/SKILL.md .claude/agents/**/*.md; do
  [ -f "$f" ] || continue
  grep -oE '`[A-Za-z0-9_.][A-Za-z0-9_./-]*/[A-Za-z0-9_./-]*`' "$f" | tr -d '`' | sort -u | while read -r path; do
    [ -e "$path" ] || [ -e "$(dirname "$f")/$path" ] || echo "[확인] $f 에 적힌 $path 가 없습니다"
  done
done

# 3. 폴더가 아니라 파일로 놓여서 읽히지 않는 스킬
for f in .claude/skills/*.md; do report "위치" "$f 는 .claude/skills/<이름>/SKILL.md 로 옮겨야 합니다"; done

# 4. 훅이 가리키는 스크립트가 있고, 실행할 수 있는가
for s in .claude/settings.json .claude/settings.local.json; do
  [ -f "$s" ] || continue
  jq empty "$s" || { report "형식" "$s 를 JSON으로 읽을 수 없습니다"; continue; }
  while read -r script; do
    if [ ! -f "$script" ]; then report "훅" "$s 가 부르는 $script 가 없습니다"
    elif [ ! -x "$script" ]; then report "훅" "$script 에 실행 권한이 없습니다 (chmod +x)"; fi
  done < <(jq -r '.hooks // {} | .. | .command? // empty' "$s" | grep -oE '\.claude/hooks/[A-Za-z0-9_./-]+' | sort -u)
done

[ "$found" -eq 0 ] && echo "OK: 꼭 고쳐야 할 문제는 없습니다"
exit "$found"
```

`globstar`를 쓰므로 bash 4 이상이 필요합니다. macOS에 기본으로 들어 있는 bash는 3.2라서, Homebrew로 설치한 bash로 실행해야 합니다.

일부러 망가뜨린 폴더에서는 이렇게 나왔습니다.

```text
[확인] CLAUDE.md 에 적힌 src/api/handlers/ 가 없습니다
[위치] .claude/skills/flat.md 는 .claude/skills/<이름>/SKILL.md 로 옮겨야 합니다
[훅] .claude/hooks/a.sh 에 실행 권한이 없습니다 (chmod +x)
[훅] .claude/settings.json 가 부르는 .claude/hooks/gone.sh 가 없습니다
```

이 블로그 저장소에서도 돌려 봤더니 `src/main/kotlin`과 `src/test/kotlin`이 없다고 나왔습니다. 확인해 보니 글의 예제 코드에 쓸 경로를 정한 규칙이라 틀린 것이 아니었습니다. 그래서 `[확인]`으로 나온 경로는 알리기만 하고 실패로 치지 않게 했습니다. 고칠지는 사람이 정합니다.

### 뜻이 맞는지는 모델에게 묻기

경로가 있는지는 기계가 알지만, 두 문장이 서로 어긋나는지는 읽어야 압니다. `/doctor prompt-audit`이 이 일을 합니다. 기본으로 `CLAUDE.md`, 규칙, 스킬, 서브에이전트를 모두 살피고, `/doctor prompt-audit .claude/skills/deploy`처럼 하나만 지정할 수도 있습니다.

직접 읽을 때는 한 줄마다 "지켰는지 확인할 수 있는 문장인가?"를 묻습니다. 공식 문서의 예를 옮기면 다음과 같습니다.

| 확인할 수 없는 문장 | 확인할 수 있는 문장 |
| --- | --- |
| 코드를 제대로 정리해라 | 들여쓰기는 2칸으로 한다 |
| 변경 사항을 테스트해라 | 커밋 전에 `npm test`를 실행한다 |
| 파일을 잘 정리해라 | API 핸들러는 `src/api/handlers/`에 둔다 |

확인할 수 있게 쓰면 다음 단계인 효과 측정도 쉬워집니다.

## 질문 3. 효과가 있는가

### 훅: 샘플 입력을 넣어 눌러 보기

훅은 모델 없이 시험할 수 있어서 가장 먼저, 가장 자주 확인할 만합니다. 특히 종료 코드를 봐야 합니다. 도구 실행 전에 도는 `PreToolUse` 훅을 종료 코드로 막으려면 **반드시 2로 끝나야 합니다.** 셸에서 흔히 실패를 뜻하는 1로 끝나면 오류로만 기록되고 작업은 그대로 진행됩니다.

아래 그림에서는 훅 세 개가 비밀번호 같은 값을 적어 두는 `.env` 파일의 수정 요청을 똑같이 받습니다. 실제로 막는 것은 하나뿐인 점을 보면 됩니다.

<figure class="dg">
<svg viewBox="0 0 640 282" role="img" aria-label="같은 .env 수정 요청을 세 가지 훅이 처리하는 모습. 종료 코드 2로 끝난 훅은 수정을 막습니다. 종료 코드 1로 끝난 훅은 오류만 남기고 수정이 그대로 진행됩니다. 실행 권한이 없어 126으로 끝난 훅도 수정이 그대로 진행됩니다.">
<text class="dg-title dg-center" x="80" y="20">요청</text><text class="dg-title dg-center" x="316" y="20">훅 (가스 차단기)</text><text class="dg-title dg-center" x="556" y="20">.env 파일</text>
<rect class="dg-surface" x="8" y="42" width="144" height="44" rx="6"/><text class="dg-center" x="80" y="64">.env 수정</text>
<rect class="dg-surface" x="8" y="112" width="144" height="44" rx="6"/><text class="dg-center" x="80" y="134">.env 수정</text>
<rect class="dg-surface" x="8" y="182" width="144" height="44" rx="6"/><text class="dg-center" x="80" y="204">.env 수정</text>
<rect class="dg-surface" x="212" y="42" width="208" height="44" rx="6"/><rect class="dg-surface" x="212" y="112" width="208" height="44" rx="6"/><rect class="dg-surface" x="212" y="182" width="208" height="44" rx="6"/>
<line class="dg-line" x1="152" y1="64" x2="200" y2="64"/><polygon class="dg-arrowhead" points="200,58 210,64 200,70"/><line class="dg-line" x1="152" y1="134" x2="200" y2="134"/><polygon class="dg-arrowhead" points="200,128 210,134 200,140"/><line class="dg-line" x1="152" y1="204" x2="200" y2="204"/><polygon class="dg-arrowhead" points="200,198 210,204 200,210"/>
<g class="dg-on dg-on-15"><text class="dg-center" x="316" y="64">발견하고 exit 2</text></g>
<g class="dg-on dg-on-25"><rect class="dg-b" x="480" y="42" width="152" height="44" rx="6"/><text class="dg-center dg-b-text" x="556" y="64">✓ 막힘</text></g>
<g class="dg-on dg-on-35"><text class="dg-center" x="316" y="134">발견하고 exit 1</text></g>
<g class="dg-on dg-on-45"><line class="dg-line" x1="420" y1="134" x2="468" y2="134"/><polygon class="dg-arrowhead" points="468,128 478,134 468,140"/><rect class="dg-bad" x="480" y="112" width="152" height="44" rx="6"/><text class="dg-center dg-bad-text" x="556" y="134">✗ 수정됨</text></g>
<g class="dg-on dg-on-55"><text class="dg-center" x="316" y="204">실행 권한 없음 (126)</text></g>
<g class="dg-on dg-on-65"><line class="dg-line" x1="420" y1="204" x2="468" y2="204"/><polygon class="dg-arrowhead" points="468,198 478,204 468,210"/><rect class="dg-bad" x="480" y="182" width="152" height="44" rx="6"/><text class="dg-center dg-bad-text" x="556" y="204">✗ 수정됨</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="264" text-anchor="middle">경보음만 울리고 가스는 계속 나옵니다</text></g>
</svg>
<figcaption>그림 2. 종료 코드로 작업을 막을 때는 2만 통합니다. 1이나 126으로 끝난 훅은 오류를 남길 뿐 수정은 그대로 진행됩니다.</figcaption>
</figure>

그래서 훅마다 "막아야 하는 입력"과 "통과시켜야 하는 입력"을 함께 넣어 봅니다. `scripts/test-hooks.sh`입니다.

```bash
#!/bin/bash
# 훅 스크립트에 샘플 입력을 넣고 종료 코드를 확인한다
cd "$(git rev-parse --show-toplevel)" || exit 1
HOOK=.claude/hooks/protect-files.sh
failed=0

expect() {  # expect <기대하는 종료 코드> <설명> <훅 입력 JSON>
  echo "$3" | "$HOOK" >/dev/null 2>&1
  local actual=$?
  if [ "$actual" -eq "$1" ]; then echo "PASS  $2"
  else echo "FAIL  $2 (기대 $1, 실제 $actual)"; failed=1; fi
}

expect 2 ".env 수정은 막는다"         '{"tool_input":{"file_path":"/app/.env"}}'
expect 2 "깨진 입력은 막는다"         'not json'
expect 0 "일반 코드는 통과시킨다"     '{"tool_input":{"file_path":"/app/src/main/kotlin/Order.kt"}}'
expect 0 "비슷한 이름은 통과시킨다"   '{"tool_input":{"file_path":"/app/docs/.environment.md"}}'

exit "$failed"
```

이 블로그의 [앞선 글](/posts/claude-agent-setup/)에 실은 `protect-files.sh`를 넣어 보니 네 번째에서 실패했습니다.

```text
PASS  .env 수정은 막는다
PASS  깨진 입력은 막는다
PASS  일반 코드는 통과시킨다
FAIL  비슷한 이름은 통과시킨다 (기대 0, 실제 2)
```

경로에 `.env`라는 글자가 들어 있기만 하면 막는 방식이라 `.environment.md`까지 막았습니다. 그 글을 쓸 때는 막아야 할 입력과 평범한 입력만 시험해서 놓쳤습니다. 경로를 폴더와 파일 이름 단위로 비교하도록 고치자 네 가지 모두 통과했습니다.

```bash
#!/bin/bash
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -er '.tool_input.file_path // ""') || { echo "Blocked: can't read hook input" >&2; exit 2; }
FILE_PATH="${FILE_PATH//\\//}"

case "/$FILE_PATH" in
  */.env | */.env.* | */gradle/wrapper/* | */.git/*)
    echo "Blocked: $FILE_PATH 는 보호된 파일입니다" >&2
    exit 2 ;;
esac

exit 0
```

스크립트가 통과해도 등록이 잘못됐을 수 있습니다. 마지막에는 실제 세션에서 `.env`를 고쳐 달라고 시켜 막히는지 봅니다. 권한의 `deny`도 같은 방법으로 확인합니다. 공식 문서에 따르면 `Bash(rm *)`를 막아도 `/bin/rm`이나 `find -delete`는 막지 못하니, 돌아가는 길도 함께 시험해 보세요.

### 규칙과 스킬: 있을 때와 없을 때 비교하기

글로 된 지시는 모델이 읽고 판단하므로 결과가 매번 조금씩 다릅니다. 한 번 해 보고 됐다고 말할 수 없습니다. 같은 요청을 여러 번 보내고, 규칙이 있을 때와 없을 때 지킨 횟수를 비교합니다.

> 🍳 **비유: 카드 있이 다섯 번, 없이 다섯 번**
>
> 레시피 카드가 쓸모 있는지 알고 싶으면 같은 요리를 카드를 주고 다섯 번, 카드 없이 다섯 번 만들어 보게 하면 됩니다. 카드를 본 요리사만 맛을 맞췄다면 카드가 일을 한 것입니다. 둘 다 똑같이 맞췄다면 그 카드는 요리사가 이미 아는 것을 적은 종이입니다.

아래 그림에서 가운데 두 칸의 숫자를 비교하고, 그 차이가 오른쪽 처방으로 이어지는 것을 보면 됩니다. 첫 줄의 "백틱 문장"은 Kotlin에서 테스트 이름을 백틱 기호로 감싸 문장처럼 쓰는 방식입니다.

<figure class="dg">
<svg viewBox="0 0 640 262" role="img" aria-label="규칙 세 개를 있을 때와 없을 때 각각 다섯 번씩 비교한 예시. 테스트 이름 규칙은 있을 때 5번, 없을 때 1번 지켜서 남깁니다. 예외를 무시하지 말라는 규칙은 있을 때도 없을 때도 5번 지켜서 지웁니다. 수정 후 포맷 규칙은 있을 때 3번, 없을 때 0번 지켜서 효과는 있지만 부족하므로 훅으로 옮깁니다.">
<text class="dg-title" x="4" y="20">규칙</text><text class="dg-title dg-center" x="262" y="16">있을 때</text><text class="dg-title dg-center" x="410" y="16">없을 때</text><text class="dg-title dg-center" x="562" y="16">처방</text>
<text x="4" y="62">테스트 이름은 백틱 문장</text><text x="4" y="122">예외를 무시하지 마라</text><text x="4" y="182">수정하면 꼭 포맷</text>
<line class="dg-sep" x1="0" y1="88" x2="640" y2="88"/><line class="dg-sep" x1="0" y1="148" x2="640" y2="148"/>
<rect class="dg-surface" x="196" y="38" width="132" height="40" rx="6"/><rect class="dg-surface" x="196" y="98" width="132" height="40" rx="6"/><rect class="dg-surface" x="196" y="158" width="132" height="40" rx="6"/>
<rect class="dg-surface" x="344" y="38" width="132" height="40" rx="6"/><rect class="dg-surface" x="344" y="98" width="132" height="40" rx="6"/><rect class="dg-surface" x="344" y="158" width="132" height="40" rx="6"/>
<g class="dg-on dg-on-15"><text class="dg-center" x="262" y="58">✓✓✓✓✓ 5/5</text><text class="dg-center" x="262" y="118">✓✓✓✓✓ 5/5</text><text class="dg-center" x="262" y="178">✓✗✓✗✓ 3/5</text></g>
<g class="dg-on dg-on-35"><text class="dg-center" x="410" y="58">✗✗✓✗✗ 1/5</text><text class="dg-center" x="410" y="118">✓✓✓✓✓ 5/5</text><text class="dg-center" x="410" y="178">✗✗✗✗✗ 0/5</text></g>
<g class="dg-on dg-on-55"><rect class="dg-b" x="492" y="38" width="140" height="40" rx="6"/><text class="dg-center dg-b-text" x="562" y="58">남긴다</text></g>
<g class="dg-on dg-on-65"><rect class="dg-cancel" x="492" y="98" width="140" height="40" rx="6"/><text class="dg-center dg-cancel-text" x="562" y="118">지운다</text></g>
<g class="dg-on dg-on-75"><rect class="dg-a" x="492" y="158" width="140" height="40" rx="6"/><text class="dg-center dg-a-text" x="562" y="178">훅으로 옮긴다</text></g>
<g class="dg-on dg-on-85"><text class="dg-title" x="320" y="238" text-anchor="middle">지킨 횟수보다 두 칸의 차이를 봅니다</text></g>
</svg>
<figcaption>그림 3. 이해를 돕기 위한 예시 숫자입니다. 두 칸이 같으면 규칙이 한 일이 없고, 차이가 나도 부족하면 더 강한 방법으로 옮깁니다.</figcaption>
</figure>

규칙 한 줄을 재는 스크립트는 짧습니다. `claude -p`는 대화 없이 한 번 실행하고 끝나는 모드라서 매번 새 세션으로 시작합니다. 아래는 "테스트 이름은 백틱 문장으로 쓴다"는 규칙을 재는 예입니다.

```bash
#!/bin/bash
# 같은 요청을 새 세션에서 여러 번 보내고, 결과가 규칙을 지킨 횟수를 센다
# 사용법: ./measure.sh <이름표> [횟수]
LABEL=$1
RUNS=${2:-5}
PROMPT='OrderService의 주문 취소를 확인하는 테스트 클래스를 작성해. 파일은 만들지 말고 코드만 출력해.'
followed() { grep -qE 'fun `[^`]+`' "$1"; }   # 규칙: 테스트 이름은 백틱 문장으로 쓴다

mkdir -p "/tmp/measure/$LABEL"
pass=0
for i in $(seq "$RUNS"); do
  out="/tmp/measure/$LABEL/$i.txt"
  claude -p "$PROMPT" --tools "Read,Grep,Glob" --max-budget-usd 1 < /dev/null > "$out" ||
    { echo "실행 실패: $out 을 확인하세요"; exit 1; }
  followed "$out" && pass=$((pass + 1))
done
echo "$LABEL: $RUNS번 중 $pass번 지킴"
```

`./measure.sh with`를 돌리고, `CLAUDE.md`에서 그 줄만 지운 뒤 `./measure.sh without`을 돌려 비교합니다. 프롬프트에는 규칙을 언급하지 않아야 합니다. 기존 테스트 파일이 이미 백틱 이름을 쓰고 있다면 모델이 그것을 보고 따라 할 수 있는데, 이때도 "없을 때" 점수가 높게 나오고 결론은 같습니다. 코드만 봐도 아는 규칙이라 적을 필요가 없습니다.

| 부분 | 하는 일 | 비유 |
| --- | --- | --- |
| `PROMPT` | 평소에 할 법한 요청. 규칙은 언급하지 않음 | 손님의 평범한 주문 |
| `followed()` | 지켰는지를 기계가 판정 | 온도계 |
| `--tools "Read,Grep,Glob"` | 읽기 도구만 주어 파일이 바뀌지 않게 함 | 시험용 주방 |
| `--max-budget-usd` | 한 번에 쓸 비용의 상한 | 재료비 상한 |

스킬은 두 가지를 따로 잽니다. 불러야 할 때 부르는지는 `description`의 문제이고, 불렀을 때 결과가 나아지는지는 본문의 문제입니다. 부르면 안 되는 요청도 함께 넣어야 설명이 너무 넓은 스킬을 찾을 수 있습니다. 끄고 비교할 때는 `/skills`에서 `Space`로 그 스킬을 `off`로 바꿉니다.

이 비교를 대신 해 주는 공식 도구도 있습니다.

- **`skill-creator` 플러그인:** 스킬 하나를 고쳐 가며 비교할 때 씁니다. 스킬이 있을 때와 없을 때를 돌려 통과율, 시간, 토큰(모델이 읽고 쓰는 글의 양을 세는 단위)을 비교하고, 설명을 다듬는 일도 돕습니다.
- **`claude plugin eval`:** 플러그인으로 묶은 스킬에 씁니다. 기본으로 세 번씩 돌려 플러그인이 있을 때(`WITH`)와 없을 때(`W/OUT`)의 점수, 그 차이(`Δ`)를 보여 줍니다. 2.1.269 이상이 필요합니다.

### 서브에이전트: 답을 아는 문제 내 보기

검토를 맡는 서브에이전트라면 답을 미리 아는 문제를 두 개 준비합니다. 하나는 버그를 일부러 심은 변경이고, 다른 하나는 문제가 없는 변경입니다. 앞의 것에서 버그를 찾아야 하고, 뒤의 것에서는 "지적할 것이 없다"고 답해야 합니다. 둘째 문제를 빼먹으면 무엇이든 지적하고 보는 검토자를 좋은 검토자로 착각합니다.

🍳 새로 온 맛보기 담당에게는 일부러 짜게 만든 국과 잘 끓인 국을 함께 내 봅니다. 둘 다 돌려보낸다면 기준이 없는 것입니다.

## 질문 4. 아직 필요한가

### 불필요한 부분을 찾는 단서

모든 줄을 실험할 수는 없으니 후보부터 추립니다. 아래에 해당하면 의심해 볼 만합니다.

| 단서 | 왜 불필요할 수 있나 | 처방 |
| --- | --- | --- |
| 폴더 구조, 의존성 목록, 아키텍처 설명 | 코드를 읽으면 알 수 있음 | 지우기 |
| "깔끔하게", "꼼꼼하게" 같은 상식 | 모델이 이미 그렇게 하거나, 확인할 수 없음 | 지우거나 구체적으로 |
| `IMPORTANT`, 대문자, "절대"가 여러 번 | 옛 모델에 필요했던 강조. 지금은 규칙을 지나치게 적용하게 만들기 쉬움 | 평범한 문장으로, 꼭 지켜야 하면 훅으로 |
| 같은 내용이 여러 파일에 있음 | 한쪽만 고치면 서로 어긋남 | 한 곳만 남기기 |
| 특정 폴더에만 해당하는 규칙이 `CLAUDE.md`에 있음 | 관계없는 작업에서도 매번 읽힘 | `paths`를 붙여 규칙 파일로 |
| 가끔 쓰는 긴 절차가 `CLAUDE.md`에 있음 | 위와 같음 | 스킬로 |
| 한 번도 안 불린 스킬 | 이름과 설명이 매번 자리를 차지함 | 설명을 고치거나 끄기 |
| 취향을 막는 훅 | 예외가 생길 때마다 일을 방해함 | 지우고 모델에게 맡기기 |
| 결과가 메인과 같은 서브에이전트 | 같은 일을 넘기는 것만으로 답이 좋아지지 않음 | 지우기 |

### 덜어 내는 순서

1. **하나씩 뺍니다.** 여러 개를 한꺼번에 빼면 결과가 나빠졌을 때 무엇 때문인지 알 수 없습니다.
2. **비교합니다.** 앞의 `measure.sh`처럼 재거나, 재기 어려우면 뺀 채로 며칠 써 봅니다.
3. **차이가 없으면 확정합니다.** 커밋 메시지에 왜 지웠는지 한 줄 남깁니다.
4. **나빠지면 되돌립니다.** 이제 그 줄은 필요하다는 근거가 생겼습니다.

> 💡 사고를 막는 훅과 `deny`는 이 방법으로 지우지 마세요. 다섯 번 동안 아무 일이 없었다고 차단기를 떼면 안 됩니다. 이런 것은 "막으려는 대상이 아직 있는가"만 묻습니다.

## 보완하기: 걸린 곳에 따라 처방하기

점검에서 나온 문제는 대부분 아래 표의 한 줄에 해당합니다.

| 점검 결과 | 보완 방법 |
| --- | --- |
| 읽히지 않음 | 위치, 이름, `paths`, `matcher` 고치기 |
| 읽히지만 모호해서 안 지켜짐 | 확인할 수 있는 문장으로 바꾸고, 이유를 한 마디 덧붙이기 |
| 읽히고 분명한데 가끔 어김 | 예외가 없어야 하면 훅이나 `deny`로 옮기기 |
| 파일이 길어서 묻힘 | 불필요한 줄 지우기, 일부는 규칙 파일이나 스킬로 |
| 스킬이 안 불림 | `description`에 실제로 쓰는 말 넣기 |
| 스킬이 엉뚱할 때 불림 | 설명을 좁히거나 `disable-model-invocation: true` |
| 훅이 못 막음 | 종료 코드 2 확인, 통과해야 할 입력까지 테스트 |
| 모델이 같은 실수를 반복함 | 그때 새 규칙을 한 줄 더하고, 같은 방법으로 재기 |

이유를 덧붙이면 도움이 됩니다. 스킬 평가 안내서는 "항상 X를 해라"보다 "Y 때문에 문제가 생기니 X를 해라"처럼 쓴 지시를 모델이 더 잘 따른다고 설명합니다.

점검은 한 번으로 끝나지 않습니다. 기계 검사는 공짜에 가까우니 설정이 바뀔 때마다 CI(코드 변경을 올리면 검사를 자동으로 돌려 주는 서비스)에서 돌리고, 사람이 보는 점검은 모델이 바뀌었을 때와 새 규칙을 여러 개 더했을 때 합니다. GitHub Actions를 쓴다면 `.github/workflows/` 아래에 다음 파일을 둡니다.

```yaml
name: Check Claude config

on:
  pull_request:
    paths: ["CLAUDE.md", ".claude/**", "scripts/**"]

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: bash scripts/check-config.sh
      - run: bash scripts/test-hooks.sh
```

## 하지 말아야 할 것

| 하지 말 것 | 왜 | 대신 이렇게 |
| --- | --- | --- |
| 설정을 만든 세션에서 바로 시험하기 | 대화에 사정이 남아 있어 빠진 설명이 드러나지 않음 | 새 세션에서 시험하기 |
| 모델에게 "이 규칙 잘 지킬 거야?"라고 묻기 | 대답과 실제 행동은 다를 수 있음 | 일을 시키고 결과를 확인하기 |
| 한 번 성공했다고 끝내기 | 결과가 매번 조금씩 다름 | 여러 번 돌려 횟수로 보기 |
| 막아야 할 입력만 시험하기 | 멀쩡한 일까지 막는 훅을 놓침 | 통과할 입력도 함께 |
| `/doctor`의 제안을 모두 적용하기 | 팀의 사정을 모르고 한 제안이 섞여 있음 | 하나씩 읽고 고르기 |
| 안 지켜지는 규칙을 더 크게 적기 | 원인이 위치, 길이, 모호함일 수 있음 | 네 질문을 순서대로 |

## 알아둘 점

- **다섯 번은 큰 차이만 보여 줍니다.** 5번 중 5번과 1번은 구분되지만 5번과 4번은 우연일 수 있습니다. 애매하면 횟수를 늘리세요.
- **비교 실험에는 비용이 듭니다.** `claude -p`, `skill-creator`, `claude plugin eval`은 모두 실제 모델을 부르므로 요금제 사용량이나 API 비용으로 계산됩니다.
- **신뢰하지 않은 폴더에서는 훅이 빠집니다.** 새로 만든 폴더에서 `claude -p`를 실행했더니, 신뢰하지 않은 폴더라 `.claude` 설정의 훅을 무시한다는 안내가 나왔습니다. 폴더를 복사해 실험한다면 먼저 대화형으로 열어 신뢰하겠다고 답해야 같은 조건이 됩니다.
- **모델이 바뀌면 결과도 바뀝니다.** 오늘 필요한 줄이 다음 모델에서는 필요 없을 수 있습니다. 어떤 모델로 쟀는지 함께 적어 두세요.
- **검증 범위:** `check-config.sh`, `test-hooks.sh`, 두 버전의 `protect-files.sh`는 본문의 결과대로 직접 실행했고, `claude plugin validate`와 `claude doctor`도 일부러 망가뜨린 설정에 돌려 봤습니다. `measure.sh`는 가짜 `claude`로 횟수를 세는 흐름만 확인했습니다. 실제 모델 호출과 세션 안의 명령(`/doctor`, `/skill-doctor` 등), `InstructionsLoaded` 훅, CI 설정은 돌려 보지 못해 공식 문서를 따랐습니다.

## 정리

설정 점검은 **읽히나, 맞나, 효과 있나, 필요한가를 순서대로 묻고 걸린 곳에 맞게 처방하는 일**입니다.

- **읽히나:** `/context all`, `/skills`, `/hooks`로 보고, 조건부 규칙은 `InstructionsLoaded`로 기록한다.
- **맞나:** `claude plugin validate --strict`와 점검 스크립트로 형식을, `/doctor prompt-audit`으로 뜻을 본다.
- **효과 있나:** 훅은 샘플 입력으로, 규칙과 스킬은 있을 때와 없을 때를 비교해서 확인한다.
- **필요한가:** 하나씩 빼 보고 차이가 없으면 지운다. 사고를 막는 장치는 예외다.

> 🎯 **사용하는 이유:** 내가 쓴 설정이 실제로 읽히고 효과를 내는지 확인하고, 필요 없는 부분을 안심하고 덜어 내기 위해서입니다.
>
> 🎯 **극복한 문제:** 문제가 생길 때마다 지시를 더하기만 하고, 잘못된 설정은 조용히 무시되어 무엇이 효과 있는지 알 수 없던 문제를 해결합니다.

오늘 하나만 한다면 `/context all`을 열어 내가 쓴 파일이 모두 있는지 세어 보세요. 더 나아가면 스킬을 플러그인으로 묶어 `claude plugin eval`을 CI에 걸고, 설정이 바뀔 때마다 점수가 떨어지는지 지켜볼 수 있습니다.

### 참고 자료

- [Debug your configuration](https://code.claude.com/docs/en/debug-your-config) (읽혔는지 확인하는 명령, 흔한 원인, `--safe-mode`)
- [How Claude remembers your project](https://code.claude.com/docs/en/memory) (`CLAUDE.md` 작성 기준, `/doctor prompt-audit`)
- [Extend Claude with skills](https://code.claude.com/docs/en/skills) (스킬 평가, `/skill-doctor`, 문제 해결)
- [Test plugins with evals](https://code.claude.com/docs/en/plugin-evals) (`claude plugin eval`)
- [Hooks reference](https://code.claude.com/docs/en/hooks) (종료 코드, `InstructionsLoaded`)
- [Create custom subagents](https://code.claude.com/docs/en/sub-agents)
- [Commands](https://code.claude.com/docs/en/commands)
- [Best practices for Claude Code](https://code.claude.com/docs/en/best-practices) (이제 그만해도 되는 것)
- [Evaluating skill output quality](https://agentskills.io/skill-creation/evaluating-skills) (있을 때와 없을 때 비교)
- [Improving skill-creator: Test, measure, and refine Agent Skills](https://claude.com/resources/articles/improving-skill-creator-test-measure-and-refine-agent-skills)
