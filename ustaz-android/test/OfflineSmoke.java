package com.minngyardamqim.ustaz.pilot.test;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

public final class OfflineSmoke extends Instrumentation {
    private Bundle args;
    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        this.args = args;
        start();
    }
    private String script(WebView web, String source) throws Exception {
        AtomicReference<String> result = new AtomicReference<>();
        CountDownLatch finished = new CountDownLatch(1);
        runOnMainSync(() -> web.evaluateJavascript(source, value -> {
            result.set(value);
            finished.countDown();
        }));
        if (!finished.await(115, TimeUnit.SECONDS)) throw new AssertionError("WebView did not respond");
        return result.get();
    }
    private void verify(WebView web, String body) throws Exception {
        String answer = script(web, "(()=>{try{const check=(ok,label)=>{if(!ok)throw Error(label);};"
            + body + ";return 'PASS'}catch(e){return String(e)}})()");
        if (!"\"PASS\"".equals(answer)) throw new AssertionError(answer);
    }
    @Override public void onStart() {
        Bundle report = new Bundle();
        try {
            Intent launcher = getTargetContext().getPackageManager().getLaunchIntentForPackage(getTargetContext().getPackageName());
            if (launcher == null) throw new AssertionError("No launcher");
            Activity activity = startActivitySync(launcher);
            AtomicReference<WebView> view = new AtomicReference<>();
            runOnMainSync(() -> {
                ViewGroup content = activity.findViewById(android.R.id.content);
                view.set((WebView)((ViewGroup)content.getChildAt(0)).getChildAt(0));
            });
            WebView web = view.get();
            boolean ready = false;
            for (int i = 0; i < 90; i++) {
                if ("true".equals(script(web, "document.querySelectorAll('#nav button').length===32"))) {
                    ready = true;
                    break;
                }
                Thread.sleep(1000);
            }
            if (!ready) throw new AssertionError("32 lesson buttons did not render");
            verify(web, "check(document.documentElement.lang==='ug' && document.documentElement.dir==='rtl','Uyghur RTL');"
                + "check(location.origin==='https://appassets.androidplatform.net','offline storage origin');"
                + "check(!document.querySelector('.mentor-panel textarea'),'live mentor is unavailable offline');"
                + "check(typeof UstazProgressTransfer==='object'&&typeof UstazOfflineTransfer.importProgress==='function','offline transfer bridge');"
                + "check(typeof window.UstazReceiveProgress==='function' && !!document.querySelector('#course-transfer button'),'offline transfer UI');");
            if ("verify-restart".equals(args.getString("mode"))) {
                verify(web, "check(document.querySelector('#progress').value===32,'total persisted');"
                    + "check(document.querySelector('#nav [aria-current=step]')===document.querySelectorAll('#nav button')[31],'resume lesson 32');"
                    + "check(document.querySelector('#practice').value==='offline smoke test','draft persisted');");
                report.putString("stream", "\nPASS: 32 completed lessons, last lesson and practice draft persisted after a cold restart.\n");
            } else {
                verify(web, "const buttons=()=>[...document.querySelectorAll('#nav button')];"
                    + "const lesson=()=>document.getElementById('lesson');"
                    + "const select=(i,wrong)=>lessons[i].questions.forEach((q,j)=>lesson().querySelectorAll('.choices')[j].children[wrong&&j===0?(q.answer+1)%q.options.length:q.answer].click());"
                    + "const grade=()=>[...lesson().querySelectorAll('button')].find(b=>b.textContent==='جاۋابلارنى تەكشۈرۈش').click();"
                    + "check(buttons().every(b=>!b.disabled),'all lessons initially open');"
                    + "const transferButtons=document.querySelectorAll('#course-transfer button');"
                    + "window.UstazReceiveProgress(JSON.stringify({format:'ustaz-progress',version:1,done:[],best:{0:75}}));"
                    + "check(!transferButtons[2].hidden&&state.best[0]===undefined,'transfer preview writes nothing');"
                    + "transferButtons[2].click();check(state.best[0]===75&&!buttons()[1].disabled,'transfer saves score without a gate');"
                    + "select(0,true);grade();check(lesson().querySelector('.feedback.try').textContent.length>0 && lesson().innerText.includes('75/100') && !buttons()[1].disabled,'75/100 can continue');"
                    + "select(0,false);grade();check(lesson().innerText.includes('100/100') && !buttons()[1].disabled,'100/100 can continue');"
                    + "for(let i=1;i<32;i++){check(!buttons()[i].disabled,'lesson '+(i+1)+' stays open');buttons()[i].click();select(i,false);grade();"
                    + "if(i===22)check(!buttons()[24].disabled&&!buttons()[28].disabled,'both advanced paths open before core completion');"
                    + "if(i===23){check(!buttons()[24].disabled&&!buttons()[28].disabled,'advanced branches remain independently open');"
                    + "const panel=lesson().querySelector('[aria-labelledby=document-lab-title]');[...panel.querySelectorAll('button')][3].click();check(panel.innerText.includes('5 / 5'),'document lab five cases');}"
                    + "if(i===27){const panel=lesson().querySelector('[aria-labelledby=engineering-lab-heading]');const controls=[...panel.querySelectorAll('button')]; controls[0].click();controls[1].click();check(panel.innerText.includes('توختىتىڭ'),'engineering holds without evidence');panel.querySelector('input[type=checkbox]').click();controls[1].click();check(panel.innerText.includes('320 ms') && panel.innerText.includes('سىناق چېكىدىن ئۆتتى'),'engineering passes with evidence');}"
                    + "if(i===31){const panel=lesson().querySelector('[aria-labelledby=research-lab-heading]');panel.querySelector('button').click();check(panel.querySelectorAll('tbody tr').length===8,'research lab 8 examples');}}"
                    + "check(document.getElementById('progress').value===32,'32 completed');"
                    + "const draft=document.getElementById('practice');draft.value='offline smoke test';draft.dispatchEvent(new Event('input'));");
                report.putString("stream", "\nPASS: 32 lessons rendered; 75/100 and 100/100 both allow continuation; both advanced tracks and three offline labs ran.\n");
            }
            finish(Activity.RESULT_OK, report);
        } catch (Throwable t) {
            report.putString("stream", "\nFAIL: " + t + "\n");
            finish(Activity.RESULT_CANCELED, report);
        }
    }
}
