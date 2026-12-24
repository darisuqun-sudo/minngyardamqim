import { BookOpen, Bot, ChevronDown, Compass, Layers3, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AppLanguage, NavTab } from '../types';
import { privacyCopy } from '../data/privacyCopy';

const copy = {
  ug: {
    title: 'قەيەردىن باشلايمەن؟',
    subtitle: 'مەقسىتىڭىزگە ماس يولنى تاللاڭ.',
    learn: 'AI نى نۆلدىن ئۆگىنىش',
    resume: 'ئۆگىنىشنى داۋاملاشتۇرۇش',
    learnHint: 'دەرسنى ئوقۇڭ، مەشىق قىلىڭ، ئاندىن سىناق سوئاللىرىغا جاۋاب بېرىڭ. دەرسلەر ئۇيغۇرچە.',
    chat: 'AI دىن ياردەم سوراش',
    chatHint: 'سوئالىڭىزنى يېزىڭ، جاۋابنى تەكشۈرۈڭ. سۆھبەتنى ئېچىشلا AI غا ئۇچۇر يوللىمايدۇ.',
    chatAction: 'سۆھبەتنى ئېچىش',
    tools: 'قوراللارنى ئىشلىتىش',
    toolsHint: 'لازىملىق قورالنى ئىزدەپ تېپىپ، مەسىلەن ۋەزىپە ياكى خاتىرىنى تەشكىللەڭ.',
    toolsAction: 'قوراللارنى كۆرۈش',
    access: 'باشلاش ئۈچۈن ھېسابات ئېچىش شەرت ئەمەس. ھېساباتسىز ساقلانغان خاتىرە ۋە ئىلگىرىلەش مۇشۇ كۆرگۈچكە تەۋە.',
    online: 'AI مۇلازىمىتى تورغا ئۇلىنىشنى تەلەپ قىلىدۇ. مەخپىي ئۇچۇرنى AI غا يوللىماڭ.',
  },
  en: {
    title: 'Where should I start?',
    subtitle: 'Choose a path that fits your goal.',
    learn: 'Learn AI from scratch',
    resume: 'Continue learning',
    learnHint: 'Read the lesson, try the exercise, then take the quiz. Lessons are in Uyghur.',
    chat: 'Ask AI for help',
    chatHint: 'Write a question and check the answer. Opening chat alone does not send a message to AI.',
    chatAction: 'Open chat',
    tools: 'Use a tool',
    toolsHint: 'Find the right tool, for example to organize tasks or notes.',
    toolsAction: 'Browse tools',
    access: 'No account is required to start. Notes and learning progress saved without an account belong to this browser.',
    online: 'AI services need an internet connection. Do not send sensitive information to AI.',
  },
  tr: {
    title: 'Nereden başlamalıyım?',
    subtitle: 'Hedefinize uygun bir yol seçin.',
    learn: 'Yapay zekâyı sıfırdan öğren',
    resume: 'Öğrenmeye devam et',
    learnHint: 'Dersi okuyun, alıştırmayı yapın, sonra sınavı çözün. Dersler Uygurcadır.',
    chat: 'Yapay zekâdan yardım iste',
    chatHint: 'Sorunuzu yazın ve yanıtı doğrulayın. Sohbeti açmak tek başına yapay zekâya mesaj göndermez.',
    chatAction: 'Sohbeti aç',
    tools: 'Bir araç kullan',
    toolsHint: 'Örneğin görevleri veya notları düzenlemek için uygun aracı bulun.',
    toolsAction: 'Araçları gör',
    access: 'Başlamak için hesap gerekmez. Hesapsız kaydedilen notlar ve öğrenme ilerlemesi bu tarayıcıya aittir.',
    online: 'Yapay zekâ hizmetleri internet bağlantısı gerektirir. Hassas bilgileri göndermeyin.',
  },
  ar: {
    title: 'من أين أبدأ؟',
    subtitle: 'اختر المسار المناسب لهدفك.',
    learn: 'تعلّم الذكاء الاصطناعي من الصفر',
    resume: 'تابع التعلّم',
    learnHint: 'اقرأ الدرس وجرّب التمرين ثم أجب عن الاختبار. الدروس باللغة الأويغورية.',
    chat: 'اطلب المساعدة من الذكاء الاصطناعي',
    chatHint: 'اكتب سؤالك وتحقّق من الإجابة. فتح المحادثة وحده لا يرسل رسالة إلى الذكاء الاصطناعي.',
    chatAction: 'افتح المحادثة',
    tools: 'استخدم أداة',
    toolsHint: 'ابحث عن الأداة المناسبة، مثل تنظيم المهام أو الملاحظات.',
    toolsAction: 'تصفّح الأدوات',
    access: 'لا يلزم حساب للبدء. الملاحظات وتقدّم التعلّم المحفوظان دون حساب يخصّان هذا المتصفّح.',
    online: 'تتطلّب خدمات الذكاء الاصطناعي اتصالًا بالإنترنت. لا ترسل معلومات حسّاسة.',
  },
} satisfies Record<AppLanguage, Record<string, string>>;

