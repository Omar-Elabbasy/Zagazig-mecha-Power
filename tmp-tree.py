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


# find the root of a path by name match
target = sys.argv[1] if len(sys.argv) > 1 else '4th Mechanical Power 2026'
depth = int(sys.argv[2]) if len(sys.argv) > 2 else 4


def show(fid, d=0):
    f = t[fid]
    nf = len(f.get('files') or [])
    nd = len(f.get('folders') or [])
    print('  ' * d + f'[{f["name"]}]  files={nf} subfolders={nd}  id={fid}')
    if d >= depth:
        return
    for sub in (f.get('folders') or []):
        show(sub['id'], d + 1)


roots = [fid for fid, f in t.items() if f['name'] == target and not f.get('parent')]
if not roots:
    roots = [fid for fid, f in t.items() if f['name'] == target]
for r in roots[:3]:
    print('ROOT', path_of(r))
    show(r)
