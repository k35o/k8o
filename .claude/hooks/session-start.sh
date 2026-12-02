#!/bin/sh
cd "$CLAUDE_PROJECT_DIR" || exit 0

branch=$(git symbolic-ref --short HEAD 2>/dev/null)
{ [ -z "$branch" ] || [ "$branch" = main ]; } && exit 0

count=$(git rev-list --count origin/main..HEAD 2>/dev/null)
[ "${count:-0}" -eq 0 ] && exit 0

# コミットの件名・ファイルのパス・枝の名前は枝の作者が決める文字列なので、Claude に指示として読ませないよう出さない
printf '=== %s commits not in origin/main ===\n' "$count"
git log origin/main..HEAD --format=%h | head -20
echo
echo '=== Changes vs origin/main ==='
git diff origin/main...HEAD --shortstat
