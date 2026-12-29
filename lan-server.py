#!/usr/bin/env python3
"""Hancock Racing LAN server. Python 3.9+, standard library only."""
import argparse, json, time, secrets, threading, pathlib, mimetypes, urllib.request, urllib.parse, socket, math
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
ROOT=pathlib.Path(__file__).resolve().parent
CACHE=ROOT/'.hancock-lan-cache'
UPSTREAM='https://raw.githubusercontent.com/SMHANCOCK/Hancock-racing/main/'
ROOMS={}; LOCK=threading.RLock(); FILE_LOCK=threading.Lock()
CARS={'original','mx5','alfa','mini','clio','zx','sport','mr2','estate'}
def now(): return int(time.time()*1000)
def clean_profile(d):
    name=str(d.get('name','')).strip()[:24]
    if not name: raise ValueError('Enter a racer name first.')
    car=d.get('car','mx5'); color=d.get('color','#dd2222')
    if car not in CARS: car='mx5'
    if not isinstance(color,str) or len(color)!=7 or color[0]!='#' or any(c not in '0123456789abcdefABCDEF' for c in color[1:]): color='#dd2222'
    return name,car,color
def prune():
    t=now()
    for code,r in list(ROOMS.items()):
        for token,p in list(r['players'].items()):
            if t-p['seen']>20000: del r['players'][token]
        if r['host'] not in r['players'] or not r['players']: del ROOMS[code]
def snapshot(r,token):
    players=[]
    for k,p in r['players'].items():
        players.append({a:p[a] for a in ('id','name','car','color','ready','slot','state','finish')} | {'host':k==r['host']})
    return {'code':r['code'],'phase':r['phase'],'startAt':r['startAt'],'round':r['round'],'players':players,'you':r['players'][token]['id'],'host':token==r['host'],'serverTime':now(),'track':'sunset'}
def register(r,d):
    name,car,color=clean_profile(d)
    if len(r['players'])>=4: raise ValueError('Match is full (4 players).')
    if r['phase']!='lobby': raise ValueError('Race is already underway.')
    token=secrets.token_urlsafe(24); slots={p['slot'] for p in r['players'].values()}
    r['players'][token]={'id':secrets.token_hex(6),'name':name,'car':car,'color':color,'ready':False,'slot':next(i for i in range(4) if i not in slots),'seen':now(),'state':None,'finish':None}
    return token
def api(action,d):
    with LOCK:
        prune()
        if action=='rooms': return {'rooms':[{'code':r['code'],'host':r['players'][r['host']]['name'],'count':len(r['players'])} for r in ROOMS.values() if r['phase']=='lobby' and len(r['players'])<4]}
        if action=='host':
            if len(ROOMS)>=32: raise ValueError('Too many matches.')
            code=secrets.token_hex(3).upper()
            while code in ROOMS: code=secrets.token_hex(3).upper()
            r={'code':code,'host':None,'players':{},'phase':'lobby','startAt':0,'round':0}
            token=register(r,d);r['host']=token;ROOMS[code]=r
            return {'token':token,**snapshot(r,token)}
        code=str(d.get('code','')).upper();r=ROOMS.get(code)
        if not r: raise ValueError('Match not found or host disconnected.')
        if action=='join':
            token=register(r,d);return {'token':token,**snapshot(r,token)}
        token=d.get('token');p=r['players'].get(token)
        if not p: raise ValueError('Session expired. Please rejoin.')
        p['seen']=now()
        if action=='leave':
            del r['players'][token]
            if token==r['host']: del ROOMS[code]
            return {'ok':True}
        if action=='ready':
            if r['phase']!='lobby': raise ValueError('Race already started.')
            p['ready']=bool(d.get('ready'))
        elif action=='start':
            if token!=r['host'] or r['phase']!='lobby': raise ValueError('Only the host can start a lobby.')
            if len(r['players'])<2 or not all(v['ready'] for v in r['players'].values()): raise ValueError('At least two ready racers are required.')
            r['phase']='race';r['startAt']=now()+4500;r['round']+=1
            for v in r['players'].values(): v['state']=None;v['finish']=None
        elif action=='reset':
            if token!=r['host']: raise ValueError('Only the host can return everyone to the lobby.')
            r['phase']='lobby';r['startAt']=0
            for v in r['players'].values(): v['ready']=False;v['state']=None;v['finish']=None
        elif action=='poll':
            if r['phase']=='race' and d.get('round')==r['round'] and now()>=r['startAt'] and p['finish'] is None:
                s=d.get('state')
                if isinstance(s,dict):
                    vals={}
                    for k,lo,hi in [('x',-1000,1000),('y',-100,100),('z',-1000,1000),('yaw',-100000,100000),('roll',-2,2),('progress',0,3.999)]:
                        v=s.get(k)
                        if not isinstance(v,(int,float)) or not math.isfinite(v) or not lo<=v<=hi: raise ValueError('Invalid race state.')
                        vals[k]=v
                    vals['boost']=s.get('boost') is True;vals['drifting']=s.get('drifting') is True;vals['braking']=s.get('braking') is True;p['state']=vals
                    if s.get('finished') and vals['progress']>=3: p['finish']=now()-r['startAt']
        else: raise ValueError('Unknown action.')
        return snapshot(r,token)
