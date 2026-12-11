import json, re, sys

t = json.load(open('data/drive-tree.json', encoding='utf-8'))['folders']


def path_of(fid):
    parts = []
    cur = fid
    seen = 0
    while cur and cur in t and seen < 20:
        f = t[cur]
        parts.append(f['name'])
        cur = f.get('parent')
        seen += 1
    return ' / '.join(reversed(parts))


pat = re.compile(sys.argv[1] if len(sys.argv) > 1 else 'تجميع|تجميعه|تجميعة')
for fid, f in t.items():
    if pat.search(f['name']):
        nfiles = len(f.get('files') or [])
        nfolders = len(f.get('folders') or [])
        print(f'{fid}  files={nfiles:2d} folders={nfolders:2d}  {path_of(fid)}')
        for fl in (f.get('files') or []):
            print(f'      - {fl.get("name")}  [{fl.get("id")}]')
        for sub in (f.get('folders') or []):
            print(f'      > {sub.get("name")}  [{sub.get("id")}]')
