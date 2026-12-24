import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {renderInstallation} from '../installation.mjs';
const read = name => readFileSync(new URL('../../'+name,import.meta.url),'utf8');
test('the public editor carries the suite identity without branding operator-hosted editors',()=>{
 const input=read('index.html');
 const page=renderInstallation(input);
 assert.match(page,/href="story-review-small.svg"/);
 assert.match(read('learn.css'), /story-review\.svg/);
 assert.match(read('story-review.svg'),/Synthesis Story Review/);
 const custom=renderInstallation(input,{name:'Example Press',operator:'Editorial',logo:{file:'own.png'}});
 assert.ok(custom.includes('src="own.png"'));
 assert.ok(!custom.includes('story-review-small.svg') && !custom.includes('story-review-touch.png'));
 assert.match(read('learn.css'),/\.brand:has\(\.installation-brand\)\s*::before/);
});
