#!/usr/bin/env bash
# 글 작성이 끝나면 post-editor 퇴고를 시작하게 한다.
#   Stop        : Claude가 일을 마치려 할 때, 퇴고하지 않은 글이 있으면 멈추지 않고 퇴고를 맡기게 한다.
#   PostToolUse : post-editor를 부르면 그 글을 "퇴고함"으로 기록해 다시 요청하지 않는다.
# 기록은 .git 안에 두며, 글이 main에 병합되면 기준 커밋이 바뀌어 다음 수정 때 다시 퇴고 대상이 된다.
set -uo pipefail

MIN_ADDED_LINES=10 # 기존 글은 이만큼 이상 바뀌었을 때만 퇴고한다 (새 글은 항상)

input=$(cat)
cd "$(dirname "${BASH_SOURCE[0]}")/../.." || exit 0
base=$(git merge-base origin/main HEAD 2>/dev/null) || exit 0
log=$(git rev-parse --git-path post-editor-done)

# 기준 커밋 이후 새로 쓰거나 크게 고친 글 (커밋 여부와 무관, draft와 _로 시작하는 파일은 제외)
changed_posts() {
  {
    git -c core.quotePath=false diff --no-renames --numstat --diff-filter=AM "$base" -- 'src/content/posts/*.md' |
      while IFS=$'\t' read -r added _ path; do
        if ! git cat-file -e "$base:$path" 2>/dev/null || ((added >= MIN_ADDED_LINES)); then
          echo "$path"
        fi
      done
    git -c core.quotePath=false ls-files --others --exclude-standard -- 'src/content/posts/*.md'
  } | sort -u | grep -vE '/_' | while read -r path; do
    grep -qE '^draft:[[:space:]]*true' "$path" || echo "$path"
  done
}

case $(jq -r '.hook_event_name // ""' <<<"$input") in
  PostToolUse)
    request=$(jq -r '.tool_input | "\(.subagent_type // "") \(.prompt // "")"' <<<"$input")
    [[ $request == *post-editor* ]] || exit 0
    changed_posts | while read -r path; do
      [[ $request == *"$(basename "$path")"* ]] && echo "$base $path" >>"$log"
    done
    ;;
  Stop)
    # 이 훅 때문에 이어서 일한 뒤라면 다시 막지 않는다
    [[ $(jq -r '.stop_hook_active // false' <<<"$input") == true ]] && exit 0
    todo=$(changed_posts | while read -r path; do
      grep -qxF "$base $path" "$log" 2>/dev/null || echo "$path"
    done)
    [[ -n $todo ]] || exit 0
    jq -n --arg todo "$todo" '{decision: "block", reason:
      ("아직 퇴고하지 않은 글이 있습니다. 글 작성이 끝났다면 CLAUDE.md의 \"퇴고\" 절차대로 글마다 post-editor 서브에이전트를 부르세요. 프롬프트에는 글 파일 경로를 넣습니다. 아직 쓰는 중이거나 사용자의 답을 기다리는 중이면 퇴고하지 말고 그대로 마치면 됩니다.\n" + $todo)}'
    ;;
esac
exit 0
