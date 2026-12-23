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
    url=f'http://127.0.0.1:{server.server_port}/#home'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for w,h in [(390,844),(320,568),(768,1024),(1440,900)]:
            page=browser.new_page(viewport=dict(width=w,height=h),reduced_motion="no-preference")
            page.set_default_timeout(6000)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url)
            page.wait_for_selector('.pos0')
            assert page.evaluate("Number(getComputedStyle(document.querySelector('#products')).zIndex)>Number(getComputedStyle(document.querySelector('.counter')).zIndex)")
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert page.is_visible('.mast .companion')
            assert not page.is_visible('#viewResults')
            page.click('.startOptions a')
            page.wait_for_selector('#noBill')
            print(w,page.locator('#noBill').bounding_box(),flush=True)
            if w==390: assert page.evaluate("document.querySelector('#noBill').getBoundingClientRect().bottom<=innerHeight")
            page.goto(url)
            page.click('.mast .upload')
            page.wait_for_selector('#blankShift')
            assert not page.is_visible('.vTop')
            page.click('#blankShift' if w<700 else '#exampleShift')
            expect(page.locator('.vTop')).to_contain_text('MY SHIFT' if w<700 else 'SAMPLE SHIFT')
            page.goto(url)
            page.click('#btn-sample')
            page.wait_for_selector('#weeklyTotal')
            page.goto(url)
            page.click('#viewResults')
            page.wait_for_selector('#weeklyTotal')
            assert not errors,errors
            page.close()
