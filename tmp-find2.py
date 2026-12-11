import json, re, sys

t = json.load(open('data/drive-tree.json', encoding='utf-8'))['folders']


def path_of(fid):
    parts, cur, seen = [], fid, 0
    while cur and cur in t and seen < 20:
        f = t[cur]
        parts.append(f['name'])
        cur = f.get('parent')
        seen += 1
    return ' / '.join(reversed(parts))


pat = re.compile(sys.argv[1])
for fid, f in t.items():
    if pat.search(f['name']):
        subs = f.get('folders') or []
        files = f.get('files') or []
        print(f'--- {path_of(fid)}   files={len(files)} subfolders={len(subs)}  id={fid}')
        for s in subs:
            g = t.get(s['id'], {})
            print(f'      > {s["name"]}   files={len(g.get("files") or [])} sub={len(g.get("folders") or [])}')
        for fl in files:
            print(f'      - {fl.get("name")}')
