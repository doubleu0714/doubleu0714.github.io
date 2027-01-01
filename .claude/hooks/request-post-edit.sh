#!/usr/bin/env bash
# PR을 만든 직후, 그 PR에 블로그 글이 들어 있으면 post-editor 퇴고를 시작하라고 Claude에게 알린다.
set -uo pipefail

input=$(cat)
command=$(jq -r '.tool_input.command // ""' <<<"$input" | tr '\n' ' ')
tool=$(jq -r '.tool_name // ""' <<<"$input")

if [[ $tool == Bash ]]; then
  grep -qE 'gh pr create|gh api .*/pulls["'\'']?[[:space:]].*title=' <<<"$command" || exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
posts=$(git -c core.quotePath=false diff --name-only --diff-filter=d origin/main...HEAD -- 'src/content/posts/*.md')
[[ -n $posts ]] || exit 0

jq -n --arg posts "$posts" '{hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext:
  ("방금 만든 PR에 블로그 글이 들어 있습니다. PR이 실제로 생성됐다면 CLAUDE.md의 \"퇴고\" 절차대로 post-editor 서브에이전트에 퇴고를 맡기세요. 대상:\n" + $posts)}}'
