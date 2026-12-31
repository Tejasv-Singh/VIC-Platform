"""Run from the package root after npm run build. All images show local QA data."""
import json,os
from pathlib import Path
from datetime import date,timedelta
from playwright.sync_api import sync_playwright
from fixture import fixture
out=Path('docs/screenshots/after')
out.mkdir(parents=True,exist_ok=True)
widths=[1440,360,320,375,390,430,768,1024,1366,1920]
results={'overview_widths':widths,'roles':{},'public':[],'axe':{},'errors':[],'overflow':[],'interactions':[]}
def check(p,k):
    bad=p.evaluate("""()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offscreen:[...document.querySelectorAll('main button,main input,main select,main textarea,main a')].filter(e=>{let b=e.getBoundingClientRect();return b.width>0&&(b.right>innerWidth+1||b.left< -1)}).map(e=>e.innerText||e.name)})""")
    if bad['scroll']>bad['width'] or bad['offscreen']:
        results['overflow'].append([k,bad])
        print(k,bad)
    if p.locator('main .error').count():results['errors'].append([k,p.locator('main .error').first.inner_text()])
def axe(p,k):
    if not p.evaluate('typeof axe!=="undefined"'):
        p.evaluate(Path('node_modules/axe-core/axe.min.js').read_text())
    v=p.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,n:v.nodes.length,first:v.nodes[0].target,reason:v.nodes[0].failureSummary}))""")
    results['axe'][k]=v
    if v: print('Axe',k,v)
def viewport(p,w):
    p.set_viewport_size({'width':w,'height':800 if w<500 else 980})
    p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
def capture(p,r):
    p.evaluate("document.fonts.ready")
    for w in widths:
        viewport(p,w)
        check(p,r)
        if w in [360,1440]:
            p.screenshot(path=str(out/(r+'-'+str(w)+'.png')),animations='disabled')
            axe(p,r+'-'+str(w))
def fresh(b):
    p=b.new_page(viewport={'width':1440,'height':980},color_scheme='light',reduced_motion='reduce',timezone_id='Asia/Kolkata')
    p.set_default_timeout(15000)
    p.on('pageerror',lambda err:results['errors'].append([p.url.split('/')[-1],str(err)[:180]]))
    p.on('console',lambda msg:results['errors'].append([p.url.split('/')[-1],msg.text[:200]]) if msg.type=='error' else None)
    return p
def public(b,url):
    p=fresh(b)
    for path in ['','about','ecosystem','products','programs','blogs','contact','login','register','forgot','resend']:
        p.goto(url+'/'+path)
        p.locator('main h1').first.wait_for()
        assert 'couldn’t find' not in p.locator('main h1').first.inner_text()
        if not path: capture(p,'home')
        viewport(p,320);check(p,'/'+path)
        results['public'].append('/'+path)
        if path in ['register','login']:
            axe(p,path)
            p.get_by_role('button',name='Show password').click()
            assert p.locator('[name=password]').get_attribute('type')=='text'
            if path=='register':
                p.locator('[name=password]').fill(os.urandom(16).hex())
                assert p.locator('meter').get_attribute('value')=='4'
    p.goto(url+'/dashboard')
    p.wait_for_url('**/login')
    p.close()
    results['interactions'].append('Signed-out redirect, show password and strength')
def role(b,url,r,cookie):
    print('Browser',r)
    p=fresh(b)
    p.context.add_cookies([dict(name='vic_dev',value=cookie.split('=',1)[1],url=url,httpOnly=True)])
    p.goto(url+'/dashboard')
    p.locator('.metrics').wait_for()
    capture(p,r)
    viewport(p,320)
    menu=p.get_by_role('button',name='Open navigation')
    menu.click()
    p.locator('dialog .logout').wait_for()
    p.locator('dialog a[href="/dashboard/settings"]').wait_for()
    p.keyboard.press('Escape')
    p.locator('dialog').wait_for(state='hidden')
    p.get_by_role('button',name='Use dark mode').click()
    p.wait_for_timeout(200)
    axe(p,r+'-dark')
    p.get_by_role('button',name='Use light mode').click()
    if r=='startup_founder':
        p.locator('.heading button').first.click()
        p.locator('dialog [name="title"]').fill('Validate pilot budget')
        p.locator('dialog [name="target_date"]').fill((date.today()+timedelta(days=9)).isoformat())
        p.locator('dialog [type=submit]').click()
        p.get_by_text('Validate pilot budget',exact=True).first.wait_for()
        results['interactions'].append('Create a milestone using mobile form')
    links=list(dict.fromkeys(p.locator('.sidebar nav a,.sidebar .navend a').evaluate_all('(a)=>a.map(x=>x.getAttribute("href"))')))
    results['roles'][r]=links
    for link in links:
        menu.click()
        p.locator('dialog a[href="'+link+'"]').first.click()
        p.wait_for_url(url+link)
        p.locator('main h1').first.wait_for()
        p.locator('main [aria-busy=true]').first.wait_for(state='hidden')
        check(p,r+link)
        if r=='investor' and link.endswith('/startups'):
            search=p.get_by_label('Search this list')
            search.fill('no matching venture');p.get_by_text('No matches',exact=True).wait_for()
            search.fill('northstar')
            p.get_by_label('Filter by Sector').select_option('Energy')
            p.get_by_label('Filter by Stage').select_option('MVP')
            p.locator('.record').first.wait_for()
            results['interactions'].append('Investor search, no matches, sector and stage')
    p.get_by_role('button',name='Notifications',exact=True).click()
    p.locator('main h1').wait_for()
    check(p,r+' notifications')
    menu.click()
    p.locator('dialog .logout').click()
    p.wait_for_url(url+'/login')
    p.locator('main h1').wait_for()
    p.close()
def run():
    with fixture() as (url,cookies),sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        results['chromium']=b.version
        public(b,url)
        for r in ['startup_founder','investor','mentor','researcher','industry','evaluator','institutional_head','admin']:
            role(b,url,r,cookies[r])
        b.close()
    assert not results['errors'],results['errors']
    assert not results['overflow'],results['overflow']
    assert not any(results['axe'].values())
    print('Passed',sum(map(len,results['roles'].values())),'navigation checks and',len(results['axe']),'axe scans')
if __name__=='__main__':
    try:run()
    finally:Path('docs/browser-results.json').write_text(json.dumps(results,indent=2)+'\n')

