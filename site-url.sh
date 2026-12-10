#!/usr/bin/env bash
# يطبع لينك صفحة على الموقع من غير ما حد يكتب الدومين بإيده.
# المصدر: full_name الرسمي من GitHub API (مالك/ريبو) + المسار اللي بتديه.
# لو الـAPI مش راضي، بيرجع لـorigin بتاع الريبو.
# الاستخدام: ./site-url.sh exams/aldynamyka-alhraryh-1.html
set -euo pipefail
path="${1:-}"
remote="$(git remote get-url origin)"
repo="${remote##*/}"; repo="${repo%.git}"
rest="${remote%/*}"; owner="${rest##*[:/]}"
full=""
if command -v curl >/dev/null 2>&1; then
  full="$(curl -fsS -m 15 "https://api.github.com/repos/$owner/$repo" 2>/dev/null \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("full_name",""))' 2>/dev/null || true)"
fi
[ -n "$full" ] || full="$owner/$repo"
o="${full%%/*}"; r="${full##*/}"
o="$(printf '%s' "$o" | tr '[:upper:]' '[:lower:]')"
printf 'https://%s.github.io/%s/%s\n' "$o" "$r" "${path#/}"
