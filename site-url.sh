#!/usr/bin/env bash
# يطبع لينك صفحة على الموقع من غير ما حد يكتب الدومين بإيده.
# المصدر: html_url من GitHub API (الاسم الرسمي للريبو) + المسار اللي بتديه.
# لو الـAPI مش راضي، بيرجع لـorigin بتاع الريبو.
# الاستخدام: ./site-url.sh exams/aldynamyka-alhraryh-1.html
set -euo pipefail
path="${1:-}"
remote="$(git remote get-url origin)"
repo="${remote##*/}"; repo="${repo%.git}"
rest="${remote%/*}"; owner="${rest##*[:/]}"
base=""
if command -v curl >/dev/null 2>&1; then
  html="$(curl -fsS -m 15 "https://api.github.com/repos/$owner/$repo" 2>/dev/null | sed -n 's/.*"html_url": "\([^"]*\)".*/\1/p' | head -1 || true)"
  [ -n "$html" ] && base="${html%/}/"
fi
if [ -z "$base" ]; then
  base="https://$(printf '%s' "$owner" | tr '[:upper:]' '[:lower:]').github.io/$repo/"
fi
printf '%s%s\n' "$base" "${path#/}"