// A display preference only. Never touches the account vault, course records or chat.
const preferenceKey = 'intil:getting-started:display:v1';
function savedPreference(): boolean | null {
  try {
    const value = localStorage.getItem(preferenceKey);
    return value === 'open' ? true : value === 'closed' ? false : null;
  } catch { return null; }
}

export function GettingStartedGuide({lang, returning, action, navigate}: {
  lang: AppLanguage;
  returning: boolean;
  action: {href: string; label: string};
  navigate: (tab: NavTab) => void;
}) {
  const c = copy[lang];
  const [preference, setPreference] = useState(savedPreference);
  const expanded = preference ?? !returning;
  useEffect(() => {
    const synchronize = (event: StorageEvent) => {
      if (event.key === preferenceKey || event.key === null) setPreference(savedPreference());
    };
    window.addEventListener('storage', synchronize);
    return () => window.removeEventListener('storage', synchronize);
  }, []);
  function toggle() {
    setPreference(!expanded);
    try { localStorage.setItem(preferenceKey, expanded ? 'closed' : 'open'); } catch { /* still usable without storage */ }
  }
  return <section className="studio-welcome" aria-labelledby="studio-welcome-title">
    <h2 id="studio-welcome-title">
      <button className="studio-welcome-toggle" type="button" aria-expanded={expanded} aria-controls="studio-welcome-content" onClick={toggle}>
        <Compass size={22} aria-hidden="true"/>
        <span>{c.title}</span>
        <ChevronDown size={20} className="studio-welcome-chevron" aria-hidden="true"/>
      </button>
    </h2>
    <div id="studio-welcome-content" hidden={!expanded}>
      <p className="studio-welcome-subtitle">{c.subtitle}</p>
      <div className="studio-welcome-paths">
        <article>
          <BookOpen size={24} aria-hidden="true"/><h3>{returning ? c.resume : c.learn}</h3><p>{c.learnHint}</p>
          <a data-start-path="learn" href={action.href}>{action.label}</a>
        </article>
        <article>
          <Bot size={24} aria-hidden="true"/><h3>{c.chat}</h3><p>{c.chatHint}</p>
          <button data-start-path="chat" type="button" onClick={()=>navigate('assistant')}>{c.chatAction}</button>
        </article>
        <article>
          <Layers3 size={24} aria-hidden="true"/><h3>{c.tools}</h3><p>{c.toolsHint}</p>
          <button data-start-path="tools" type="button" onClick={()=>navigate('tools')}>{c.toolsAction}</button>
        </article>
      </div>
      <div className="studio-welcome-note">
        <ShieldCheck aria-hidden="true" size={19}/>
        <div><p>{c.access}</p><p>{c.online} <a href="/privacy.html">{privacyCopy[lang].title}</a></p></div>
      </div>
    </div>
  </section>;
}
