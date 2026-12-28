"""Local browser acceptance only. Run from project root after npm run build."""
import os, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

os.chdir('public')
server=ThreadingHTTPServer(('127.0.0.1',0), SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    for width in (320,390,768,1440):
        p=browser.new_page(viewport={'width':width,'height':844},reduced_motion='reduce')
        p.set_default_timeout(5000)
        errors=[]
        p.on('pageerror',lambda error:errors.append(str(error)))
        def fits():
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),p.url
        p.goto(url+'#home')
        p.evaluate('document.fonts.ready')
        fits()
        p.screenshot(path=f'../../home{width}.jpg')
        p.click('#newGuide')
        p.wait_for_selector('#startGuide')
        p.keyboard.press('Escape')
        p.click('#askStart')
        p.wait_for_selector('#coach')
        assert not p.is_visible('#topics button')
        p.screenshot(path=f'../../help{width}.jpg')
        p.click('#questionIdeas summary')
        p.click('#topics button:first-child')
        p.wait_for_selector('#coachReply p')
        p.click('#openGuide')
        p.wait_for_selector('#startGuide')
        p.keyboard.press('Escape')
        p.click('#btn-sample')
        p.goto(url+'#home')
        assert 'Resume example' in p.inner_text('#resumeWork')
        fits()
        assert not errors,errors
        print(width,'OK')
        p.close()
    browser.close()
