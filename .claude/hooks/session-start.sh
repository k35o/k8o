#!/bin/sh
cd "$CLAUDE_PROJECT_DIR" || exit 0

branch=$(git symbolic-ref --short HEAD 2>/dev/null)
{ [ -z "$branch" ] || [ "$branch" = main ]; } && exit 0

commits=$(git log origin/main..HEAD --oneline 2>/dev/null | head -20)
[ -z "$commits" ] && exit 0

printf '=== Commits on %s (not in origin/main) ===\n%s\n\n' "$branch" "$commits"
echo '=== Files changed vs origin/main ==='
git diff origin/main...HEAD --stat | tail -20
