#!/usr/bin/env bash
# Lint, types, tests, dependency audit and secret scan. 0 = everything passed.
set -euo pipefail
cd "$(dirname "$0")/.."

fail=0
run() { echo "▶ $*"; "$@" || { echo "✗ failed: $*" >&2; fail=1; }; }

run npm run -s lint
run npm run -s typecheck
run npm run -s test
run npm audit --audit-level=high --omit=dev

if command -v gitleaks >/dev/null 2>&1; then
  run gitleaks detect --no-banner --redact -s .
else
  echo "⚠ gitleaks not found: secret scan skipped (brew install gitleaks)" >&2
fi

exit $fail
