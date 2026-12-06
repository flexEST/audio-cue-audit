import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const run = path => spawnSync(process.execPath,['audio-cue-audit.mjs',path],{encoding:'utf8'});
const check = (cues,required=[],silence=[]) => {
  const folder=mkdtempSync(join(tmpdir(),'cue-audit-'));
  try {
    const path=join(folder,'s.json');
    writeFileSync(path, JSON.stringify({durationMs:10,cues,required,silence}));
    return run(path);
  } finally {rmSync(folder,{recursive:true,force:true});}
};
const c = (startMs,endMs,track='main',name='cue') => ({startMs,endMs,track,name});
const types = r => JSON.parse(r.stdout).findings.map(x=>x.type);

test('rehearsal demo reports four deterministic findings', () => {
  const f=run('examples/rehearsal.json');
  assert.equal(f.status,1);
  assert.deepEqual(types(f),['silence-violation','out-of-bounds','required-missing','track-overlap']);
  assert.equal(run('examples/rehearsal.json').stdout,f.stdout);
});
test('touching intervals and concurrent separate tracks are valid', () => {
  const r=check([c(0,5,'a','intro'),c(5,10,'a'),c(0,10,'b')],['intro']);
  assert.equal(r.status,0);assert.deepEqual(types(r),[]);
});
test('planned silence is half-open and applies to all tracks', () => {
  const r=check([c(0,3,'a'),c(4,6,'b'),c(6,8,'c')],[],[{startMs:3,endMs:6}]);
  assert.deepEqual(JSON.parse(r.stdout).findings,[{type:'silence-violation',cue:2,silence:1}]);
});
test('nested conflicts include every overlapping pair and exact span', () => {
  const r=check([c(3,6),c(1,9),c(5,7)]);
  assert.deepEqual(JSON.parse(r.stdout).findings.map(x=>[x.cues,x.startMs,x.endMs]),
    [[[2,1],3,6],[[2,3],5,7],[[1,3],5,6]]);
});
test('required cues outside the show do not count', () => {
  assert.deepEqual(types(check([c(9,11)],['cue'])),['out-of-bounds','required-missing']);
});
test('required cues are marked repeated even across tracks', () => {
  assert.deepEqual(types(check([c(0,1,'a'),c(0,1,'b')],['cue'])),['required-repeated']);
});
test('invalid timestamps, repeated requirements and invalid silence fail with no report', () => {
  for (const r of [check([c(1,1)]),check([],['cue','cue']),check([],[],[{startMs:0,endMs:11}])]) {
    assert.equal(r.status,2);assert.equal(r.stdout,'');assert.match(r.stderr,/audio-cue-audit:/);
  }
});
