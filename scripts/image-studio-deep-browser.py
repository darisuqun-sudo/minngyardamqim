"""Tool 6: preview/apply/undo, genuine dimensions, unsaved image recovery, gallery and cancel."""
import base64,functools,http.server,io,json,os,threading
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Quiet(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
buffer=io.BytesIO();Image.new('RGBA',(64,64),(20,80,200,128)).save(buffer,format='PNG')
raster='data:image/png;base64,'+base64.b64encode(buffer.getvalue()).decode()
def setup(browser,lang='en',width=1440):
    ctx=browser.new_context(viewport={'width':width,'height':900},accept_downloads=True,service_workers='block')
    ctx.add_init_script(f"if(window===window.top)localStorage.setItem('app_lang','{lang}')")
    mode={'value':'good'};calls=[];held=[]
    def route(r):
        if not r.request.url.startswith(origin+'/'):return r.abort()
        if r.request.url.startswith(origin+'/api/image/'):
            payload=r.request.post_data_json;calls.append((r.request.url,payload))
            if r.request.url.endswith('enhance-prompt'):
                return r.fulfill(json={'enhancedPromptEn':'Enhanced blue circle','enhancedPromptUg':'كۆك چەمبەر','suggestedTags':['art']})
            result={'success':True,'provider':'cloudflare-flux','imageUrl':raster,'prompt':payload['prompt'],'style':payload['style'],'requestedAspectRatio':payload['aspectRatio'],'revisedPrompt':'English '+payload['prompt']}
            if mode['value']=='hold':held.append((r,result));return
            if mode['value']=='mismatch':result['requestedAspectRatio']='invalid'
            if mode['value']=='quota':return r.fulfill(status=429,json={'code':'image_quota'})
            if mode['value']=='providerError':return r.fulfill(status=502,json={'code':'image_provider_error','providerStatus':400,'providerCode':5007})
            return r.fulfill(json=result)
        if '/api/' in r.request.url:return r.fulfill(status=503,json={'error':'offline'})
        return r.continue_()
    ctx.route('**/*',route)
    p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(origin+'/#/tools/imageStudio');expect(p.locator('#image-studio-container')).to_be_visible()
    return ctx,p,errors,calls,mode,held
def saved(p):return p.evaluate("JSON.parse(localStorage.getItem('ai_smart_image_history')||'[]')")
def generate(p,text,ratio='1:1'):
    p.locator('main textarea').fill(text)
    p.get_by_role('button',name=ratio,exact=True).click()
    p.get_by_role('button',name='Render Artwork Now').click()
    expect(p.locator('main img[alt="'+text+'"]')).to_be_visible()
    expect(p.get_by_role('button',name='Render Artwork Now')).to_be_enabled()
try:
 with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or playwright.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx,p,errors,calls,mode,held=setup(browser)
    editor=p.locator('main textarea');editor.fill('Original blue circle')
    p.get_by_role('button',name='Enhance',exact=False).click();expect(p.locator('[data-image-suggestion]')).to_be_visible()
    expect(editor).to_have_value('Original blue circle');assert len(calls)==1 and calls[0][0].endswith('enhance-prompt')
    p.locator('[data-image-suggestion-apply]').click();expect(editor).to_have_value('Enhanced blue circle')
    p.locator('[data-image-prompt-undo]').click();expect(editor).to_have_value('Original blue circle')
    for style in ['Digital Art','Photorealistic','Logo design (PNG/JPG)','UI/UX Mockup','Anime / Manga','Watercolor','Cyberpunk','Pencil Sketch']:
        button=p.get_by_role('button',name=style,exact=False).first;button.click();expect(button).to_have_attribute('aria-pressed','true')
    assert len(calls)==1
    for ratio,dims in [('1:1',(64,64)),('16:9',(64,36)),('9:16',(36,64)),('4:3',(64,48))]:
        name='fixture '+ratio.replace(':','x');generate(p,name,ratio)
        expect(p.locator('[data-image-dimensions]')).to_have_text(f'{dims[0]} × {dims[1]} px')
        with p.expect_download() as d:p.get_by_role('button',name='Download',exact=True).click()
        image=Image.open(d.value.path());assert image.size==dims and image.mode=='RGBA' and image.getpixel((0,0))[3]==128
    assert len(saved(p))==4
    # Provider metadata mismatch cannot add a misleading gallery record.
    mode['value']='mismatch';editor.fill('mismatched result');p.get_by_role('button',name='Render Artwork Now').click()
    expect(p.get_by_text('No image was generated. Try again shortly.')).to_be_visible()
    assert len(saved(p))==4
    mode['value']='quota';editor.fill('quota result');p.get_by_role('button',name='Render Artwork Now').click()
    expect(p.get_by_text('Free quota reached or provider busy.',exact=False)).to_be_visible();assert len(saved(p))==4
    mode['value']='providerError';editor.fill('provider error');p.get_by_role('button',name='Render Artwork Now').click();expect(p.get_by_text('Cloudflare HTTP 400 · 5007',exact=True)).to_be_visible();assert len(saved(p))==4
    # Explicit cancel prevents an arriving result from changing the gallery.
    mode['value']='hold';editor.fill('cancelled result');p.get_by_role('button',name='Render Artwork Now').click()
    expect(p.locator('[data-image-cancel]')).to_be_visible();p.locator('[data-image-cancel]').click()
    expect(p.get_by_role('button',name='Render Artwork Now')).to_be_enabled()
    for r,result in held:
        try:r.fulfill(json=result)
        except Exception:pass
    assert len(saved(p))==4
    # Guest quota blocks write; new image stays visible but saved count unchanged.
    p.evaluate("""()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='ai_smart_image_history')throw new DOMException('fixture quota','QuotaExceededError');return window.originalSet.call(this,k,v)}}""")
    mode['value']='good';generate(p,'unsaved fixture','16:9');assert len(saved(p))==4
    expect(p.get_by_role('button',name='Retry save',exact=True)).to_be_visible()
    with p.expect_download() as d:p.get_by_role('button',name='Download',exact=True).click()
    assert Image.open(d.value.path()).size==(64,36)
    p.evaluate('()=>{Storage.prototype.setItem=window.originalSet;}')
    p.get_by_role('button',name='Retry save',exact=True).click()
    p.wait_for_function("()=>(JSON.parse(localStorage.getItem('ai_smart_image_history')).length===5)")
    p.get_by_role('button',name='Gallery (5)',exact=True).click()
    expect(p.locator('[data-gallery-item]')).to_have_count(5)
    p.get_by_role('searchbox',name='Search image prompts').fill('unsaved fixture');expect(p.locator('[data-gallery-item]')).to_have_count(1)
    before=len(calls);p.get_by_role('button',name='Reuse prompt').click();expect(editor).to_have_value('unsaved fixture')
    assert len(calls)==before
    p.get_by_title('Save prompt to Notes').click();p.wait_for_function("()=>(JSON.parse(localStorage.getItem('app_notes')).some(n=>n.content.includes('unsaved fixture')))")
    p.reload();expect(p.locator('main img[alt="unsaved fixture"]')).to_be_visible();assert len(saved(p))==5
    p.get_by_role('button',name='Gallery (5)',exact=True).click()
    # Cancel deletion first; confirm only one image afterwards.
    p.once('dialog',lambda dialog:dialog.dismiss())
    p.locator('[data-gallery-item]').first.get_by_title('Delete').click();assert len(saved(p))==5
    p.once('dialog',lambda dialog:dialog.accept())
    p.locator('[data-gallery-item]').first.get_by_title('Delete').click()
    expect(p.locator('[data-gallery-item]')).to_have_count(4);assert len(saved(p))==4
    assert not errors,errors;ctx.close()
    for lang,width in [('ug',320),('ug',390),('ar',390),('tr',390)]:
        ctx,p,errors,*_=setup(browser,lang,width)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(lang,width)
        assert not errors,errors;ctx.close()
    browser.close()
 print('PASS image studio deep: enhancement preview/undo, 8 styles, 4 exact ratios and alpha, metadata/quota/cancel, unsaved recovery, note, search/reuse, delete and mobile')
finally:server.shutdown()
