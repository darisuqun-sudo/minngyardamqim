import assert from 'node:assert/strict';
import {toolPages} from '../src/workspaceRoutes.ts';
import {numberedQuery,toolMatches,toolOrdinal,matchesDiscovery} from '../src/data/discoverySearch.ts';
import {lessonEntries,baseResourceEntries,loadPublicDiscovery} from '../src/data/publicDiscovery.ts';
import {ustazLessons} from '../server/ustazLessons.ts';
for(const [i,id] of toolPages.entries()){
 assert.equal(toolOrdinal(id),i+1);
 assert.deepEqual(toolPages.filter(key=>toolMatches(key,'#'+(i+1))),[id]);
}
for(const [q,id] of [['6','imageStudio'],['6-قورال','imageStudio'],['٦-قورال','imageStudio'],['۶','imageStudio'],['FLUX','imageStudio'],['Language Tutor','languageTutor'],['voice memo','voicememos'],['#22','cloudSync'],['knowledge base','knowledge']])assert.deepEqual(toolPages.filter(key=>toolMatches(key,q)),[id]);
assert.deepEqual(numberedQuery('lesson 6'),{kind:'lesson',number:6});
assert.deepEqual(numberedQuery('6-دەرس'),{kind:'lesson',number:6});
assert.deepEqual(numberedQuery('6'),{kind:'both',number:6});
assert.equal(toolPages.filter(id=>toolMatches(id,'6-دەرس')).length,0);
assert.equal(matchesDiscovery('RAG ئۇيغۇرچە',['RAG','ئۇيْغــــۇرچە']),true);
assert.equal(lessonEntries.length,32);
for(const [i,lesson] of ustazLessons.entries()){assert.equal(lessonEntries[i].title,lesson.title);assert.equal(lessonEntries[i].subtitle,lesson.goal);assert.equal(lessonEntries[i].href,'/ustaz/learn#browse-'+(i+1));}
assert.ok(baseResourceEntries().some(r=>r.title==='Dive into Deep Learning'));
const paths=[];globalThis.fetch=async(path,options)=>{paths.push(path);assert.equal(options.credentials,'omit');return new Response('bad',{status:503});};
const failure=await loadPublicDiscovery(new AbortController().signal);assert.equal(failure.partial,true);assert.deepEqual(failure.entries,baseResourceEntries());assert.deepEqual(paths.sort(),['/assets/ai-news/published.json','/assets/ai-resources/published.json']);
console.log('PASS: stable 23 tool ordinals, exact and multilingual queries, 32 canonical lesson links, safe public manifest failure.');
