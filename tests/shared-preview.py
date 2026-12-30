# Run after MR_TEAM_PREVIEW=1 npm run build. Auth and RPC calls are intercepted.
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import threading,os,json
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='public'))
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'])
 for w in [390,1440]:
  p=b.new_page(viewport=dict(width=w,height=844))
  p.set_default_timeout(4000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  board=dict(revision=1,members=[dict(person='test1',name='Tester',role='Owner'),dict(person='test2',name='Other',role='Staff')],reviews=[],events=[])
  def reply(route):
   d=route.request.post_data_json or {}
   op=d.get('op')
   out={}
   if 'token?' in route.request.url:out=dict(access_token='example',expires_in=3600)
   if op=='list':out=dict(me='test1',rooms=[dict(id='r',title='Example',role='Owner')])
   if op=='read':out=board
   if op=='add':
    board['reviews'].append(dict(id='one',author='test1',title=d['args']['text'],version=1,stage='Open'))
    board['revision']+=1
   if op=='comment':
    board['events'].append(dict(actor='test1',review='one',action='comment',note=d['args']['text'],at='2026-12-01'))
    board['revision']+=1
   route.fulfill(json=out)
  p.route('https://*.supabase.co/**',reply)
  p.route_web_socket('wss://*.supabase.co/**',lambda ws:ws.on_message(lambda msg:ws.send(json.dumps(dict(event='system',payload=dict(extension='postgres_changes',status='ok'))))))
  p.goto(f'http://127.0.0.1:{s.server_port}/#teams')
  p.get_by_text('Shared venues',exact=False).first.click()
  p.fill('#email','person@example.invalid');p.fill('#password','synthetic');p.press('#password','Enter')
  p.wait_for_selector('#add input')
  p.fill('#add input','Example quote');p.press('#add input','Enter')
  p.fill('article input','Check weight');p.press('article input','Enter')
  p.get_by_text('Tester · Owner · test1 — Check weight').wait_for()
  assert not p.get_by_text('Approve',exact=True).count()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.click('#exit');p.wait_for_selector('#email')
  assert not errors,errors
  print(w,'passed')
  p.close()
s.shutdown()
