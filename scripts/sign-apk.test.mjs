import test from 'node:test';
import assert from 'node:assert/strict';
import { fingerprint, parseIdentity, checkSigned } from './sign-apk.mjs';

const a = 'a'.repeat(64), b = 'b'.repeat(64);
const badging = "package: name='app.printit.smoke' versionCode='1' versionName='1.0'";
const cert = hash => 'Signer #1 certificate SHA-256 digest: ' + hash;
test('normalizes a pinned fingerprint and rejects malformed values', () => {
  assert.equal(fingerprint(a.toUpperCase().match(/../g).join(':')), a);
  assert.throws(() => fingerprint('abcd'));
});
test('extracts exact package, version and signer', () => {
  assert.deepEqual(parseIdentity(badging, cert(a)), { package: 'app.printit.smoke', versionCode: '1', sha256: a });
});
test('rejects other package, missing and multiple signers', () => {
  assert.throws(() => parseIdentity(badging.replace('app.printit.smoke', 'other.app'), cert(a)));
  assert.throws(() => parseIdentity(badging, ''));
  assert.throws(() => parseIdentity(badging, cert(a) + '\n' + cert(b).replace('#1', '#2')));
});
test('accepts same APK identity with pinned signer only', () => {
  const before = parseIdentity(badging, cert(a)), after = parseIdentity(badging, cert(b));
  assert.doesNotThrow(() => checkSigned(before, after, b));
  assert.throws(() => checkSigned(before, after, a));
  assert.throws(() => checkSigned(before, { ...after, versionCode: '2' }, b));
});

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('CLI fixture: verifies before publish, refuses wrong signer and existing output', () => {
  const root = mkdtempSync(join(tmpdir(), 'print-it-sign-test-'));
  try {
    const sdk = join(root, 'build-tools', '36.0.0');
    mkdirSync(sdk, { recursive: true });
    const fake = (name, body) => writeFileSync(join(sdk, name), '#!/usr/bin/env node\n' + body, { mode: 0o700 });
    fake('aapt', `console.log(${JSON.stringify(badging)});`);
    fake('apksigner', `const fs=require('node:fs'),args=process.argv.slice(2);if(args[0]==='sign'){fs.writeFileSync(args[args.indexOf('--out')+1],${JSON.stringify(b)});}else if(args[0]==='verify'){console.log('Signer #1 certificate SHA-256 digest: '+fs.readFileSync(args.at(-1),'utf8'));}else process.exit(1);`);
    const input = join(root, 'input.apk'), output = join(root, 'output.apk'), store = join(root, 'store');
    writeFileSync(input, a); writeFileSync(store, 'fixture');
    const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('./sign-apk.mjs', import.meta.url)), ...args], { env: { ...process.env, ANDROID_HOME: root }, encoding: 'utf8' });
    const inspected = cli('inspect', input);
    assert.equal(inspected.status, 0, inspected.stderr);
    assert.equal(JSON.parse(inspected.stdout).sha256, a);
    assert.equal(cli('sign', input, output, store, 'test', a).status, 1);
    assert.equal(existsSync(output), false);
    assert.equal(readdirSync(root).some(name => name.startsWith('.print-it-sign-')), false);
    const signed = cli('sign', input, output, store, 'test', b);
    assert.equal(signed.status, 0, signed.stderr);
    assert.equal(readFileSync(output, 'utf8'), b);
    assert.equal(readFileSync(input, 'utf8'), a);
    assert.equal(cli('sign', input, output, store, 'test', b).status, 1);
    assert.equal(readFileSync(output, 'utf8'), b);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
