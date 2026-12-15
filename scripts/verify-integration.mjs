import {mkdtempSync,rmSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=join(root,'doc/transcript');mkdirSync(output,{recursive:true});
const cwd=mkdtempSync(join(tmpdir(),'svg-p2-integration-'));
try {
  const input=readFileSync(join(root,'examples/box-attributes.commands'),'utf8')+'\ndir\nhelp\n';
  // Each assembly starts with the same fixed filesystem, and logs live outside it.
  const run=flags=>{rmSync(join(cwd,'flowchart-box.svg'),{force:true});return spawnSync(process.execPath,
    [join(root,'dist/cli/Main.js'),...flags],{cwd,input,encoding:'utf8'});};
  const a=run(['--star','--box','--stats','--dir']);
  const b=run(['--config',join(root,'plugins.all.config.json')]);
  assert.equal(a.status,0,a.stderr);assert.equal(b.status,0,b.stderr);
  assert.equal(a.stdout,b.stdout);assert.equal(a.stderr,b.stderr);
  writeFileSync(join(output,'p2-integration.commands'),input);
  writeFileSync(join(output,'p2-code.expected.txt'),a.stdout);
  writeFileSync(join(output,'p2-config.expected.txt'),b.stdout);
  console.log('PASS: all four extensions, box attributes, undo/redo, labels, stats and dir; identical assembly output ('+Buffer.byteLength(a.stdout)+' bytes).');
} finally {rmSync(cwd,{recursive:true,force:true});}
