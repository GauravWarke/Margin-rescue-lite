from playwright.sync_api import sync_playwright
import threading,os
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='public'))
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'])
 import json
 url=f'http://127.0.0.1:{s.server_port}/#teams'
 errors=[]
 def open_team(w):
  p=b.new_page(viewport={'width':w,'height':844},reduced_motion='reduce')
  p.set_default_timeout(5500)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url)
  p.locator('.crewDock > summary').press('Enter')
  return p
 def export(p):
  with p.expect_download() as d:p.get_by_text('Save team file',exact=True).click()
  return d.value.path()
 def load(p,path):
  p.set_input_files('.crewDock input[type=file]',path)
  p.get_by_text('Apply reviewed changes').wait_for()
 def apply(p):p.get_by_text('Apply reviewed changes').click()
 a=open_team(390)
 for name in ['Taylor','Sam']:
  a.get_by_label('Member name').fill(name)
  a.get_by_text('Add member',exact=True).click()
 for subject in ['Count stock','Order beans']:
  a.fill('.newTask input',subject);a.click('.newTask button')
 a.locator('[data-taskrow="1"] .crew summary').click()
 a.get_by_label('Wait for').last.select_option(label='Count stock')
 a.get_by_text('Request approval',exact=True).last.click()
 a.get_by_text('Approve',exact=True).last.click()
 assert 'different member' in a.inner_text('.lanes')
 a.get_by_label('Working as').select_option('Sam')
 a.get_by_text('Approve',exact=True).last.click()
 assert 'prerequisite first' in a.inner_text('.lanes')
 a.locator('[data-taskrow="0"] select').first.select_option(label='Reviewed')
 a.locator('[data-taskrow="1"] .crew summary').click()
 a.get_by_text('Approve',exact=True).click()
 assert 'Approved' in a.inner_text('.lanes')
 a.click('.reviewLog > summary')
 a.get_by_label('Next shift').fill('Confirm delivery')
 a.get_by_label('Reviewed by').fill('Taylor')
 a.click('text=Record handover')
 a.click('text=Acknowledge handover')
 assert 'Acknowledged by Sam' in a.inner_text('.reviewLog')
 assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
 first=export(a)
 c=open_team(1440)
 load(c,first);apply(c)
 assert c.locator('[data-taskrow]').count()==2
 c.get_by_label('Working as').select_option('Sam')
 for p,owner in [(a,'Taylor'),(c,'Sam')]:
  p.fill('[data-taskrow="1"] [placeholder=Name]',owner)
  p.locator('[data-taskrow="1"] [placeholder=Name]').press('Tab')
 load(a,export(c));apply(a)
 assert 'Choose a version' in a.inner_text('.crewDock')
 assert a.input_value('[data-taskrow="1"] [placeholder=Name]')=='Taylor'
 a.get_by_label('Resolve difference').select_option('file');apply(a)
 assert a.input_value('[data-taskrow="1"] [placeholder=Name]')=='Sam'
 assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
 data=json.loads(first.read_text())
 data['scope']='demo:carlton'
 a.set_input_files('.crewDock input[type=file]',dict(name='other.json',mimeType='application/json',buffer=json.dumps(data).encode()))
 a.get_by_text('Different venue',exact=False).wait_for()
 assert not errors,errors
 print('Approval, handover, two-session conflict and venue checks passed')
s.shutdown()
