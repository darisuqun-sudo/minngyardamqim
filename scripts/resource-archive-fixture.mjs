import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AiResources, matchesResourceQuery, homeLimit, archivePageSize} from '../src/components/AiResources.tsx';
import {resourceArchiveHash, resourceArchiveCategory, resourceArchiveItem, tabFromHash, workspaceHash} from '../src/workspaceRoutes.ts';

assert.equal(homeLimit,6);
assert.equal(archivePageSize,6);
assert.equal(workspaceHash('resourceArchive'),'#/resources');
for(const category of ['news','videos','books']){
 assert.equal(resourceArchiveCategory(resourceArchiveHash(category)), category);
 assert.equal(tabFromHash(resourceArchiveHash(category)), 'resourceArchive');
}
assert.equal(tabFromHash('#/resources/invalid'),null);
for(const [category,key] of [['books','https://d2l.ai/'],['videos','JP7ITIXGpHk'],['news','news-test']]) {const hash=resourceArchiveHash(category,key);assert.equal(resourceArchiveCategory(hash),category);assert.equal(resourceArchiveItem(hash),key);assert.equal(tabFromHash(hash),'resourceArchive');}
assert.equal(tabFromHash('#/resources'), 'resourceArchive');
assert.equal(matchesResourceQuery('MODEl lesson 18',['Statistical Model','lesson 18']),true);
assert.equal(matchesResourceQuery('model 19',['Statistical Model','lesson 18']),false);
assert.equal(matchesResourceQuery('  ',['Anything']),true);
assert.equal(matchesResourceQuery('ئۇيغۇرچە',['ئۇيْغۇرچە']),true);
for(const lang of ['ug','en','tr','ar']){
 const home=renderToStaticMarkup(createElement(AiResources,{lang}));
 const archive=renderToStaticMarkup(createElement(AiResources,{lang,archive:true}));
 assert.match(home,/data-resource-mode="home"/);
 assert.match(home,/href="#\/resources"/);
 for(const category of ['videos','books'])assert.ok(home.includes('href="#/resources/'+category+'"'));
 assert.doesNotMatch(home,/type="search"/);
 assert.match(archive,/data-resource-mode="archive"/);
 assert.match(archive,/type="search"/);
 assert.match(archive,/href="#\/home"/);
 assert.match(archive,/https:\/\/d2l.ai\//);
 assert.match(archive,/https:\/\/www.youtube.com\/watch\?v=JP7ITIXGpHk/);
 assert.doesNotMatch(archive,/<iframe/);
}
console.log('PASS: Resource archive route, multilingual search normalization, compact home and separate archive, original links, and no unsolicited embeds.');
