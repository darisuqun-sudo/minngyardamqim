"""Browser regression for voice dictation in chat and the live/push-to-talk dialog.
Synthetic microphone, mocked provider; no real user data or network requests."""
import base64
import functools
import http.server
import os
import pathlib
import threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=pathlib.Path(__file__).resolve().parents[1]
DIST=pathlib.Path(os.getenv('INTIL_AUDIT_DIST', ROOT/'dist'))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(DIST)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
seed=r"""
localStorage.setItem('app_lang','en');
window.__stopped=0;window.__micError=null;window.__recorderError=false;window.__empty=false;
window.__holdMic=false;window.__micWaiting=null;window.__voiceRequests=[];
const stream=()=>({getTracks:()=>[{stop(){window.__stopped++}}]});
Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
 if(window.__micError)throw new DOMException('fixture',window.__micError);
 if(window.__holdMic)return new Promise(resolve=>window.__micWaiting=()=>resolve(stream()));
 return stream();
}}});
window.MediaRecorder=class {
 static isTypeSupported(t){return t==='audio/webm;codecs=opus'}
 constructor(s,o){if(window.__recorderError)throw Error('fixture recorder constructor');this.mimeType=o.mimeType;this.state='inactive';}
 start(){this.state='recording';}
 stop(){if(this.state==='inactive')return;this.state='inactive';
 setTimeout(()=>{if(!window.__empty)this.ondataavailable?.({data:new Blob(['final audio chunk'],{type:this.mimeType})});this.onstop?.()},90);}
};
window.__audioLevel=0;
Object.defineProperty(window,'AudioContext',{value:class {
 resume(){return Promise.resolve();}
 close(){return Promise.resolve();}
 createMediaStreamSource(){return {connect(){}}}
 createAnalyser(){return {frequencyBinCount:128,getByteFrequencyData(samples){samples.fill(window.__audioLevel)}}}
}});
Object.defineProperty(window,'webkitAudioContext',{value:undefined});
Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},speak(utt){setTimeout(()=>{utt.onstart?.();utt.onend?.()},50)}}});
const fetchOriginal=window.fetch.bind(window);
window.fetch=(input,init)=>{
 if(String(input)==='/api/transcribe-voice'){
  return new Promise(resolve=>window.__voiceRequests.push({signal:init.signal,body:JSON.parse(init.body),respond:(status,payload)=>resolve(new Response(JSON.stringify(payload),{status,headers:{'Content-Type':'application/json'}}))}));
 }
 return fetchOriginal(input,init);
};
"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
    ctx=browser.new_context(viewport={'width':390,'height':900},service_workers='block')
    ctx.add_init_script(seed)
    chat=[];tts=[];errors=[]
    def route(r):
        src=urlsplit(r.request.url)
        if not r.request.url.startswith(origin+'/'):return r.abort()
        if not src.path.startswith('/api/'):return r.continue_()
        if src.path=='/api/account/vault' or src.path=='/api/account/session':return r.fulfill(json={'configured':False,'account':None})
        if src.path=='/api/site-config':return r.fulfill(json={'announcement':''})
        if src.path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':False})
        if src.path=='/api/chat':
            chat.append(r.request.post_data_json)
            return r.fulfill(json={'reply':'Mock answer only','modelUsed':'fixture'})
        if src.path=='/api/text-to-speech':
            tts.append(r.request.post_data_json)
            return r.fulfill(status=503,json={'error':'fixture offline'})
        return r.fulfill(status=503,json={'error':'fixture offline'})
    ctx.route('**/*',route)
    page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/#/workspace')
    mic=page.locator('[data-chat-mic]')
    draft=page.locator('#chat-user-input-textarea')
    expect(mic).to_be_visible()
    draft.fill('Typed draft')
    def eval(code,arg=None):return page.evaluate(code,arg)
    def err(text):expect(page.get_by_role('alert').filter(has_text=text)).to_be_visible()
    def requests():return eval('window.__voiceRequests.length')
    def finish(n):
        page.wait_for_function('(n)=>window.__voiceRequests.length===n',arg=n)
        payload=eval('(i)=>window.__voiceRequests[i].body',n-1)
        assert base64.b64decode(payload['audioBase64'],validate=True)==b'final audio chunk'
        assert payload['mimeType']=='audio/webm'
    def respond(index,status,body):
        eval('([i,status,body])=>{window.__voiceRequests[i].respond(status,body)}',[index,status,body])
    # Denied or missing hardware never opens a second microphone window or calls provider.
    eval("window.__micError='NotAllowedError'");mic.click();err('Microphone permission denied')
    expect(draft).to_have_value('Typed draft');expect(page.get_by_role('dialog')).to_have_count(0);assert requests()==0
    eval("window.__micError='NotFoundError'");mic.click();err('Microphone unavailable')
    eval("window.__micError=null;window.__recorderError=true");mic.click();err('Voice recording failed');assert eval('window.__stopped')==1
    eval('window.__recorderError=false;window.__holdMic=true');mic.click()
    page.wait_for_function('window.__micWaiting!==null')
    page.get_by_role('button',name='Cancel',exact=True).click()
    eval('window.__holdMic=false;window.__micWaiting()')
    page.wait_for_function('window.__stopped===2');assert requests()==0
    # End waits for final chunk, releases tracks, preserves typed text, no autosend.
    mic.click();page.get_by_role('button',name='Done').click();finish(1)
    assert eval('window.__stopped')==3 and len(chat)==0
    respond(0,200,{'transcript':'Recorded words'})
    expect(draft).to_have_value('Typed draft Recorded words')
    draft.fill('Edited transcript')
    page.get_by_role('button',name='Send',exact=True).click()
    expect(page.get_by_text('Mock answer only',exact=True)).to_be_visible()
    assert chat[-1]['messages'][-1]['content']=='Edited transcript'
    # Silent recording never calls API; server outage and no-speech display distinct alerts.
    draft.fill('Still here');eval('window.__empty=true');mic.click();page.get_by_role('button',name='Done').click()
    err('No speech was captured');assert requests()==1;expect(draft).to_have_value('Still here')
    eval('window.__empty=false');mic.click();page.get_by_role('button',name='Done').click();finish(2)
    respond(1,503,{'code':'VOICE_NOT_CONFIGURED','error':'not configured'});err('Speech transcription service is not configured')
    mic.click();page.get_by_role('button',name='Done').click();finish(3)
    respond(2,422,{'code':'NO_SPEECH','error':'empty'});err('No speech was captured')
    # Stale fake transport ignores abort, but its completion cannot alter a new session.
    mic.click();page.get_by_role('button',name='Done').click();finish(4)
    page.locator('#header-new-chat-btn').click()
    assert eval('window.__voiceRequests[3].signal.aborted')
    respond(3,200,{'transcript':'stale words'})
    page.wait_for_timeout(120);assert 'stale words' not in draft.input_value()
    # Voice dialog explicitly starts listening. Mute immediately cancels capture.
    page.locator('details.chat-more summary').click();page.get_by_title('Live Voice Mode').click()
    dialog=page.get_by_role('dialog',name='Voice conversation')
    expect(dialog).to_be_visible()
    modalMic=dialog.locator('[data-voice-modal-mic]')
    expect(modalMic).to_have_attribute('aria-label','Finish recording')
    stops=eval('window.__stopped');dialog.get_by_title('Mute mic').click()
    page.wait_for_function('(n)=>window.__stopped===n',arg=stops+1)
    expect(modalMic).to_be_disabled();assert requests()==4
    # Push-to-talk mode now starts on press and offers editable transcript; manual send only.
    dialog.get_by_role('button',name='Push-to-Talk').click()
    modalMic.click();expect(modalMic).to_have_attribute('aria-label','Finish recording')
    modalMic.click();finish(5);respond(4,200,{'transcript':'Modal recorded words'})
    modalDraft=dialog.locator('#voice-modal-transcript')
    expect(modalDraft).to_have_value('Modal recorded words')
    assert len(chat)==1;modalDraft.fill('Modal edited message')
    dialog.get_by_role('button',name='Send transcript').click()
    expect(dialog.get_by_text('Mock answer only',exact=True)).to_be_visible()
    assert chat[-1]['messages'][-1]['content']=='Modal edited message'
    # Mobile dialog controls and transcript are reachable; close pending recognition safely.
    box=dialog.bounding_box();assert box and box['width']<=390
    expect(dialog.get_by_role('button',name='End Call')).to_be_visible()
    dialog.get_by_role('button',name='End Call').click();expect(dialog).to_have_count(0)
    page.locator('details.chat-more summary').click();page.get_by_title('Live Voice Mode').click()
    expect(dialog).to_be_visible()
    dialog.get_by_role('button',name='Live Voice Call').click()
    expect(modalMic).to_have_attribute('aria-label','Finish recording')
    modalMic.click();finish(6)
    dialog.get_by_role('button',name='End Call').click()
    assert eval('window.__voiceRequests[5].signal.aborted')
    respond(5,200,{'transcript':'modal stale words'})
    page.wait_for_timeout(120);assert len(chat)==2
    # Successful hands-free live mode: a speech/pause pattern auto-finishes,
    # provider result goes through actual chat entry and playback, then restarts once.
    page.locator('details.chat-more summary').click();page.get_by_title('Live Voice Mode').click()
    expect(dialog).to_be_visible();expect(modalMic).to_have_attribute('aria-label','Finish recording')
    eval('window.__audioLevel=50');page.wait_for_timeout(250);eval('window.__audioLevel=0')
    finish(7);respond(6,200,{'transcript':'Live automatic words'})
    expect(dialog.get_by_text('Live automatic words',exact=True)).to_be_visible()
    expect(dialog.get_by_text('Mock answer only',exact=True)).to_be_visible()
    page.wait_for_function("document.querySelector('[data-voice-modal-mic]').getAttribute('aria-label')==='Finish recording'")
    assert len(chat)==3 and chat[-1]['messages'][-1]['content']=='Live automatic words'
    assert len(tts)>=2
    stops=eval('window.__stopped');dialog.get_by_role('button',name='End Call').click()
    page.wait_for_function('(n)=>window.__stopped===n',arg=stops+1)
    assert requests()==7
    assert not errors,errors
    print('PASS chat voice: permission/device/start errors, late permission cleanup, codec-bearing recorder raw final chunk, editable draft and real chat entry, silent/error distinction, stale session abort, voice dialog mute, push-to-talk edit/send, close guard and hands-free speech/pause with reply/playback/resume.')
    ctx.close();browser.close()
server.shutdown()
