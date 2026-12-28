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
        fits()
        p.press('#resumeWork','Enter')
        assert 'No open work' in p.inner_text('#resumeBox')
        p.keyboard.press('Escape')
        p.click('.startOptions a')
        p.click('#noBill')
        p.fill('#billVenue','Test West')
        p.goto(url+'#home')
        p.click('#resumeWork')
        p.click('#resumeLinks [href="#purchase"]')
        assert p.input_value('#billVenue')=='Test West'
        p.goto(url+'#home')
        p.click('#btn-sample')
        p.wait_for_selector('#exitSample')
        assert '55.98' in p.inner_text('#insights')
        p.click('#exitSample')
        p.go_back()
        p.wait_for_selector('#emptyPage')
        p.goto(url+'#purchase')
        assert p.input_value('#billVenue')=='Test West'
        p.goto(url+'#compare')
        for side,price in [('a',10),('b',11)]:
            csv=f'item,pack_size,unit,pack_count,pack_price\nMilk,1,L,1,{price}'
            p.set_input_files('#file-'+side,dict(name=side+'.csv',mimeType='text/csv',buffer=csv.encode()))
            p.click('#map'+side+' button')
            p.select_option('#gst-'+side,'ex')
        p.click('#btn-compare')
        p.wait_for_selector('#reviewPane')
        p.goto(url+'#home')
        p.click('#btn-sample')
        assert p.is_visible('#safeExample')
        p.keyboard.press('Escape')
        p.click('#resumeWork')
        p.click('#resumeLinks [href="#insights"]')
        assert not p.is_visible('#sampleNotice')
        p.goto(url+'?studio=0#pro')
        p.wait_for_selector('#pro .terminal')
        assert not p.locator('.studio').count()
        p.click('#pro .toggle')
        p.select_option('#pro .source .venue','richmond')
        p.click('#pro [href="#teams"]')
        assert p.input_value('#teams .venue')=='richmond'
        p.click('#teams [href="#partners"]')
        assert p.input_value('#partners .venue')=='richmond'
        p.click('#partners .toggle')
        assert 'Richmond' not in p.inner_text('#partners article')
        for slug in ['products','lite','pro','teams','partners','rescue','coffee-compare']:
            p.goto(url+slug+'.html')
            p.reload()
            fits()
            assert p.locator('h1').count()
        for route in ['home','shift','shelf','purchase','purchases','settings','pro','teams','partners']:
            p.goto(url+'#'+route)
            p.reload()
            p.wait_for_selector('body[data-screen="'+route+'"]')
            fits()
        for i in range(3):
            p.goto(url+'?industry='+str(i)+'#shift')
            assert p.input_value('#initialType')==str(i)
            p.click('#exampleShift')
            assert not p.locator('#savedImpact').count()
        p.goto(url+'coffee-compare.html')
        p.click('[href*="start=example"]')
        assert '0.50' in p.inner_text('#coffeeResult')
        p.get_by_text('Exit example',exact=True).click()
        p.wait_for_selector('#coffeeNav'); p.wait_for_function("document.querySelector('[name=priceA]').value===''")
        p.goto(url+'?start=example#home')
        p.wait_for_selector('#exitSample')
        p.click('#realPurchase')
        assert p.is_visible('#intake')
        p.go_back()
        p.wait_for_selector('#emptyPage')
        assert not errors,errors
        print(width,'passed',flush=True)
        p.close()
    browser.close()
server.shutdown()
