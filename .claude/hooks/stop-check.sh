#!/bin/sh
[ "$(jq -r .stop_hook_active)" = true ] && exit 0

cd "$CLAUDE_PROJECT_DIR" || exit 0
[ -z "$(git status --porcelain)" ] && exit 0

if ! out=$(pnpm run ls-lint 2>&1 && pnpm run check 2>&1 && pnpm run type-check 2>&1); then
  printf '%s\n' "$out" >&2
  exit 2
fi
