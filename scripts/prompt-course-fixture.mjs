import assert from 'node:assert/strict';
import {fixtures,evaluate,expectedStatus} from '../public/assets/prompt/capstone.js';
import fs from 'node:fs';
import {lessons,levels} from '../public/assets/prompt/lessons.js';
import {KEY,blank,decode,entry,eligible,score,update,exportEvidence,looksSecret} from '../public/assets/prompt/state.js';
assert.equal(lessons.length,24);assert.deepEqual(levels.map(x=>[x.start,x.end]),[[1,6],[7,12],[13,18],[19,24]]);
assert.equal(new Set(lessons.map(x=>x.title)).size,24);
const expected=['10','20','10','20','01','12','20','01','12','10','01','12','10','01','12','01','20','01','10','01','12','01','12','12'];
for(const [i,l] of lessons.entries()){
 assert.equal(l.id,i+1);
 for(const name of ['goal','teach','before','after','result','task','hint','answer'])assert.ok(l[name].length>2,l.id+':'+name);
 assert.notEqual(l.before,l.after);assert.equal(l.quiz.length,2);assert.equal(l.checks.length,2);
 assert.ok(l.prerequisite>=1&&l.prerequisite<=32);
 for(const q of l.quiz){assert.equal(new Set(q.choices).size,3);assert.ok(q.reason.length>5);assert.ok(q.answer>=0&&q.answer<3)}
 assert.equal(l.quiz.map(q=>q.answer).join(''),expected[i]);assert.equal(score(l,[...expected[i]].map(Number)),100);assert.equal(score(l,[-1,0]),null);
}
let s=blank();assert.equal(KEY,'intil-prompt-course-v1');assert.equal(eligible(entry()),false);
s=update(s,1,{latest:50,best:50,draft:'Fixture private A',checks:[true,true]});assert.equal(eligible(s.lessons[1]),false);
s=update(s,1,{best:100,latest:100});assert.equal(eligible(s.lessons[1]),true);
s=update(s,1,{complete:true});assert.equal(s.lessons[1].complete,true);
s=update(s,1,{latest:0});assert.equal(s.lessons[1].best,100);assert.equal(s.lessons[1].complete,true);
s=update(s,2,{draft:'Fixture private B'});assert.equal(JSON.parse(exportEvidence(s,lessons,[1])).records.length,1);assert.ok(!exportEvidence(s,lessons,[1]).includes('Fixture private B'));assert.ok(!exportEvidence(s,lessons,[1]).includes('bestQuiz'));assert.equal(JSON.parse(exportEvidence(s,lessons,[1],true)).records[0].bestQuiz,100);
s=update(s,1,{draft:''});assert.equal(s.lessons[1].complete,false);
assert.throws(()=>decode('{"version":1,"resume":25,"lessons":{}}'));assert.throws(()=>decode('{"version":1,"resume":1,"lessons":{"25":{}}}'));
const secret='ghp_'+'a'.repeat(36);assert.ok(looksSecret(secret));s=update(s,2,{draft:secret});assert.throws(()=>exportEvidence(s,lessons,[2]));
const config=JSON.parse(fs.readFileSync('vercel.json','utf8')),html=fs.readFileSync('public/assets/prompt/index.html','utf8');
for(const route of ['/prompt/learn','/assets/prompt/index.html']){
 const h=Object.fromEntries(config.headers.find(x=>x.source===route).headers.map(x=>[x.key,x.value]));
 assert.equal(h['Content-Security-Policy'],h['Content-Security-Policy-Report-Only']);assert.match(h['Content-Security-Policy'],/default-src 'none'; script-src 'self';/);assert.match(h['Content-Security-Policy'],/connect-src 'self';/);assert.doesNotMatch(h['Content-Security-Policy'],/script-src[^;]*(unsafe-inline|unsafe-eval|https:)/);assert.equal(h['Referrer-Policy'],'no-referrer');
}
assert.doesNotMatch(html,/<script\s*>|\son\w+=/i);assert.match(html,/lang="ug" dir="rtl"/);assert.match(fs.readFileSync('public/assets/account-vault-v5.js','utf8'),/'intil-prompt-course-v1'/);
console.log('PASS 24 original Prompt lessons in 4 levels, 48 answer keys, retry/portfolio state, selected-only export, credential warning, strict CSP and separate vault key');

assert.deepEqual(fixtures.map(expectedStatus),['recent','recent','unknown','older','conflict','blocked']);
assert.equal(evaluate(['recent','recent','unknown','older','conflict','blocked']).correct,6);
const comparison=evaluate(['older','recent','recent','older','unknown','recent']);
assert.equal(comparison.correct,2);assert.deepEqual(comparison.rows.filter(r=>!r.pass).map(r=>r.id),['T1','T3','T5','T6']);
assert.equal(evaluate(['recent']),null);assert.equal(evaluate(Array(6).fill('fabricated')),null);
assert.equal(expectedStatus({...fixtures[0],claim:'2026-12-19',evidence:'2026-12-19'}),'older');
assert.equal(expectedStatus({...fixtures[1],claim:'2026-11-26',evidence:'2026-11-26'}),'older');
assert.equal(expectedStatus({...fixtures[0],claim:'2026-11-31',evidence:'2026-11-31'}),'unknown');
console.log('PASS local capstone evaluator: exact 7/30 boundaries, absent/conflicting evidence, approval block, V1/V2 failures and malformed output rejection');
