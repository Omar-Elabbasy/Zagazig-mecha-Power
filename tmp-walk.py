import json, sys

t = json.load(open('data/drive-tree.json', encoding='utf-8'))['folders']


def walk(fid, d=0):
    f = t[fid]
    print('  ' * d + f'[{f["name"]}]')
    for fl in (f.get('files') or []):
        print('  ' * d + f'   - {fl.get("name")}   id={fl.get("id")}')
    for s in (f.get('folders') or []):
        walk(s['id'], d + 1)


for fid in sys.argv[1:]:
    walk(fid)
