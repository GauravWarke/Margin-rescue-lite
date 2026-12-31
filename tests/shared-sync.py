"""Two independent tabs with simulated Supabase transport. No network accounts."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import threading,os,json
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='public'))
threading.Thread(target=s.serve_forever,daemon=True).start()
sockets={}
roles={'alice':'Owner','bob':'Staff'}
board=dict(revision=1,members=[dict(person=k,name=k,role=v) for k,v in roles.items()],reviews=[],events=[])
def reply(route):
 req=route.request
 data=req.post_data_json or {}
 op=data.get('op')
 user=req.headers.get('authorization','').split(' ')[-1]
 if 'token?' in req.url:
  out=dict(access_token=data['email'].split('@')[0],expires_in=3600)
 elif op=='list':out=dict(me=user,rooms=[dict(id='example',title='Sample venue',role=roles[user])])
 elif user not in roles:
  return route.fulfill(status=403,json=dict(message='Venue unavailable'))
 elif op=='read':out=board
 else:
  assert op in ('add','comment')
  value=data['args']['text']
  if op=='add':board['reviews'].append(dict(id='t1',title=value,author=user,version=1,stage='Open'))
  board['revision']+=1
  board['events'].insert(0,dict(seq=board['revision'],action=op,actor=user,review='t1',note=value,at='2026-12-31'))
  out={}
 route.fulfill(json=out)
def connect(ws):
 def receive(message):
  payload=json.loads(message)
  if payload['event']=='phx_join':
   sockets[payload['payload']['access_token']]=ws
   ws.send(json.dumps(dict(event='system',payload=dict(extension='postgres_changes',status='ok'))))
 ws.on_message(receive)
def signal(user):
 sockets[user].send(json.dumps(dict(event='postgres_changes',payload={})))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM'])
 errors=[]
 def sign(user,width):
  p=browser.new_page(viewport=dict(width=width,height=844))
  p.set_default_timeout(3000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://*.supabase.co/**',reply)
  p.route_web_socket('wss://*.supabase.co/**',connect)
  p.goto(f'http://127.0.0.1:{s.server_port}/shared.html')
  p.fill('#email',user+'@example.invalid');p.fill('#password','fixture');p.press('#password','Enter')
  p.get_by_text('Live updates',exact=True).wait_for()
  return p
 a=sign('alice',1440);b=sign('bob',390)
 a.fill('#add input','Sample coffee');a.press('#add input','Enter');a.wait_for_selector('article')
 signal('bob')
 b.get_by_text('New review',exact=False).wait_for()
 assert not b.locator('#invite').is_visible()
 b.click('#notice button')
 a.fill('article input','Unsaved draft')
 b.fill('article input','Check grams');b.press('article input','Enter')
 b.get_by_text('bob · Staff · bob — Check grams').wait_for()
 signal('alice')
 a.get_by_text('New comment',exact=False).wait_for()
 assert a.input_value('article input')=='Unsaved draft'
 del roles['bob']
 # Revoked users no longer get signals. Fallback polling must clear the screen.
 b.get_by_text('Access ended',exact=False).wait_for(timeout=15000)
 assert b.locator('article').count()==0 and not errors,errors
 print('Simulated two-session notifications, draft preservation and removal passed')
s.shutdown()