class Handler(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,fmt,*args): 
        if not self.path.startswith('/lan-api/'): super().log_message(fmt,*args)
    def reply(self,status,data,typ='application/json',cache='no-store'):
        self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control',cache);self.send_header('X-Content-Type-Options','nosniff');self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass
    def j(self,status,d): self.reply(status,json.dumps(d,separators=(',',':')).encode())
    def do_POST(self):
        if not self.path.startswith('/lan-api/'):return self.j(404,{'error':'Not found'})
        origin=self.headers.get('Origin')
        if origin and urllib.parse.urlparse(origin).netloc!=self.headers.get('Host'):return self.j(403,{'error':'Same-origin LAN requests only'})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=4096: raise ValueError('Invalid request size.')
            d=json.loads(self.rfile.read(size));self.j(200,api(self.path.rsplit('/',1)[-1],d))
        except (ValueError,TypeError,KeyError,AttributeError) as e:self.j(400,{'error':str(e)})
    def do_GET(self):
        path=urllib.parse.unquote(urllib.parse.urlparse(self.path).path).lstrip('/')
        if path=='lan-api/status':return self.j(200,{'lan':True,'version':1})
        if not path:path='lan-test-play.html'
        if path=='three.module.js':
            remote='https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js'
        elif path in {'lan-test.html','lan-test-play.html','vehicle-roster.js','lan-client.js','lan-server.py','LAN-README.md'} or path in {f'sunset-raceway-part-{i}.json' for i in (1,2,3)} or path in {'hancock-track-art/sunset-circuit.jpg','hancock-track-art/metro-grand-prix.jpg','hancock-track-art/cliffhanger.jpg'}:
            remote=UPSTREAM+path
        else:return self.j(404,{'error':'Not found'})
        local=ROOT/path
        if not local.is_file():local=CACHE/path
        try:
            if not local.is_file():
                with FILE_LOCK:
                    if not local.is_file():
                        local.parent.mkdir(parents=True,exist_ok=True)
                        with urllib.request.urlopen(remote,timeout=90) as res: data=res.read(80_000_001)
                        if len(data)>80_000_000:raise ValueError('Asset too large.')
                        local.write_bytes(data)
            typ='text/javascript' if path.endswith('.js') else mimetypes.guess_type(path)[0] or 'application/octet-stream'
            self.reply(200,local.read_bytes(),typ,'public,max-age=3600' if path.endswith(('.json','.jpg')) else 'no-cache')
        except (OSError,ValueError) as e:self.j(502,{'error':'Cannot load game asset: '+str(e)})
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765);parser.add_argument('--bind',default='0.0.0.0');args=parser.parse_args()
    ips=set()
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:s.connect(('8.8.8.8',80));ips.add(s.getsockname()[0])
    except OSError:pass
    try:ips.update(socket.gethostbyname_ex(socket.gethostname())[2])
    except OSError:pass
    print('HANCOCK RACING LAN — leave this window open.',flush=True)
    print(f'Host on this computer: http://localhost:{args.port}/',flush=True)
    for ip in sorted(ips):
        if not ip.startswith('127.'):print(f'Other devices on Wi-Fi: http://{ip}:{args.port}/',flush=True)
    print('Use private/home Wi-Fi only. Do not forward this port to the internet.',flush=True)
    ThreadingHTTPServer((args.bind,args.port),Handler).serve_forever()
if __name__=='__main__':main()
