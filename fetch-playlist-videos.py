# يجيب كل فيديوهات كل قائمة تشغيل (الترتيب والعناوين زي ما القناة كاتباها) -> data/playlist-videos.json
import re, json, sys, time, urllib.request
UA={'User-Agent':'Mozilla/5.0','Accept-Language':'ar'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read().decode('utf-8','replace')
def items(o,out):
    if isinstance(o,dict):
        if 'playlistVideoRenderer' in o:
            r=o['playlistVideoRenderer']
            t=r.get('title',{}); t=t.get('simpleText') or ''.join(x.get('text','') for x in t.get('runs',[]))
            out.append((r['videoId'],t))
        elif 'lockupViewModel' in o:
            v=o['lockupViewModel']
            if v.get('contentType')=='LOCKUP_CONTENT_TYPE_VIDEO' or 'watchEndpoint' in json.dumps(v)[:3000]:
                try: out.append((v['contentId'],v['metadata']['lockupMetadataViewModel']['title']['content']))
                except Exception: pass
        for x in o.values(): items(x,out)
    elif isinstance(o,list):
        for i in o: items(i,out)
def toks(o,t):
    if isinstance(o,dict):
        c=o.get('continuationCommand')
        if c and c.get('token'): t.append(c['token'])
        for v in o.values(): toks(v,t)
    elif isinstance(o,list):
        for i in o: toks(i,t)
def fetch_pl(pid):
    h=get(f'https://www.youtube.com/playlist?list={pid}&hl=ar')
    d=json.loads(re.search(r'ytInitialData\s*=\s*(\{.*?\});</script>',h,re.S).group(1))
    key=re.search(r'"INNERTUBE_API_KEY":"([^"]+)"',h).group(1)
    ver=re.search(r'"INNERTUBE_CLIENT_VERSION":"([^"]+)"',h).group(1)
    ctx={"client":{"clientName":"WEB","clientVersion":ver,"hl":"ar","gl":"EG"}}
    res=[]; items(d,res)
    # ممكن العناصر تتكرر لو الصفحة فيها اقتراحات؛ نحتفظ بالترتيب الأول
    t=[]; toks(d,t); tk=t[-1] if t else None; n=0
    while tk and n<30:
        body=json.dumps({"context":ctx,"continuation":tk}).encode()
        r=json.loads(urllib.request.urlopen(urllib.request.Request(f"https://www.youtube.com/youtubei/v1/browse?key={key}&prettyPrint=false",data=body,headers={**UA,'Content-Type':'application/json'}),timeout=40).read().decode())
        more=[]; items(r,more); res+=more
        t=[]; toks(r,t); tk=t[-1] if t else None; n+=1
        if not more: break
    seen=set(); out=[]
    for v,t in res:
        if v in seen: continue
        seen.add(v); out.append({'id':v,'title':t})
    return out
if __name__=='__main__':
    pls=json.load(open('data/playlists.json'))
    ids=[]
    for c in pls['courses']:
        for p in c['playlists']:
            if p['id'] not in ids: ids.append(p['id'])
    try: cache=json.load(open('data/playlist-videos.json'))
    except Exception: cache={}
    for pid in ids:
        if pid in cache and cache[pid] and '--force' not in sys.argv: continue
        for a in range(3):
            try: cache[pid]=fetch_pl(pid); break
            except Exception as e: print('retry',pid,repr(e)[:80]); time.sleep(3)
        print(pid,len(cache.get(pid,[])),flush=True)
        json.dump(cache,open('data/playlist-videos.json','w'),ensure_ascii=False,indent=0)
        time.sleep(0.6)
