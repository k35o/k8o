#!/bin/sh
[ "$(jq -r .stop_hook_active)" = true ] && exit 0

cd "$CLAUDE_PROJECT_DIR" || exit 0
[ -z "$(git status --porcelain)" ] && exit 0

# 検査の出力はファイルのパスやコードを含み、Claude に指示として読ませないよう捨てて、落ちた検査の名前だけを返す
failed=''
for task in ls-lint check type-check; do
  pnpm run "$task" > /dev/null 2>&1 || failed="$failed $task"
done
[ -z "$failed" ] && exit 0

echo "失敗した検査:$failed。それぞれ pnpm run <検査名> を流して中身を確かめ、直してください。" >&2
exit 2
