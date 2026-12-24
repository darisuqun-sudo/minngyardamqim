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
from browser_release_headers import ReleaseHeaderHandler

ROOT=pathlib.Path(__file__).resolve().parents[1]
DIST=pathlib.Path(os.getenv('INTIL_AUDIT_DIST', ROOT/'dist'))
class Quiet(ReleaseHeaderHandler):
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
window.__audioLevel=0;window.__browserSpeakError=false;
Object.defineProperty(window,'AudioContext',{value:class {
 resume(){return Promise.resolve();}
 close(){return Promise.resolve();}
 createMediaStreamSource(){return {connect(){}}}
 createAnalyser(){return {fftSize:1024,getFloatTimeDomainData(samples){samples.fill(window.__audioLevel/1000)}}}
}});
Object.defineProperty(window,'webkitAudioContext',{value:undefined});
Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},speak(utt){setTimeout(()=>{utt.onstart?.();if(window.__browserSpeakError)utt.onerror?.(new Error('fixture playback unavailable'));else utt.onend?.()},50)}}});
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
    chat=[];tts=[];errors=[];tts_mode='offline'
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
            if tts_mode=='success':return r.fulfill(json={'audioBase64':base64.b64encode(b'fixture audio bytes').decode(),'mimeType':'audio/wav','voice':'Algieba'})
            if tts_mode=='quota':return r.fulfill(status=429,json={'error':'fixture quota'})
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
    page.wait_for_function("()=>(window.__micWaiting!==null)")
    page.get_by_role('button',name='Cancel',exact=True).click()
    eval('window.__holdMic=false;window.__micWaiting()')
    page.wait_for_function("()=>(window.__stopped===2)");assert requests()==0
    # End waits for final chunk, releases tracks, preserves typed text, no autosend.
    mic.click();page.get_by_role('button',name='Done').click();finish(1)
    assert eval('window.__stopped')==3 and len(chat)==0
    respond(0,200,{'transcript':'Recorded words'})
    expect(draft).to_have_value('Typed draft Recorded words')
    draft.fill('Edited transcript')
    page.get_by_role('button',name='Send',exact=True).click()
    expect(page.get_by_text('Mock answer only',exact=True)).to_be_visible()
    assert chat[-1]['messages'][-1]['content']=='Edited transcript'
    eval('window.__browserSpeakError=true')
    page.get_by_role('button',name='Read message aloud').first.click()
    err('Read-aloud audio is unavailable')
    eval('window.__browserSpeakError=false')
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
    expect(modalMic).to_be_enabled();expect(modalMic).to_have_attribute('aria-label','Unmute microphone');assert requests()==4
    modalMic.click();expect(modalMic).to_have_attribute('aria-label','Finish recording')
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
    eval('window.__audioLevel=15');page.wait_for_timeout(320);eval('window.__audioLevel=0')
    finish(7);respond(6,200,{'transcript':'Live automatic words'})
    expect(dialog.get_by_text('Live automatic words',exact=True)).to_be_visible()
    expect(dialog.get_by_text('Mock answer only',exact=True)).to_be_visible()
    page.wait_for_function("()=>(document.querySelector('[data-voice-modal-mic]').getAttribute('aria-label')==='Finish recording')")
    assert len(chat)==3 and chat[-1]['messages'][-1]['content']=='Live automatic words'
    assert len(tts)>=2 and all(req.get('voice')=='Algieba' for req in tts),'chat and voice modal use the selected male preset'
    stops=eval('window.__stopped');dialog.get_by_role('button',name='End Call').click()
    page.wait_for_function('(n)=>window.__stopped===n',arg=stops+1)
    assert requests()==7
    # Two takes replace the unsent draft instead of appending duplicate speech.
    page.locator('details.chat-more summary').click();page.get_by_title('Live Voice Mode').click()
    dialog.get_by_role('button',name='Push-to-Talk').click()
    modalMic.click();expect(modalMic).to_have_attribute('aria-label','Finish recording')
    modalMic.click();finish(8);respond(7,200,{'transcript':'First take'})
    expect(modalDraft).to_have_value('First take')
    modalMic.click();expect(modalMic).to_have_attribute('aria-label','Finish recording')
    modalMic.click();finish(9);respond(8,200,{'transcript':'Second take'})
    expect(modalDraft).to_have_value('Second take')
    assert len(chat)==3
    eval('window.__browserSpeakError=true')
    dialog.get_by_role('button',name='Send transcript').click()
    expect(dialog.get_by_role('alert').filter(has_text='Audio playback unavailable')).to_be_visible()
    expect(dialog.get_by_text('Mock answer only',exact=True)).to_be_visible()
    expect(modalMic).to_be_enabled()
    dialog.get_by_role('button',name='End Call').click()
    assert len(chat)==4 and chat[-1]['messages'][-1]['content']=='Second take'
    # Reproduce a real mobile autoplay rejection after a successful provider response.
    # Do not synthesize sound: this mock only checks the browser playback lifecycle.
    tts_mode='success'
    eval("""()=>{window.__blocked=true;window.__playAttempts=0;
      window.Audio=class {
        constructor(src){this.src=src;this.currentTime=0;window.__lastAudio=this;}
        pause(){clearTimeout(this.timer)}
        play(){window.__playAttempts++;if(window.__blocked)return Promise.reject(new DOMException('Tap required','NotAllowedError'));this.timer=setTimeout(()=>this.onended?.(),80);return Promise.resolve();}
      };}""")
    draft.fill('Autoplay fixture question')
    page.get_by_role('button',name='Send',exact=True).click()
    expect(page.get_by_text('Mock answer only',exact=True).last).to_be_visible()
    n=len(tts)
    page.get_by_role('button',name='Read message aloud').last.click()
    ready=page.get_by_role('button',name='Audio ready — tap to play')
    expect(ready).to_be_visible()
    assert len(tts)==n+1 and eval("window.__lastAudio.src.startsWith('blob:')")
    eval('window.__blocked=false')
    ready.click();expect(ready).to_have_count(0)
    page.wait_for_function("()=>(window.__playAttempts===2)")
    assert len(tts)==n+1,'manual playback must reuse the already downloaded response'
    expect(page.get_by_role('button',name='Stop speaking')).to_have_count(0)
    # Another blocked autoplay can be cancelled by leaving the chat session.
    eval('window.__blocked=true');page.get_by_role('button',name='Read message aloud').last.click()
    expect(ready).to_be_visible()
    page.locator('#header-new-chat-btn').click();expect(ready).to_have_count(0)
    assert eval("window.__lastAudio.src===''"),'old session audio released'
    page.locator('details.chat-more summary').click();page.get_by_title('Live Voice Mode').click()
    dialog.get_by_role('button',name='Push-to-Talk').click()
    modalMic.click();expect(modalMic).to_have_attribute('aria-label','Finish recording')
    modalMic.click();finish(10);respond(9,200,{'transcript':'Mobile audio fixture'})
    expect(modalDraft).to_have_value('Mobile audio fixture')
    n=len(tts);dialog.get_by_role('button',name='Send transcript').click()
    modalReady=dialog.get_by_role('button',name='Audio ready — tap to play')
    expect(modalReady).to_be_visible();assert len(tts)==n+1
    eval('window.__blocked=false');modalReady.click();expect(modalReady).to_have_count(0)
    expect(modalMic).to_be_enabled();assert len(tts)==n+1
    dialog.get_by_role('button',name='End Call').click()
    print('PASS mobile autoplay rejection in chat and voice dialog: fetched WAV retained, one-tap replay, no duplicate provider call, session cancellation')
    assert not errors,errors
    print('PASS chat voice: permission/device/start errors, late permission cleanup, codec-bearing recorder raw final chunk, editable draft and real chat entry, silent/error distinction, stale session abort, voice dialog mute, push-to-talk edit/send, close guard and hands-free speech/pause with reply/playback/resume.')
    ctx.close();tts_mode='offline'
    for width,height in [(320,568),(390,844),(1440,900)]:
        ug=browser.new_context(viewport={'width':width,'height':height},service_workers='block')
        ug.add_init_script(seed.replace("app_lang','en", "app_lang','ug"))
        ug.route('**/*',route)
        pg=ug.new_page();pg.goto(origin+'/#/workspace')
        pg.locator('details.chat-more summary').click()
        pg.get_by_title('ئاۋازلىق پاراڭلىشىش ھالىتى').click()
        dlg=pg.get_by_role('dialog',name='ئاۋازلىق پاراڭ')
        expect(dlg).to_be_visible()
        central=dlg.locator('[data-voice-modal-mic]')
        expect(central).to_have_attribute('aria-label','ئاۋازنى تاماملاش')
        dlg.get_by_title('Mute mic').click()
        expect(central).to_have_attribute('aria-label','مىكروفوننى ئېچىش')
        central.click()
        expect(central).to_have_attribute('aria-label','ئاۋازنى تاماملاش')
        dlg.locator('[data-voice-mode=manual]').click()
        expect(dlg.locator('#voice-modal-transcript')).to_be_visible()
        expect(dlg.locator('[data-voice-mode=manual]')).to_have_attribute('aria-pressed','true')
        assert dlg.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        # Every control remains reachable: scroll within the dialog on small phones.
        dlg.locator('[data-voice-close]').click()
        expect(dlg).to_have_count(0)
        assert pg.evaluate('window.__voiceRequests.length')==0
        ug.close()
        print(f'PASS Uyghur voice dialog {width}x{height}')
    browser.close()
server.shutdown()
