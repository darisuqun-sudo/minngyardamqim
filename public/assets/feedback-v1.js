'use strict';
(() => {
const by=id=>document.getElementById(id);
const categories=['instructions','bug','accessibility','suggestion','other'];
const pages=['general','home','chat','tools','resources','course','projects'];
const tools=['productivity','projects','calendar','knowledge','codingStudio','imageStudio','languageTutor','contractBuilder','promptlab','voicememos','webReader','blueprint','analytics','okrGoals','standup','mindmap','flashcards','financeAndHabits','focus','mindfulness','docExporter','cloudSync','settings'];
const locations=[...pages,...Array.from({length:32},(_,i)=>'lesson-'+(i+1)),...tools.map(t=>'tool-'+t)];
const copy={
ug:{
title:'شەخسىي پىكىر-تەكلىپ',intro:'پىكىرىڭىزنى پەقەت باشقۇرغۇچىغا يوللاڭ. ئاممىغا ئېلان قىلىنمايدۇ.',home:'باش بېتىگە قايتىش',accountTitle:'ھېسابات ۋە يوللاش',accountNotice:'يوللاش ئۈچۈن ھېساباتىڭىزغا كىرىڭ. ھېسابات دەلىللىنىدۇ، لېكىن ئىسمىڭىز ياكى ئېلخەت ئادرېسىڭىز پىكىر خاتىرىسىگە قوشۇلمايدۇ.',signin:'يېڭى بەتتە ھېساباتقا كىرىش',recheck:'كىرىشنى قايتا تەكشۈرۈش',checking:'تەكشۈرۈلۈۋاتىدۇ…',signed:'كىرىش دەلىللەندى.',guest:'ھېچنېمە يوللانمىدى. يوللاش ئۈچۈن ھېساباتقا كىرىڭ.',unavailable:'مۇلازىمەت دەلىللەنمىدى. ھېچنېمە يوللانمىدى.',
category:'تۈرى',location:'مۇناسىۋەتلىك بەت',message:'پىكىر (10–1000 ھەرپ)',warning:'پارول، API ئاچقۇچى، ئېلخەت ۋە شەخسىي ئۇچۇرلارنى يازماڭ. سۆھبەت، مەشىق، نومۇر ياكى رەسىم قوشۇلمايدۇ.',retention:'باشقۇرغۇچى كۆرۈپ چىقىلدى دەپ بەلگە قويالايدۇ. خاتىرىلەر ئاپتوماتىك ئۆچۈرۈلمەيدۇ؛ UTC بويىچە ھەر ھېسابات كۈنىگە 3، تور بېكىتى 100 قېتىم يوللاشقا بولىدۇ. 2000 خاتىرە تولسا يېڭى پىكىر قوبۇل قىلىنمايدۇ.',
preview:'ئالدىن كۆرۈش',review:'يوللاشتىن بۇرۇن تەكشۈرۈڭ',previewNotice:'پەقەت تۆۋەندىكى تۈر، بەت ۋە تېكىست يوللىنىدۇ. سىستېما نومۇر ۋە ۋاقىت قوشىدۇ. قوبۇل قىلىنغانلىقى دەلىللەنمىسە، ئوخشاش مەزمۇننى قايتا سىناڭ؛ مەزمۇننى ئۆزگەرتىش يېڭى يوللاش بولىدۇ.',consent:'كۆرسىتىلگەن مەزمۇننى باشقۇرغۇچىغا شەخسىي يوللاشقا قوشۇلىمەن.',send:'شەخسىي يوللاش',edit:'تەھرىرلەش',sending:'يوللىنىۋاتىدۇ…',accepted:'پىكىرىڭىز شەخسىي قوبۇل قىلىندى. رەھمەت!',receipt:'تاپشۇرۇۋېلىش نومۇرى:',invalid:'يوللانمىدى. 10–1000 ھەرپلىك سەزگۈر ئۇچۇرسىز پىكىر يېزىڭ.',offline:'تور يوق. يوللانمىدى؛ بۇ بەتنى ئوچۇق قويۇپ، تور كەلگەندە قايتا سىناڭ.',limited:'يوللانمىدى. كۈندىلىك چەككە يەتتى؛ كېيىن قايتا سىناڭ.',full:'يوللانمىدى. پىكىر ئامبىرى تولدى.',unknown:'قوبۇل قىلىنغانلىقى دەلىللەنمىدى. تېكىست ئۆزگەرمىدى؛ قايتا باسسىڭىز ئوخشاش يوللاشنى تەكشۈرىدۇ.',conflict:'قوبۇل قىلىنمىدى. قايتا ئالدىن كۆرۈڭ.',
cats:['چۈشەندۈرۈش ئېنىق ئەمەس','خاتالىق','ئىشلىتىش قولايلىقى','تەكلىپ','باشقا'],pages:['ئادەتتىكى','باش بەت','سۆھبەت','قوراللار','مەنبەلەر','دەرس مەركىزى','تۈر مەركىزى'],lesson:'دەرس',tool:'قورال',tools:['ۋەزىپە ۋە خاتىرە','تور قېلىپى','كالېندار','بىلىم ئامبىرى','كود مەركىزى','رەسىم','تىل مەشىقى','توختام','بۇيرۇق','ئاۋاز خاتىرىسى','تور ماقالىسى','لايىھە','تەھلىل','نىشان','كۈندىلىك خۇلاسە','پىكىر خەرىتىسى','سۆز كارتىسى','مالىيە ۋە ئادەت','دىققەت','خاتىرجەملىك','ھۆججەت چىقىرىش','بۇلۇت','تەڭشەك']},
en:{
title:'Private feedback',intro:'Send feedback privately to the site administrator. It is not published.',home:'Back to home',accountTitle:'Account and sending',accountNotice:'Sign in to send. Your account is verified, but your username or email is not added to the feedback record.',signin:'Sign in in a new tab',recheck:'Check sign-in again',checking:'Checking account…',signed:'Sign-in verified.',guest:'Not sent. Sign in to send feedback.',unavailable:'Could not verify the service. Nothing was sent.',
category:'Category',location:'Relevant page',message:'Feedback (10–1000 characters)',warning:'Do not enter passwords, API keys, email addresses or sensitive personal information. Chats, practice drafts, scores and screenshots are never attached.',retention:'The administrator can mark feedback reviewed. Reports are not automatically deleted. Limits: 3/account and 100/site per UTC day; the inbox stops accepting new reports at 2,000 records.',
preview:'Preview',review:'Check before sending',previewNotice:'Only the category, page and text below are sent as feedback. The system adds a receipt and time. If receipt is unconfirmed, retry the same preview; editing creates a new attempt.',consent:'I agree to send the exact content shown to the administrator privately.',send:'Send privately',edit:'Edit',sending:'Sending…',accepted:'Your feedback was received privately. Thank you!',receipt:'Receipt:',invalid:'Not sent. Enter 10–1000 characters without sensitive information.',offline:'Offline. Not sent. Keep this page open and retry manually when connected.',limited:'Not sent. Daily limit reached; retry on a new UTC day.',full:'Not sent. The inbox is full.',unknown:'Receipt was not confirmed. Your text is unchanged; pressing Send again checks the same submission.',conflict:'Not accepted. Create a new preview.',
cats:['Instructions unclear','Bug','Accessibility','Suggestion','Other'],pages:['General','Home','Chat','Tools','Resources','Courses','Project center'],lesson:'Lesson',tool:'Tool',tools:['Tasks and notes','Web templates','Calendar','Knowledge base','Code center','Image studio','Language practice','Documents','Prompt lab','Voice notes','Web reader','Blueprint','Analytics','Goals','Daily summary','Mind map','Flashcards','Finance and habits','Focus','Mindfulness','Export','Cloud sync','Settings']},
tr:{
title:'Özel geri bildirim',intro:'Geri bildirimi yalnızca site yöneticisine gönderin. Yayımlanmaz.',home:'Ana sayfaya dön',accountTitle:'Hesap ve gönderim',accountNotice:'Göndermek için oturum açın. Hesabınız doğrulanır ancak kullanıcı adınız veya e-posta adresiniz geri bildirim kaydına eklenmez.',signin:'Yeni sekmede oturum aç',recheck:'Oturumu yeniden kontrol et',checking:'Hesap kontrol ediliyor…',signed:'Oturum doğrulandı.',guest:'Gönderilmedi. Göndermek için oturum açın.',unavailable:'Hizmet doğrulanamadı. Bir şey gönderilmedi.',
category:'Kategori',location:'İlgili sayfa',message:'Geri bildirim (10–1000 karakter)',warning:'Şifre, API anahtarı, e-posta veya hassas bilgi girmeyin. Sohbetler, alıştırmalar, puanlar ve ekran görüntüleri eklenmez.',retention:'Yönetici incelendi olarak işaretleyebilir. Kayıtlar otomatik silinmez; UTC günü başına hesap 3, site 100 gönderim. 2.000 kayıtta yeni bildirim alınmaz.',
preview:'Önizle',review:'Göndermeden önce kontrol et',previewNotice:'Yalnızca aşağıdaki kategori, sayfa ve metin gönderilir. Sistem makbuz numarası ve saat ekler. Makbuz doğrulanmadıysa aynı önizlemeyi yeniden gönderin; düzenleme yeni deneme oluşturur.',consent:'Gösterilen içeriği yöneticiye özel göndermeyi kabul ediyorum.',send:'Özel gönder',edit:'Düzenle',sending:'Gönderiliyor…',accepted:'Geri bildiriminiz özel olarak alındı. Teşekkürler!',receipt:'Makbuz:',invalid:'Gönderilmedi. Hassas bilgi içermeyen 10–1000 karakter girin.',offline:'Çevrimdışı. Gönderilmedi. Sayfayı açık tutup bağlantı kurulunca yeniden deneyin.',limited:'Gönderilmedi. Günlük sınır doldu; yeni UTC gününde deneyin.',full:'Gönderilmedi. Gelen kutusu dolu.',unknown:'Makbuz doğrulanamadı. Metniniz değişmedi; tekrar gönder düğmesine basmak aynı gönderimi kontrol eder.',conflict:'Kabul edilmedi. Yeni önizleme oluşturun.',
cats:['Talimatlar anlaşılmıyor','Hata','Erişilebilirlik','Öneri','Diğer'],pages:['Genel','Ana sayfa','Sohbet','Araçlar','Kaynaklar','Dersler','Proje merkezi'],lesson:'Ders',tool:'Araç',tools:['Görev ve notlar','Web şablonları','Takvim','Bilgi bankası','Kod merkezi','Görsel','Dil çalışması','Belgeler','Komut','Sesli not','Web okuyucu','Plan','Analiz','Hedefler','Günlük özet','Zihin haritası','Kartlar','Finans ve alışkanlıklar','Odak','Farkındalık','Dışa aktar','Bulut','Ayarlar']},
ar:{
title:'ملاحظات خاصة',intro:'أرسل الملاحظات إلى مسؤول الموقع بشكل خاص. لن تُنشر.',home:'العودة إلى الرئيسية',accountTitle:'الحساب والإرسال',accountNotice:'سجّل الدخول للإرسال. يتم التحقق من حسابك لكن لا يضاف اسم المستخدم أو البريد الإلكتروني إلى سجل الملاحظات.',signin:'تسجيل الدخول في علامة تبويب جديدة',recheck:'إعادة التحقق من الدخول',checking:'جارٍ التحقق…',signed:'تم التحقق من الدخول.',guest:'لم يُرسل. سجّل الدخول للإرسال.',unavailable:'تعذر التحقق من الخدمة. لم يُرسل شيء.',
category:'الفئة',location:'الصفحة المعنية',message:'الملاحظات (10–1000 حرف)',warning:'لا تكتب كلمات مرور أو مفاتيح API أو بريدًا إلكترونيًا أو معلومات حساسة. لا تُرفق المحادثات أو التمارين أو الدرجات أو لقطات الشاشة.',retention:'يمكن للمسؤول وضع علامة تمت المراجعة. لا تُحذف البلاغات تلقائيًا؛ الحد اليومي 3 للحساب و100 للموقع بتوقيت UTC. يتوقف القبول عند 2000 سجل.',
preview:'معاينة',review:'تحقق قبل الإرسال',previewNotice:'تُرسل الفئة والصفحة والنص أدناه فقط. يضيف النظام رقم استلام ووقتًا. إذا لم يتأكد الاستلام، أعد محاولة نفس المعاينة؛ التعديل ينشئ محاولة جديدة.',consent:'أوافق على إرسال المحتوى المعروض إلى المسؤول بشكل خاص.',send:'إرسال خاص',edit:'تعديل',sending:'جارٍ الإرسال…',accepted:'تم استلام ملاحظاتك بشكل خاص. شكرًا!',receipt:'رقم الاستلام:',invalid:'لم يُرسل. أدخل 10–1000 حرف دون معلومات حساسة.',offline:'غير متصل. لم يُرسل. أبقِ الصفحة مفتوحة وأعد المحاولة عند الاتصال.',limited:'لم يُرسل. تم بلوغ الحد اليومي؛ حاول في يوم UTC جديد.',full:'لم يُرسل. الصندوق ممتلئ.',unknown:'لم يتم تأكيد الاستلام. بقي نصك كما هو؛ الضغط على الإرسال مجددًا يتحقق من نفس الإرسال.',conflict:'لم تُقبل المحاولة. أنشئ معاينة جديدة.',
cats:['التعليمات غير واضحة','خطأ','إمكانية الوصول','اقتراح','أخرى'],pages:['عام','الرئيسية','الدردشة','الأدوات','المصادر','الدروس','مركز المشاريع'],lesson:'درس',tool:'أداة',tools:['مهام وملاحظات','قوالب الويب','تقويم','قاعدة المعرفة','مركز البرمجة','صور','تدريب اللغة','مستندات','أوامر','ملاحظات صوتية','قراءة الويب','خطة','تحليل','أهداف','ملخص يومي','خريطة ذهنية','بطاقات','المال والعادات','تركيز','يقظة','تصدير','السحابة','إعدادات']}
};
const fragment=/^#(ug|en|tr|ar):([a-zA-Z0-9-]+)$/.exec(location.hash);
let lang=fragment?.[1]||'ug', selected=locations.includes(fragment?.[2])?fragment[2]:'general';
let checking=false,signed=false,busy=false,snapshot=null,attempt='',statusKey='',sessionKey='';
const t=()=>copy[lang];
const locationLabel=v=>pages.includes(v)?t().pages[pages.indexOf(v)]:v.startsWith('lesson-')?t().lesson+' '+v.slice(7):t().tool+' · '+t().tools[tools.indexOf(v.slice(5))];
const categoryLabel=v=>t().cats[categories.indexOf(v)];
function status(k){statusKey=k;by('status').textContent=k?t()[k]:'';}
function session(k){sessionKey=k;by('session').textContent=k?t()[k]:'';}
function fill(el,values,label,value){el.replaceChildren(...values.map(v=>{const o=document.createElement('option');o.value=v;o.textContent=label(v);return o;}));el.value=value;}
function controls(){by('send').disabled=busy||!signed||!snapshot||!by('confirm').checked;by('recheck').disabled=checking||busy;by('preview').disabled=busy;by('edit').disabled=busy;by('confirm').disabled=busy;by('language').disabled=busy;}
function localize(){
 const category=by('category').value||categories[0],loc=by('location').value||selected;
 document.documentElement.lang=lang;document.documentElement.dir=['ug','ar'].includes(lang)?'rtl':'ltr';document.title=t().title;by('language').value=lang;
 for(const [id,key] of Object.entries({title:'title',intro:'intro',home:'home','account-title':'accountTitle','account-notice':'accountNotice',signin:'signin',recheck:'recheck','category-label':'category','location-label':'location','message-label':'message',warning:'warning',retention:'retention',preview:'preview','review-title':'review','preview-notice':'previewNotice','preview-category-label':'category','preview-location-label':'location','preview-message-label':'message',consent:'consent',send:'send',edit:'edit','receipt-label':'receipt'}))by(id).textContent=t()[key];
 fill(by('category'),categories,categoryLabel,category);fill(by('location'),locations,locationLabel,loc);
 if(snapshot){by('preview-category').textContent=categoryLabel(snapshot.category);by('preview-location').textContent=locationLabel(snapshot.location);}status(statusKey);session(sessionKey);controls();
}
async function checkSession(){
 if(checking||busy)return;signed=false;
 if(navigator.onLine===false){session('offline');controls();return;}
 checking=true;session('checking');controls();
 try{const response=await fetch('/api/account/feedback/status',{cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error();const result=await response.json();if(typeof result.signedIn!=='boolean')throw Error();
 signed=result.signedIn;session(signed?'signed':'guest');}catch{session('unavailable');}finally{checking=false;controls();}
}
function valid(message){return message.length>=10&&message.length<=1000&&!/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(message)
 && !/AIza[\w-]{35}|\bAQ\.[A-Za-z0-9_-]{30,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}|\bsb_secret_[A-Za-z0-9_-]{20,}|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\bsk-(?:proj-|ant-|svcacct-)[A-Za-z0-9_-]{32,}|\bsk-[A-Za-z0-9]{40,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}|\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}/.test(message)
 && !/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(message) && !/\b(?:Bearer\s+\S+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/i.test(message)
 && !/(?:\b(?:password|passwd|passphrase|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|secret|authorization|token)\b|پارول|مەخپىي ئاچقۇچ)\s*['"]?\s*[:=]\s*\S+/i.test(message)
 && !/(?:https?|postgres(?:ql)?|mysql):\/\/[^\s/]+:[^\s/]+@|[?&](?:key|token|password|secret|api[_-]?key|signature|access_token|code)=\S/i.test(message);}
function preview(){
 const message=by('message').value.trim(),category=by('category').value,loc=by('location').value;
 if(!valid(message)||!categories.includes(category)||!locations.includes(loc)){status('invalid');by('status').focus();return;}
 const data={category,location:loc,message};
 if(!snapshot||JSON.stringify(snapshot)!==JSON.stringify(data))attempt=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 snapshot=data;by('preview-category').textContent=categoryLabel(category);by('preview-location').textContent=locationLabel(loc);by('preview-message').textContent=message;
 by('form').hidden=true;by('review').hidden=false;by('confirm').checked=false;by('receipt').hidden=true;status('');controls();by('review-title').focus();
}
function edit(){by('review').hidden=true;by('form').hidden=false;by('confirm').checked=false;controls();by('message').focus();}
async function submit(){
 if(!snapshot||!by('confirm').checked||!signed||busy)return;
 if(navigator.onLine===false){status('offline');by('status').focus();return;}
 busy=true;status('sending');controls();
 try{
 const response=await fetch('/api/account/feedback',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000),headers:{'Content-Type':'application/json','X-Feedback-Attempt':attempt},body:JSON.stringify(snapshot)});
 const result=await response.json().catch(()=>null);
 if(response.status===201&&result&&Object.keys(result).length===1&&typeof result.receipt==='string'&&/^[a-f0-9]{32}$/.test(result.receipt)){
 by('receipt-value').textContent=result.receipt;by('receipt').hidden=false;status('accepted');snapshot=null;attempt='';by('message').value='';by('count').textContent='0 / 1000';by('confirm').checked=false;by('review').hidden=true;by('form').hidden=false;
 }else if(response.status===401){signed=false;session('guest');status('guest');}
 else if(response.status===429)status('limited');
 else if([400,413,415].includes(response.status))status('invalid');
 else if(response.status===409){attempt='';snapshot=null;status('conflict');edit();}
 else if(response.status===503&&result?.code==='inbox_full')status('full');
 else status('unknown');
 }catch{status('unknown');}finally{busy=false;controls();by('status').focus();}
}
by('language').addEventListener('change',()=>{if(copy[by('language').value]){lang=by('language').value;localize();}});
by('form').addEventListener('submit',e=>e.preventDefault());by('message').addEventListener('input',()=>{by('count').textContent=by('message').value.length+' / 1000';});
by('preview').addEventListener('click',preview);by('send').addEventListener('click',submit);by('edit').addEventListener('click',edit);by('confirm').addEventListener('change',controls);by('recheck').addEventListener('click',checkSession);
window.addEventListener('offline',()=>{if(!busy){session('offline');if(snapshot&&statusKey!=='unknown')status('offline');}});
window.addEventListener('pageshow',e=>{if(e.persisted){signed=false;by('confirm').checked=false;session('guest');controls();}});
localize();void checkSession();
})();
