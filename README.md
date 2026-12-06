# Audio Cue Audit

Check an audio show's cue sheet before rehearsal, without playing or uploading any audio. It reports cue collisions within a track, cues over deliberate silence, cues beyond the show's duration, and missing or repeated required cue names.

Requires Node.js 20 or newer. No dependencies.

```sh
node audio-cue-audit.mjs examples/rehearsal.json
node --test
```

The example has four findings: voice track overlap, a sting interrupting planned silence, an outro running beyond the program, and missing credits. These are intentional; its exit code is 1.

## Sheet format

See the example for a complete JSON sheet. Set a positive integer `durationMs`, an array of exact `required` cue names (each must appear once within the show), an array of all-track deliberate `silence` intervals, and a `cues` array. Each cue has `name`, `track`, `startMs`, and `endMs`. Start is included, end is excluded. Touching boundaries and mixing separate tracks are allowed. Undeclared silence is fine; gaps between cues are not errors. IDs in findings are one-based positions in the input arrays. It checks a sheet, not waveforms or audible sound.

The JSON report is deterministic for identical input. Exit 0 is clean, 1 means findings, and 2 means malformed input or a usage error. Reports go to stdout; errors go to stderr. Use small to moderate cue sheets; the report includes each individual overlapping pair.

MIT licensed.
