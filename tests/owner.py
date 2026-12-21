"""Run after npm run build. Only synthetic records on a loopback server."""
import os, threading, json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(__file__).resolve().parents[1]/'public'))) as server:
    url=f'http://127.0.0.1:{server.server_port}/#settings'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        p=browser.new_page(viewport=dict(width=320,height=740))
        p.set_default_timeout(8000)
        def reply(route):
            task=route.request.post_data_json['action']
            route.fulfill(json={'login':{'token':'fake'},'list':{'files':[dict(venue='west')]},'plan':dict(paid=True,status='trialing',portal=True,busy=True)}[task])
        p.route('**/api/account',reply)
        p.goto(url)
        p.click('#owner summary')
        p.fill('#ownerEmail','test@example.invalid')
        p.fill('#ownerPass','fake')
        p.click('#ownerLogin button')
        expect(p.locator('#ownerPlan')).to_contain_text('trialing')
        assert p.input_value('#ownerVenue')=='west'
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.click('[data-task=logout]')
        assert not p.input_value('#ownerPass')
        print('Mobile account UI passed with mock account')
