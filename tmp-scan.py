import json, re
from collections import Counter

KW = re.compile(r'(فاينل|فينال|فينل|final|ميد|mid|كويز|quiz|امتحان|امتحانات|تجميع|تجمعي|تجميعة|تجميعات|اسئلة|أسئلة|exam|practical|oral|شفوي|نموذج امتحان)', re.I)

for y in ['first', 'second', 'third', 'fourth']:
    d = json.load(open(f'data/drive-{y}.json', encoding='utf-8'))
    files = d.get('files') or []
    hits = [f for f in files if KW.search(f['n'])]
    print(f'== {y}: files={len(files)} hits={len(hits)}')
    c = Counter(f['p'] for f in hits)
    for p, n in c.most_common(20):
        print(f'   {n:3d}  {p[:120]}')
