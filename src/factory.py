"""Bounded calls for the local, single-operator Token Factory demonstration."""
from datetime import datetime, timezone
import json
import subprocess
import os
import threading
import time
import urllib.request

MODEL='Qwen/Qwen3-30B-A3B-Instruct-2507'
CATALOG='https://tokenfactory.nebius.com/api/public/models_info'
ENDPOINT='https://api.tokenfactory.nebius.com/v1/chat/completions'
INPUT_MAX=0.10
OUTPUT_MAX=0.30
MAX_CALLS=4
MAX_OUTPUT=1536
MAX_BYTES=6000
lock=threading.Lock()
calls=0
last=None

class Limited(Exception): pass
class Unavailable(Exception): pass
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        raise Unavailable()

def load_json(request):
    with urllib.request.build_opener(NoRedirect).open(request,timeout=35) as response:
        body=response.read(500001)
    if len(body)>500000: raise Unavailable()
    return json.loads(body)

def prices():
    try:
        catalog=load_json(CATALOG)
    except urllib.error.URLError:
        # Public metadata only. No secrets or invoice data go to curl.
        catalog=json.loads(subprocess.check_output(
            ['curl','-q','-fsS','--max-time','20','--max-filesize','500000',CATALOG],
            timeout=22,env={k:v for k,v in os.environ.items() if not k.startswith('NEBIUS_')}))
    for entry in catalog:
        if entry.get('status')!='active': continue
        for flavor in entry.get('flavors',[]):
            if flavor.get('model_id')!=MODEL: continue
            rates=[flavor.get(k+'_price_per_million_tokens') for k in ('input','output')]
            if all(type(p) in (int,float) and 0<=p<=cap for p,cap in zip(rates,[INPUT_MAX,OUTPUT_MAX])):
                return rates
    raise Unavailable()

def reserve():
    global calls,last
    with lock:
        now=time.monotonic()
        if calls>=MAX_CALLS or (last is not None and now-last<5): raise Limited()
        last=now
        calls+=1

def complete(source,prompt):
    if not source.strip() or len(source.encode())>MAX_BYTES: raise ValueError()
    key=os.getenv('NEBIUS_API_KEY','').strip()
    if not key: raise Unavailable()
    reserve()
    rates=prices()
    payload=dict(model=MODEL,temperature=0,max_tokens=MAX_OUTPUT,
                 response_format={'type':'json_object'},
                 messages=[dict(role='system',content=prompt),dict(role='user',content=source)])
    req=urllib.request.Request(ENDPOINT,json.dumps(payload).encode(),
                               {'Authorization':'Bearer '+key,'Content-Type':'application/json'})
    start=time.monotonic()
    response=load_json(req)
    elapsed=round((time.monotonic()-start)*1000)
    choice=response['choices'][0]
    if choice.get('finish_reason')!='stop' or response.get('model')!=MODEL: raise Unavailable()
    usage=response.get('usage') or {}
    def count(k):
        n=usage.get(k)
        return n if type(n) is int and n>=0 else None
    a,b,total=map(count,('prompt_tokens','completion_tokens','total_tokens'))
    if None not in (a,b,total) and a+b!=total: raise Unavailable()
    receipt=dict(model=response['model'],elapsed_ms=elapsed,tokens=total,
                 prompt_tokens=a,completion_tokens=b,usd_per_million=rates,
                 received_utc=datetime.now(timezone.utc).isoformat())
    return json.loads(choice['message']['content'])['lines'],receipt

if __name__=='__main__':
    print(MODEL, 'USD per million input/output tokens',prices())
