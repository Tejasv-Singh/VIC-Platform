"""Use the production web bundle on a fresh loopback service with a local mail sink."""
import json, os, secrets, time, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from fixture import fixture

def run(url, env, b):
    admin='operator@example.invalid'
    founder='review@example.invalid'
    errors=[]
    subprocess.run(['node','tools/storage.js','bootstrap'],env={**env,'ADMIN_EMAIL':admin},check=True)
    def page():
        p=b.new_page(viewport={'width':360,'height':800},reduced_motion='reduce',color_scheme='light')
        p.set_default_timeout(11000)
        p.on('pageerror',lambda e: errors.append('script exception'))
        p.on('console',lambda msg: errors.append('console error') if msg.type=='error' else None)
        return p
    def mailed_link(to,kind):
        for _ in range(120):
            mail=Path(env['HOME'],'test-mail.jsonl')
            for line in mail.read_text().splitlines():
                rec=json.loads(line)
                if rec['to']==to:
                    for part in rec['text'].splitlines():
                        if part.startswith(url+'/'+kind+'#'):
                            return part
            time.sleep(.1)
        raise RuntimeError('Mail timeout for '+kind)
    def submit(p):
        p.locator('form [type=submit]').click()
    def login(p,addr,password):
        p.goto(url+'/login')
        p.locator('[name=email]').fill(addr.upper())
        p.locator('[name=password]').fill(password)
        p.locator('[name=remember]').check()
        submit(p)
    def signout(p):
        p.get_by_role('button',name='Open navigation').click()
        p.locator('dialog .logout').click()
        p.wait_for_url(url+'/login')
    def submitted(p):
        p.locator('main [role=status] a[href="/login"]').wait_for()
        assert not p.evaluate("location.hash")
    p=page()
    a=secrets.token_hex(24)
    p.goto(mailed_link(admin,'setup'))
    p.locator('[name=password]').fill(a)
    submit(p)
    submitted(p)
    login(p,admin,a)
    secret=p.locator('main code').inner_text()
    code=subprocess.check_output(['node','-e',"process.stdout.write(require('./tests/scenario').otp(require('fs').readFileSync(0,'utf8')))"],input=secret.encode()).decode()
    p.locator('[name=code]').fill(code)
    submit(p)
    p.locator('.metrics').wait_for()
    print('Administrator invitation, enrollment and authenticator challenge passed')
    q=page()
    password=secrets.token_hex(24)
    q.goto(url+'/register')
    q.locator('[name=name]').fill('Tara Sen')
    q.locator('[name=email]').fill(founder)
    q.locator('[name=password]').fill(password)
    assert q.locator('[name=role]').input_value()=='startup_founder'
    submit(q)
    submitted(q)
    q.goto(mailed_link(founder,'verify'))
    submit(q)
    submitted(q)
    login(q,founder,password)
    q.locator('.metrics').wait_for()
    assert 'vic_dev' not in q.evaluate('document.cookie')
    assert q.evaluate("localStorage.getItem('vic_token')")==None
    q.locator('.heading button').first.click()
    q.locator('dialog [name=name]').fill('Hill Instruments')
    q.locator('dialog [name=sector]').fill('Measurement')
    q.locator('dialog [name=stage]').select_option('MVP')
    submit(q)
    q.locator('article.record').get_by_text('Hill Instruments',exact=True).wait_for()
    print('Founder registration, verification, login and startup creation passed')
    p.goto(url+'/dashboard/startups')
    p.get_by_role('button',name='Review startup').first.click()
    p.locator('dialog [name=status]').select_option('Active')
    submit(p)
    p.locator('article.record').get_by_text('Active',exact=True).wait_for()
    with p.expect_download() as dl:
        p.get_by_role('button',name='Export CSV').click()
    assert 'Hill Instruments' in dl.value.path().read_text()
    q.goto(url+'/dashboard')
    q.get_by_label('Activity period').select_option('30')
    with q.expect_download() as dl:
        q.locator('.chart button').click()
    assert len(dl.value.path().read_text().splitlines())==31
    print('Administrator review, startup CSV and 30-day activity CSV passed')
    q.goto(url+'/dashboard/dataroom')
    q.locator('.heading button').click()
    q.locator('dialog [name=title]').fill('Test deck')
    q.locator('dialog [name=category]').select_option('Pitch deck')
    pdf=b'%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF'
    q.locator('dialog input[type=file]').set_input_files({'name':'sample.pdf','mimeType':'application/pdf','buffer':pdf})
    submit(q)
    with q.expect_download() as dl:
        q.locator('article.record a[download]').first.click()
    assert dl.value.path().read_bytes()==pdf
    print('Private PDF test payload byte comparison passed')
    signout(q)
    q.locator('a[href="/forgot"]').click()
    q.locator('[name=email]').fill(founder)
    submit(q)
    submitted(q)
    q.goto(mailed_link(founder,'reset'))
    replacement=secrets.token_hex(24)
    q.locator('[name=password]').fill(replacement)
    submit(q)
    submitted(q)
    login(q,founder,replacement)
    q.locator('.metrics').wait_for()
    q.get_by_text('Hill Instruments',exact=True).first.wait_for()
    signout(q)
    signout(p)
    assert not errors,errors
    print('Password reset, sign-in with replacement, persistence and both sign-outs passed')
    print('No page exceptions or console errors')

if __name__=='__main__':
    with fixture(seed=False) as (url,env),sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        try:
            run(url,env,browser)
        finally:
            browser.close()

