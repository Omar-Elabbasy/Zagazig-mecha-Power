#!/bin/bash
# مزامنة يومية: يقرا درايف من تاني، يبني الموقع، وينشر لو فيه تغيير.
# مفيش توكن لدرايف (الفولدرات عامة). التوكن بتاع جيت هاب بس للنشر (/tmp/gh-token).
set -e
cd "$(dirname "$0")"
STAMP=$(TZ=Africa/Cairo date +%F)
for i in 1 2 3 4; do
  out=$(timeout 100 node sync-tree.mjs --refresh --stamp "$STAMP" --max-folders 5000 --budget 80000 --concurrency 6 2>&1 | tail -6)
  echo "$out" | grep -E "فاضل|تحديث"
  echo "$out" | grep -q "فاضل 0 " && break
  echo "$out" | grep -qE "فاضل [0-9]+ " && { n=$(echo "$out" | grep -oE "فاضل [0-9]+" | head -1 | grep -oE "[0-9]+"); [ "$n" -le 3 ] && break; }
done
python3 - <<'PY'
import json
p='data/drive-tree.json'; t=json.load(open(p))
for f in t['folders'].values(): f.pop('rs',None)
json.dump(t,open(p,'w'),ensure_ascii=False,indent=1)
PY
printf '{"date": "%s"}\n' "$STAMP" > data/last-sync.json
node build.mjs | tail -1
if [ -n "$(git status --porcelain)" ]; then
  git add -A
  git commit -qm "مزامنة درايف اليومية $STAMP"
  T=$(tr -d '\n' </tmp/gh-token)
  git -c http.extraHeader="Authorization: Basic $(printf 'x-access-token:%s' "$T" | base64 -w0)" push -q https://github.com/Omar-Elabbasy/Zagazig-mecha-Power/ HEAD:main
  echo "اتنشر"
else
  echo "مفيش تغيير"
fi
