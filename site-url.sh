#!/usr/bin/env bash
# يطبع لينك صفحة على الموقع من غير ما حد يكتب الدومين بإيده.
# المصدر: origin بتاع الريبو (GitHub Pages) + المسار اللي بتديه.
# الاستخدام: ./site-url.sh exams/aldynamyka-alhraryh-1.html
set -euo pipefail
path="${1:-}"
remote="$(git remote get-url origin)"
repo="${remote##*/}"; repo="${repo%.git}"
rest="${remote%/*}"; owner="${rest##*[:/]}"
owner="$(printf '%s' "$owner" | tr '[:upper:]' '[:lower:]')"
printf 'https://%s.github.io/%s/%s\n' "$owner" "$repo" "${path#/}"
