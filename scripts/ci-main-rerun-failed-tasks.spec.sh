#!/usr/bin/env bash
set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
tmp_dir=$(mktemp -d)
trap 'rm -rf "$tmp_dir"' EXIT
mkdir -p "$tmp_dir/bin"

cat > "$tmp_dir/bin/gh" <<'MOCK_GH'
#!/usr/bin/env bash
set -euo pipefail

if [[ "$1 $2" == "repo view" ]]; then
  if [[ "$*" == *"nameWithOwner"* ]]; then
    printf '%s\n' 'acme/sqlui-native'
  else
    printf '%s\n' 'main'
  fi
elif [[ "$1 $2" == "run list" ]]; then
  printf '123\thttps://example.invalid/run/123\n'
elif [[ "$1 $2" == "run view" ]]; then
  if [[ "$*" != *'select(.conclusion == "failure" or .conclusion == "cancelled")'* ]]; then
    printf 'Expected the rerun query to include cancelled jobs.\n' >&2
    exit 1
  fi
  printf '900\tLinux build\tfailure\n'
  printf '901\tmacOS ARM build\tcancelled\n'
elif [[ "$1 $2" == "run rerun" ]]; then
  printf '%s\n' "$*" >> "$GH_CALL_LOG"
else
  printf 'Unexpected gh command: %s\n' "$*" >&2
  exit 1
fi
MOCK_GH
chmod +x "$tmp_dir/bin/gh"

output=$(PATH="$tmp_dir/bin:$PATH" GH_CALL_LOG="$tmp_dir/calls" bash "$repo_root/scripts/ci-main-rerun-failed-tasks.sh")
expected_calls=$'run rerun 123 --repo acme/sqlui-native --job 900\nrun rerun 123 --repo acme/sqlui-native --job 901'
actual_calls=$(<"$tmp_dir/calls")

if [[ "$actual_calls" != "$expected_calls" ]]; then
  printf 'Unexpected rerun calls:\n%s\n' "$actual_calls" >&2
  exit 1
fi
if [[ "$output" != *'Rerunning cancelled job "macOS ARM build" (ID 901).'* ]]; then
  printf 'Cancelled job was not reported as rerun:\n%s\n' "$output" >&2
  exit 1
fi

printf 'Passed: failed and cancelled jobs are both rerun.\n'
