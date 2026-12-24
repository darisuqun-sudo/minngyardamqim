import { strict as assert } from 'node:assert';
import { languageTutorInput, validLanguageLesson, validGrammarResult, languageQuizOptions } from '../src/utils/languageTutor.ts';
const w=(id,word,translation)=>({id,word,translation,phonetic:'IPA',partOfSpeech:'noun',exampleSentence:'Example',exampleTranslation:'Meaning'});
const lesson={topicTitle:'Lesson',dailyWords:[w('w1','one','بىر'),w('w2','two','ئىككى'),w('w3','three','ئۈچ')],dialogue:{title:'Dialogue',scenario:'Greeting',turns:[{role:'speakerA',speakerName:'A',text:'Hi',translation:'سالام'},{role:'speakerB',speakerName:'B',text:'Hello',translation:'ياخشىمۇسىز'}]},grammarTip:{title:'Rule',rule:'Rule',goodExample:'Yes',badExample:'No',explanation:'Reason'}};
assert.equal(validLanguageLesson(lesson),true);
for(const mutate of [
 l=>l.dailyWords[1].id=' w1 ',
 l=>l.dailyWords[1].word='ONE',
 l=>l.dailyWords=l.dailyWords.slice(0,1),
 l=>l.dailyWords.forEach(w=>w.translation='same'),
 l=>l.dialogue.turns[1].role='speakerC',
 l=>l.dialogue.turns[1].role='speakerA',
 l=>l.dailyWords[0].word='a'.repeat(201)
]){const bad=structuredClone(lesson);mutate(bad);assert.equal(validLanguageLesson(bad),false);}
assert.deepEqual(new Set(languageQuizOptions([...lesson.dailyWords,w('w4','a','بىر ')],'بىر')),new Set(['بىر','ئىككى','ئۈچ']));
assert.equal(languageTutorInput({targetLanguage:'tr',userLang:'ar',level:'beginner',topic:'  Travel  '},false).topic,'Travel');
assert.equal(languageTutorInput({targetLanguage:'tr',userLang:'ar',level:'beginner',topic:'Travel'},false).explanationName,'Arabic');
for(const input of [{targetLanguage:'fr'},{userLang:'constructor'},{level:'ignore instructions'},{topic:' '},{topic:'x'.repeat(121)},{topic:{}}])assert.equal(languageTutorInput(input,false),null);
for(const input of [{text:' '},{text:'x'.repeat(4001)},{text:1},{text:'Hello',targetLanguage:'__proto__'}])assert.equal(languageTutorInput(input,true),null);
assert.equal(languageTutorInput({text:'  Hello  ',userLang:'tr'},true).explanationName,'Turkish');
const gram={correctedText:'I went.',hasErrors:true,score:78,explanations:[{errorSnippet:'go',correction:'went',reason:'Past tense',category:'tense'}],tips:['Practice']};
assert.ok(validGrammarResult(gram)); assert.ok(!validGrammarResult({...gram,score:101})); assert.ok(!validGrammarResult({...gram,explanations:[]})); assert.ok(!validGrammarResult({...gram,hasErrors:false})); assert.ok(validGrammarResult({...gram,hasErrors:false,explanations:[]}));
console.log('PASS language tutor input/locale/response limits, malformed results, unique quiz answers and truthful grammar results.');
import { offlineFixtureEnv, blockNonlocalFixtureFetch } from './offline-fixture-env.mjs';
offlineFixtureEnv(); blockNonlocalFixtureFetch();
const { app } = await import('../server.ts');
const server = app.listen(0,'127.0.0.1');
try {
 await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
 const post=async (route,body)=>fetch('http://127.0.0.1:'+server.address().port+'/api/language-tutor/'+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await post('generate-lesson',{targetLanguage:'xx',topic:'Test'})).status,400);
 assert.equal((await post('generate-lesson',{targetLanguage:'en',topic:'x'.repeat(121)})).status,400);
 assert.equal((await post('check-grammar',{text:' '})).status,400);
 assert.equal((await post('check-grammar',{text:'x'.repeat(4001)})).status,400);
 assert.equal((await post('generate-lesson',{targetLanguage:'en',topic:'Test'})).status,503);
 assert.equal((await post('check-grammar',{text:'Test'})).status,503);
 console.log('PASS language tutor actual API rejects invalid inputs and never fabricates offline results.');
} finally { server.close(); }
