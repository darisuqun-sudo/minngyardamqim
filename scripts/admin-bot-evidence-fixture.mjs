import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readBotEvidence,mergeBotEvidence,emptyBotEvidence,istanbulDay} from '../src/adminBotEvidence.ts';
import {AdminBotEvidence} from '../src/components/AdminBotEvidence.tsx';
const now=new Date('2026-12-21T12:00:00+03:00');
const legacy={run_date:'2026-12-21',observed_at:'2026-12-21T08:20:00+03:00',started_at:'2026-12-21T08:00:00+03:00',finished_at:'2026-12-21T08:03:21+03:00',trigger:'unknown',outcome:'draft_created',private_delivery:'yes',source:'legacy_sqlite_log'};
const make=(records)=>({version:1,records});
assert.equal(readBotEvidence(make([legacy]),now).records[0].trigger,'unknown');
assert.equal(istanbulDay(new Date('2026-12-20T22:02:00Z')),'2026-12-21');
for(const row of [{...legacy,trigger:'scheduled'},{...legacy,trigger:['unknown']},{...legacy,chat_id:'forbidden'},{...legacy,token:'forbidden'},
  {...legacy,started_at:'2026-12-20T08:00:00+03:00'},{...legacy,finished_at:'2026-12-21T07:00:00+03:00'},
  {...legacy,observed_at:'2026-12-21T14:00:00+03:00'},{...legacy,run_date:'2026-02-31'},
  {...legacy,outcome:'no_qualifying_story'},{...legacy,outcome:'failed'}]){
  assert.throws(()=>readBotEvidence(make([row]),now));
}
const instrumented={...legacy,source:'worker_execution_log',trigger:'manual'};
assert.equal(readBotEvidence(make([instrumented]),now).records[0].trigger,'manual');
assert.throws(()=>readBotEvidence(make([{...instrumented,started_at:null}]),now));
assert.throws(()=>readBotEvidence(make([legacy,legacy]),now));
const none={...legacy,private_delivery:'no',outcome:'no_qualifying_story'};
assert.equal(readBotEvidence(make([none]),now).records[0].private_delivery,'no');
assert.throws(()=>mergeBotEvidence(make([legacy]),make([instrumented])));
assert.throws(()=>mergeBotEvidence(make([legacy]),make([{...legacy,observed_at:'2026-12-21T08:10:00+03:00'}])));
const newer={...legacy,observed_at:'2026-12-21T08:30:00+03:00',source:'worker_execution_log',trigger:'scheduled'};
assert.equal(mergeBotEvidence(make([legacy]),make([newer])).records[0].trigger,'scheduled');
const render=(report)=>renderToStaticMarkup(createElement(AdminBotEvidence,{saved:{revision:0,report},loadError:false,canSave:true,onSave:()=>{throw Error('no writes')},onRefresh:()=>{}}));
assert.match(render(emptyBotEvidence),/تېخى بوت خاتىرىسى كىرگۈزۈلمىگەن/);
const html=render(make([legacy]));
assert.match(html,/دەلىللەنمىدى/);assert.match(html,/تېلېگرام قوبۇل قىلدى/);assert.match(html,/بۇرۇنقى بوت خاتىرىسىدىن كىرگۈزۈلگەن/);
assert.doesNotMatch(html,/پىلانلىق ئاپتوماتىك|قولدا قوزغىتىلغان/);
assert.match(render(make([instrumented])),/قولدا قوزغىتىلغان/);
console.log('PASS strict sanitized bot report, legacy trigger unknown, timestamp/evidence consistency, explicit receipt, conflicting imports and private UI');
