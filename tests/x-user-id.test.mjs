import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {parseHTML} from 'linkedom';

const source=fs.readFileSync(new URL('../src/platform/matchers/twitter.ts',import.meta.url),'utf8');
const functionSource=source.match(/function getUserID\(\): string \| undefined \{[\s\S]*?\n\}/)?.[0];
assert.ok(functionSource,'getUserID implementation exists');
const js=ts.transpileModule(functionSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const getID=(html)=>{
 const {document}=parseHTML(html);
 return vm.runInNewContext(js+'\ngetUserID()', {document});
};

test('X profile ID prefers valid profile banner metadata',()=>{
 assert.equal(getID('<meta name="twitter:image" content="https://pbs.twimg.com/profile_banners/123/456"><a href="https://x.com/i/connect_people?user_id=999">Show more</a>'),'123');
});
test('X profile ID falls back to connect_people when meta is missing or lacks banner ID',()=>{
 const link='<a href="https://x.com/i/connect_people?user_id=4398626122">Show more</a>';
 assert.equal(getID(link),'4398626122');
 assert.equal(getID('<meta name="twitter:image" content="https://pbs.twimg.com/profile_images/no-banner.jpg">'+link),'4398626122');
 assert.equal(getID('<a href="/i/connect_people?user_id=4398626122">Show more</a>'),'4398626122');
});
test('X profile ID stays undefined without either numeric source',()=>{
 assert.equal(getID('<meta name="twitter:image" content="missing">'),undefined);
 assert.equal(getID('<a href="/i/connect_people?user_id=none">Show more</a>'),undefined);
});
test('upstream workURL guard excludes individual status pages while preserving profile/media, home and list paths',()=>{
 const setup=source.match(/ADAPTER\.addSetup\(\{[\s\S]*?name: "Twitter \| X",[\s\S]*?workURLs:\s*\[\s*([\s\S]*?)\s*\],/);
 assert.ok(setup);
 const regex=vm.runInNewContext(setup[1]);
 for(const url of ['https://x.com/OpenAI','https://x.com/OpenAI/media','https://x.com/home','https://x.com/i/lists/123']) assert.equal(regex.test(url),true,url);
 for(const url of ['https://x.com/OpenAI/status/123','https://x.com/explore','https://x.com/notifications','https://x.com/messages','https://x.com/search?q=abc']) assert.equal(regex.test(url),false,url);
});
