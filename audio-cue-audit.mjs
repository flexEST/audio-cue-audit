import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const name = x => typeof x === 'string' && x.trim() && x.trim() === x;
const ms = x => Number.isSafeInteger(x) && x >= 0;

export function audit(s) {
  if (!s || !ms(s.durationMs) || s.durationMs === 0 || !Array.isArray(s.cues)
    || !Array.isArray(s.required) || !Array.isArray(s.silence))
    throw Error('Expected positive durationMs and arrays: cues, required, silence');
  const interval = x => x && ms(x.startMs) && ms(x.endMs) && x.startMs < x.endMs;
  if (s.cues.some(x => !interval(x) || !name(x.name) || !name(x.track)))
    throw Error('Each cue needs a name, track, and increasing nonnegative integer timestamps');
  if (s.required.some(x => !name(x)) || new Set(s.required).size !== s.required.length)
    throw Error('Required cue names must be distinct nonempty strings');
  if (s.silence.some(x => !interval(x) || x.endMs > s.durationMs))
    throw Error('Silences must be increasing intervals within the show');
  const findings = [];
  const tracks = new Map();
  const counts = new Map();
  for (const [i, c] of s.cues.entries()) {
    const id = i+1;
    if (!tracks.has(c.track)) tracks.set(c.track, []);
    tracks.get(c.track).push({...c,id});
    if (c.endMs > s.durationMs) findings.push({type:'out-of-bounds', cue:id});
    else counts.set(c.name, (counts.get(c.name) || 0)+1);
    for (const [j, silence] of s.silence.entries()) {
      if (c.startMs < silence.endMs && silence.startMs < c.endMs)
        findings.push({type:'silence-violation',cue:id,silence:j+1});
    }
  }
  for (const n of s.required) {
    const count = counts.get(n) || 0;
    if (count !== 1) findings.push({type:count === 0 ? 'required-missing' : 'required-repeated', name:n, count});
  }
  for (const track of [...tracks.keys()].sort()) {
    const cues = tracks.get(track).sort((a,b) => a.startMs-b.startMs || a.id-b.id);
    let active = [];
    for (const c of cues) {
      active = active.filter(a => a.endMs > c.startMs);
      for (const a of active)
        findings.push({type:'track-overlap',track,cues:[a.id,c.id],startMs:c.startMs,endMs:Math.min(a.endMs,c.endMs)});
      active.push(c);
    }
  }
  return {durationMs:s.durationMs, cueCount:s.cues.length, tracks:[...tracks.keys()].sort(), findings};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') console.log('Usage: node audio-cue-audit.mjs SHEET.json');
  else try {
    if (args.length !== 1) throw Error('Usage: node audio-cue-audit.mjs SHEET.json');
    const result = audit(JSON.parse(readFileSync(args[0], 'utf8')));
    console.log(JSON.stringify(result,null,2));
    if (result.findings.length) process.exitCode = 1;
  } catch (e) {
    console.error('audio-cue-audit: '+e.message);
    process.exitCode = 2;
  }
}
