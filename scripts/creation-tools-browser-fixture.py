"""Run after vite build: python scripts/creation-tools-browser-fixture.py.
Actual React UI with local fixture API; no provider requests or real accounts.
CHROMIUM_PATH can specify an alternate installed Chromium executable.
"""
import base64
import io
import json
import os
import sys
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from PIL import Image

root = Path(__file__).resolve().parents[1]
selected=set(sys.argv[1:] or ['6','7','8','9','10'])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root/'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = 'http://127.0.0.1:' + str(server.server_port)
b = io.BytesIO()
Image.new('RGB', (640,480), (40,80,120)).save(b, 'PNG')
raster = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
def lesson(language):
    return {'topicTitle': language+' lesson', 'dailyWords': [
        dict(id='w'+str(i),word=language+'-'+name,phonetic=name,translation=meaning,partOfSpeech='noun',exampleSentence=name+' example',exampleTranslation=meaning+' example') for i,(name,meaning) in enumerate([('alpha','one'),('beta','two'),('gamma','three')])
    ],'dialogue':{'title':'Dialogue '+language,'scenario':'Greetings','turns':[{'role':'speakerA','speakerName':'A','text':'Hello','translation':'Greetings'}]},'grammarTip':{'title':'Tip','rule':'Rule','goodExample':'Good','badExample':'Bad','explanation':'Explanation'}}

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
    calls=[]
    fail=set()
    pending={}
    held={}
    errors=[]
    def route(r):
        url=r.request.url
        if not url.startswith(origin+'/'): return r.abort()
        path=urlparse(url).path
        if not path.startswith('/api/'): return r.continue_()
        if path=='/api/account/vault': return r.fulfill(json={'configured':False,'account':None})
        if path=='/api/site-config': return r.fulfill(json={'announcement':''})
        try: request=r.request.post_data_json or {}
        except: request={}
        calls.append((path,request))
        if path in fail: return r.fulfill(status=503,json={'error':'fixture unavailable'})
        if path in held:
            pending[path]=r; held.pop(path); return
        if path=='/api/image/generate':
            return r.fulfill(json={'success':True,'provider':'cloudflare-flux','imageUrl':raster,'prompt':request['prompt'],'style':request['style'],'revisedPrompt':'English prompt','requestedAspectRatio':request['aspectRatio']})
        if path=='/api/image/enhance-prompt': return r.fulfill(json={'enhancedPromptEn':'Enhanced prompt','enhancedPromptUg':'ئۇيغۇرچە','suggestedTags':['art']})
        if path=='/api/language-tutor/generate-lesson': return r.fulfill(json=lesson(request['targetLanguage']))
        if path=='/api/language-tutor/check-grammar': return r.fulfill(json={'correctedText':'Correct sentence','hasErrors':True,'score':75,'explanations':[],'tips':[]})
        if path=='/api/contract/generate': return r.fulfill(json={'title':'Fixture document','documentMarkdown':'Initial contract content','summary':'Local fixture','legalTips':['Review before use']})
        if path=='/api/run-prompt-template': return r.fulfill(json={'result':'Fixture prompt output'})
        if path=='/api/transcribe-voice':
            assert base64.b64decode(request['audioBase64']) == b'final audio chunk',request
            return r.fulfill(json={'transcript':'Recorded test words'})
        if path=='/api/process-voice-memo':
            return r.fulfill(json={'title':'Fixture memo','transcript':request['rawTranscript'],'summary':'Structured summary','actionItems':['Do task'],'tags':['test'],'category':'idea'})
        return r.fulfill(status=503,json={'error':'offline fixture'})

    def new_page(extra_js=''):
        c=browser.new_context(viewport={'width':1300,'height':900},accept_downloads=True,service_workers='block')
        c.route('**/*',route)
        c.add_init_script("localStorage.setItem('app_lang','en');"+extra_js)
        page=c.new_page(); page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_default_timeout(8000)
        return c,page
    def goto(page,name):
        page.goto(origin+'/#/tools/'+name, wait_until='domcontentloaded')
        expect(page.locator('main')).to_be_visible()
    def button(page,name,exact=False):
        return page.get_by_role('button',name=name,exact=exact)
    def release(path, data):
        try: pending.pop(path).fulfill(json=data)
        except Exception: pass

    if '6' in selected:
        # #6 Image studio: mock generation, requested aspect, storage / reload,
        # stale storage protected, failed clear leaves UI records, quota honest.
        c,page=new_page()
        goto(page,'imageStudio')
        page.locator('main textarea').fill('blue circle')
        button(page,'16:9',True).click()
        button(page,'Render Artwork Now').click()
        expect(page.locator('main img[alt="blue circle"]')).to_be_visible()
        dims=page.locator('main img[alt="blue circle"]').evaluate('(img)=>[img.naturalWidth,img.naturalHeight]')
        assert dims[0]*9==dims[1]*16,dims
        with page.expect_download() as d: button(page,'Download',True).click()
        assert Image.open(d.value.path()).size==tuple(dims)
        page.get_by_title('Save prompt to Notes').click()
        assert any('blue circle' in n['content'] for n in json.loads(page.evaluate("localStorage.getItem('app_notes')")))
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('main img[alt="blue circle"]')).to_be_visible()
        # Independent storage write simulates concurrent change. Clear must not hide saved item.
        page.evaluate("localStorage.setItem('ai_smart_image_history',localStorage.getItem('ai_smart_image_history')+' ')")
        button(page,'Gallery (1)').click()
        page.on('dialog',lambda dialog:dialog.accept())
        button(page,'Clear Gallery').click()
        expect(page.get_by_role('alert')).to_contain_text('Gallery could not be read or saved')
        expect(page.locator('main img[alt="blue circle"]')).to_be_visible()
        # On provider failure, no invented new image is added.
        button(page,'Create',True).click()
        page.locator('main textarea').fill('offline failure')
        fail.add('/api/image/generate')
        button(page,'Render Artwork Now').click()
        expect(page.get_by_text('No image was generated. Try again shortly.')).to_be_visible()
        fail.clear()
        assert len(json.loads(page.evaluate("localStorage.getItem('ai_smart_image_history')")))==1
        c.close(); print('PASS #6 render/crop/persist/reload/concurrent clear/provider failure',flush=True)

    if '7' in selected:

        # #7 language tutor no automatic provider use, stale results ignored,
        # grammar and quiz are real local interactions with mock AI data.
        c,page=new_page()
        calls.clear()
        goto(page,'languageTutor')
        expect(button(page,'Generate Lesson')).to_be_visible()
        assert not any(path=='/api/language-tutor/generate-lesson' for path,_ in calls)
        held['/api/language-tutor/generate-lesson']=True
        button(page,'Generate Lesson').click()
        expect(button(page,'Generating...')).to_be_visible()
        button(page,'Türkçe').click()
        expect(button(page,'Generate Lesson')).to_be_enabled()
        button(page,'Generate Lesson').click()
        expect(page.get_by_text('tr-alpha',exact=True)).to_be_visible()
        if '/api/language-tutor/generate-lesson' in pending: release('/api/language-tutor/generate-lesson',lesson('en'))
        expect(page.get_by_text('tr-alpha',exact=True)).to_be_visible()
        assert page.get_by_text('en-alpha',exact=True).count()==0
        button(page,'Daily Quiz').click()
        for i,(word,label) in enumerate([('alpha','one'),('beta','two'),('gamma','three')],1):
            page.get_by_text(f'{i}. "tr-{word}" means:',exact=True).locator('..').get_by_role('button',name=label,exact=True).click()
        button(page,'Submit Quiz').click()
        expect(page.get_by_text('3 / 3',exact=True)).to_be_visible(timeout=4000)
        button(page,'Grammar Audit & Explainer').click()
        page.locator('main textarea').fill('Test sentence')
        button(page,'Check Grammar').click()
        expect(page.get_by_text('Correct sentence',exact=True)).to_be_visible()
        button(page,'English').click()
        assert page.get_by_text('Correct sentence',exact=True).count()==0
        fail.add('/api/language-tutor/check-grammar')
        button(page,'Check Grammar').click()
        expect(page.get_by_role('alert')).to_contain_text('AI result unavailable')
        fail.clear();c.close(); print('PASS #7 deliberate generate/stale language/quiz/grammar/error',flush=True)

    if '8' in selected:

        # #8 contract changes persist after toggling preview, and print treats
        # untrusted document/title as text, never markup.
        c,page=new_page()
        goto(page,'contractBuilder')
        button(page,'Generate Official Document').click()
        expect(page.get_by_text('Initial contract content',exact=True)).to_be_visible()
        page.get_by_title('Toggle Markdown Editing').click()
        edited='Edited text <img src=x onerror="parent.__injected=true"> <script>parent.__injected=true</script>'
        page.locator('main textarea').last.fill(edited)
        page.get_by_title('Toggle Markdown Editing').click()
        expect(page.get_by_text(edited,exact=True)).to_be_visible()
        with page.expect_download() as d: page.get_by_title('Download .md').click()
        assert Path(d.value.path()).read_text()==edited
        page.evaluate("""() => { const original=document.body.appendChild.bind(document.body);
          document.body.appendChild=function(node){const result=original(node);if(node.tagName==='IFRAME'){
          node.contentWindow.print=()=>{window.__printed=node.contentDocument.body.innerText;window.__printedImages=node.contentDocument.querySelectorAll('img,script').length};
          node.contentWindow.focus=()=>{};
          } return result;}; }""")
        page.get_by_title('Print Document').click()
        assert page.evaluate('window.__printed')==edited
        assert page.evaluate('window.__printedImages')==0
        assert not page.evaluate('Boolean(window.__injected)')
        fail.add('/api/contract/generate')
        button(page,'Generate Official Document').click()
        expect(page.get_by_role('alert')).to_contain_text('AI result unavailable')
        fail.clear();c.close();print('PASS #8 generation/edit/preview/download/print markup safety/error',flush=True)

    if '9' in selected:

        # #9 literal prompt substitution, stale results, note transfer and failure.
        c,page=new_page()
        goto(page,'promptlab')
        page.get_by_placeholder('TypeScript, Python, Go, Rust...').fill('literal {{code}}')
        page.locator('main textarea').fill('$& $$ {{language}}')
        button(page,'ئىجرا قىلىش (Run)').click()
        expect(page.get_by_text('Fixture prompt output',exact=True)).to_be_visible()
        payload=next(data for path,data in reversed(calls) if path=='/api/run-prompt-template')
        assert 'literal {{code}}' in payload['filledPrompt'] and '$& $$ {{language}}' in payload['filledPrompt'],payload
        held['/api/run-prompt-template']=True
        button(page,'ئىجرا قىلىش (Run)').click()
        page.get_by_role('button',name='Business Email Polisher').click()
        if '/api/run-prompt-template' in pending: release('/api/run-prompt-template',{'result':'Old template output'})
        assert page.get_by_text('Old template output',exact=True).count()==0
        assert page.get_by_text('Fixture prompt output',exact=True).count()==0
        page.locator('main textarea').fill('New email')
        button(page,'ئىجرا قىلىش (Run)').click()
        expect(page.get_by_text('Fixture prompt output',exact=True)).to_be_visible()
        fail.add('/api/run-prompt-template')
        button(page,'ئىجرا قىلىش (Run)').click()
        expect(page.get_by_role('alert')).to_contain_text('AI result unavailable')
        assert page.get_by_text('Fixture prompt output',exact=True).count()==0
        fail.clear()
        button(page,'ئىجرا قىلىش (Run)').click()
        expect(page.get_by_text('Fixture prompt output',exact=True)).to_be_visible()
        button(page,'خاتىرىگە ساقلاش').click()
        expect(page).to_have_url(origin+'/#/tools/productivity')
        assert any(n['content']=='Fixture prompt output' for n in json.loads(page.evaluate("localStorage.getItem('app_notes')")))
        c.close(); print('PASS #9 literal substitutions/template switch/stale output/error/note transfer',flush=True)

    if '10' in selected:

        # #10 fake microphone delivers the final MediaRecorder chunk only when
        # stop is requested. No real microphone or browser speech service.
        fake_mic="""window.__stopped=0;window.__micError=null;window.__recorderError=false;window.__emptyRecording=false;
        Object.defineProperty(window,'SpeechRecognition',{value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined});
        Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{if(window.__micError)throw new DOMException('Fixture microphone error',window.__micError);return {getTracks:()=>[{stop:()=>window.__stopped++}]}}}});
        window.MediaRecorder=class extends EventTarget{constructor(){super();this.state='inactive';this.mimeType='audio/webm';this.ondataavailable=null;window.__recorder=this}start(){if(window.__recorderError)throw new DOMException('Fixture recorder failed','InvalidStateError');this.state='recording'}stop(){this.state='inactive';setTimeout(()=>{if(!window.__emptyRecording)this.ondataavailable?.({data:new Blob(['final audio chunk'],{type:'audio/webm'})});this.dispatchEvent(new Event('stop'))},100)}};
        """
        c,page=new_page(fake_mic)
        goto(page,'voicememos')
        page.locator('#start-voice-recording-btn').click()
        expect(page.locator('#finish-voice-recording-btn')).to_be_visible()
        page.locator('#finish-voice-recording-btn').click()
        expect(page.get_by_text('Recorded test words',exact=True)).to_be_visible()
        assert page.evaluate('window.__stopped')==1
        button(page,'Push to Tasks').click()
        page.locator('#save-memo-as-note-btn').click()
        assert any(t['title']=='Do task' for t in json.loads(page.evaluate("localStorage.getItem('app_tasks')")))
        assert any('Recorded test words' in n['content'] for n in json.loads(page.evaluate("localStorage.getItem('app_notes')")))
        page.locator('#start-voice-recording-btn').click()
        expect(page.locator('#cancel-voice-recording-btn')).to_be_visible()
        page.locator('#cancel-voice-recording-btn').click()
        assert page.evaluate('window.__stopped')==2
        page.locator('#start-voice-recording-btn').click()
        expect(page.locator('#cancel-voice-recording-btn')).to_be_visible()
        page.evaluate("location.hash='#/tools/productivity'")
        expect(page.locator('#start-voice-recording-btn')).to_have_count(0)
        assert page.evaluate('window.__stopped')==3
        page.evaluate("location.hash='#/tools/voicememos'")
        expect(page.locator('#start-voice-recording-btn')).to_be_visible()
        note_input=page.get_by_role('textbox',name='Quick note')
        note_input.fill('Manual note survives')
        before_calls=len(calls)
        page.evaluate("window.__micError='NotAllowedError'")
        page.locator('#start-voice-recording-btn').click()
        expect(page.get_by_role('alert')).to_contain_text('Microphone permission denied')
        expect(note_input).to_have_value('Manual note survives')
        assert page.locator('#finish-voice-recording-btn').count()==0 and len(calls)==before_calls
        page.evaluate("window.__micError='NotFoundError'")
        page.locator('#start-voice-recording-btn').click()
        expect(page.get_by_role('alert')).to_contain_text('Microphone unavailable')
        page.evaluate('window.__micError=null; window.__recorderError=true')
        page.locator('#start-voice-recording-btn').click()
        expect(page.get_by_role('alert')).to_contain_text('Voice recording failed')
        assert page.evaluate('window.__stopped')==4 and len(calls)==before_calls
        page.evaluate('window.__recorderError=false')
        page.locator('#start-voice-recording-btn').click()
        expect(page.locator('#finish-voice-recording-btn')).to_be_visible()
        page.evaluate("window.__recorder.onerror(new Event('error'))")
        expect(page.get_by_role('alert')).to_contain_text('Voice recording failed')
        expect(note_input).to_have_value('Manual note survives')
        assert page.evaluate('window.__stopped')==5 and len(calls)==before_calls
        page.evaluate('window.__emptyRecording=true')
        page.locator('#start-voice-recording-btn').click()
        expect(page.locator('#finish-voice-recording-btn')).to_be_visible()
        page.locator('#finish-voice-recording-btn').click()
        expect(page.get_by_role('alert')).to_contain_text('No speech was captured')
        assert page.evaluate('window.__stopped')==6 and len(calls)==before_calls
        page.evaluate('window.__emptyRecording=false')
        fail.add('/api/transcribe-voice')
        page.locator('#start-voice-recording-btn').click()
        expect(page.locator('#finish-voice-recording-btn')).to_be_visible()
        page.locator('#finish-voice-recording-btn').click()
        expect(page.get_by_role('alert')).to_contain_text('AI transcription failed')
        assert page.evaluate('window.__stopped')==7
        fail.clear()
        fail.add('/api/process-voice-memo')
        expect(note_input).to_have_value('Manual note survives')
        button(page,'Process',True).click()
        expect(page.get_by_role('alert')).to_contain_text('AI result unavailable')
        expect(page.get_by_text('Original text saved; AI summary unavailable.',exact=True).last).to_be_visible()
        expect(page.get_by_text('Manual note survives',exact=True).last).to_be_visible()
        fail.clear();c.close(); print('PASS #10 final audio chunk, track release on finish/cancel/navigation, denied/missing mic, recording error, no speech, transcription failure, manual fallback',flush=True)

    browser.close()
    assert not errors, errors
    print('PASS selected actual browser fixtures; no external API calls',flush=True)
server.shutdown()
