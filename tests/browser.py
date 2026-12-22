"""Run against a local production build with no cloud variables."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH') or None,args=['--no-sandbox'] if os.getenv('CI_SANDBOX') else [])
    page=browser.new_page(viewport={'width':1440,'height':980})
    page.set_default_timeout(7500)
    errors=[]
    page.on("pageerror",lambda err: errors.append(str(err)))
    page.on("dialog",lambda d:d.accept())
    page.goto('http://127.0.0.1:3000',timeout=30000)
    def shot(name):
        page.locator('.toast').wait_for(state='hidden')
        page.wait_for_timeout(350)
        if os.getenv('CAPTURE'):
            page.screenshot(path='docs/'+name+'.png')
    def button(name):
        page.get_by_role('button',name=name,exact=True).first.click()
    def go(name):
        page.locator('nav').get_by_text(name,exact=False).first.click()
        print(name,flush=True)
    def field(name,value):
        page.locator('dialog [name="'+name+'"]').fill(value)
    def submit():
        page.locator('dialog button.primary').click()
        page.locator('dialog').wait_for(state='detached')
    try:
        page.get_by_text('Try StackDesk').wait_for()
        shot('Welcome')
        page.get_by_text('Librarian demo').click()
        page.get_by_text('Library overview').wait_for()
        shot('Dashboard')
        button('Add book')
        for k,v in dict(title='Test Atlas',author='A Reader',year='2024',category='Maps',barcode='MAP1',shelf='C2').items():field(k,v)
        submit()
        go('Catalog')
        search=page.get_by_placeholder('Search books or barcode',exact=True)
        search.fill('MAP1')
        button('Edit')
        field('title','Revised Atlas')
        submit()
        assert 'Revised Atlas' in page.locator('table').inner_text()
        button('Issue')
        page.locator('dialog select[name=member]').select_option('M102')
        submit()
        page.locator('td .Issued').wait_for()
        go('Loans')
        page.get_by_placeholder('Find a loan').fill('MAP1')
        button('Renew')
        button('Return')
        page.get_by_text('No matching records').wait_for()
        page.get_by_placeholder('Find a loan').fill('BK1001')
        button('Return')
        go('Fines')
        button('Mark paid')
        assert 'Paid ' in page.locator('main').inner_text()
        go('Members')
        button('Add member')
        for k,v in dict(id='NEW1',name='Meera Saxena',email='meera@example.invalid',course='History').items():field(k,v)
        submit()
        page.get_by_placeholder('Name, ID or email').fill('NEW1')
        button('Edit')
        field('course','Arts')
        submit()
        assert 'Arts' in page.locator('table').inner_text()
        go('Catalog')
        page.locator('input[type=file]').set_input_files('public/books.csv')
        search.fill('JA001')
        page.get_by_text('Pride and Prejudice').first.wait_for()
        with page.expect_download() as file:button('Export')
        assert file.value.suggested_filename=='books.csv'
        button('Toggle theme')
        assert page.locator('.workspace.dark').count()==1
        button('Toggle theme')
        for screen in ['Members','Reservations','Fines','Activity','Notifications','Settings','Reports']:
            go(screen)
        page.get_by_label('Range',exact=True).select_option('Weekly')
        shot('Reports')
        go('Catalog')
        page.get_by_label('Status',exact=True).select_option('Available')
        assert page.locator('td .Available').count()>0
        button('Switch to student')
        page.get_by_text('My borrowing').wait_for()
        go('Catalog')
        page.get_by_placeholder('Search books or barcode',exact=True).fill('BK1002')
        button('Reserve')
        go('Reservations')
        assert page.locator('tbody tr').count()==2
        button('Cancel')
        assert page.locator('tbody tr').count()==1
        go('Dashboard')
        button('Reset demo')
        page.set_viewport_size({'width':390,'height':844})
        shot('Student')
        for name in ['Catalog','Loans','Reservations','Fines','Profile','Dashboard']:
            button('Open menu')
            go(name)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
        button('Open menu')
        button('Reset demo')
        button('Open menu')
        button('Log out')
        page.get_by_text('Try StackDesk').wait_for()
        assert not errors,errors
        print('Demo passed')
    except Exception:
        print(errors,page.locator('body').inner_text()[-600:])
        raise
    finally:browser.close()
