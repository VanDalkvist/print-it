#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, linkSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PACKAGE = 'app.printit.smoke';
export function fingerprint(value) {
  const result = value.replaceAll(':', '').toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(result)) throw new Error('Expected a SHA-256 certificate fingerprint');
  return result;
}
export function parseIdentity(badging, verification) {
  const match = /^package: name='([^']+)' versionCode='([0-9]+)'/m.exec(badging);
  if (!match || match[1] !== PACKAGE) throw new Error('Unexpected APK package or versionCode');
  const certs = [...verification.matchAll(/^Signer #\d+ certificate SHA-256 digest:\s*([a-fA-F0-9:]+)\s*$/gm)];
  if (certs.length !== 1) throw new Error('Expected exactly one APK signing certificate');
  return { package: match[1], versionCode: match[2], sha256: fingerprint(certs[0][1]) };
}
export function checkSigned(before, after, expected) {
  if (before.package !== after.package || before.versionCode !== after.versionCode)
    throw new Error('APK identity changed during signing');
  if (after.sha256 !== fingerprint(expected)) throw new Error('Signing certificate differs from pinned SHA-256');
}
function tool(name) {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (!sdk) throw new Error('Set ANDROID_HOME to the Android SDK with Build Tools 36.0.0');
  return join(sdk, 'build-tools', '36.0.0', name);
}
function run(name, args, interactive = false) {
  const result = spawnSync(tool(name), args, { encoding: 'utf8', stdio: interactive ? 'inherit' : ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(name + ' failed (exit ' + (result.status ?? 'unavailable') + ')');
  return result.stdout ?? '';
}
function inspect(file) {
  if (!statSync(file).isFile()) throw new Error('Expected an APK file');
  return parseIdentity(run('aapt', ['dump', 'badging', file]), run('apksigner', ['verify', '--print-certs', file]));
}
function main(args) {
  if (args.length === 2 && args[0] === 'inspect') {
    console.log(JSON.stringify(inspect(resolve(args[1])), null, 2));
    return;
  }
  if (args.length !== 6 || args[0] !== 'sign') throw new Error('Usage: sign-apk.mjs inspect <apk> | sign <input.apk> <output.apk> <keystore> <alias> <expected-sha256>');
  const [, inputName, outputName, storeName, alias, digest] = args;
  const expected = fingerprint(digest);
  const input = resolve(inputName), output = resolve(outputName), store = resolve(storeName);
  if (input === output || existsSync(output)) throw new Error('Output already exists; choose a new APK path');
  if (!statSync(store).isFile()) throw new Error('Existing signing keystore is required');
  const before = inspect(input);
  const temporary = mkdtempSync(join(dirname(output), '.print-it-sign-'));
  try {
    const candidate = join(temporary, 'signed.apk');
    const signArgs = ['sign', '--ks', store, '--ks-key-alias', alias];
    if (process.env.PRINT_IT_STORE_PASSWORD) signArgs.push('--ks-pass', 'env:PRINT_IT_STORE_PASSWORD');
    if (process.env.PRINT_IT_KEY_PASSWORD) signArgs.push('--key-pass', 'env:PRINT_IT_KEY_PASSWORD');
    run('apksigner', [...signArgs, '--out', candidate, input], true);
    const after = inspect(candidate);
    checkSigned(before, after, expected);
    // Same filesystem: publish only after verification, atomically, without overwriting.
    linkSync(candidate, output);
    console.log(JSON.stringify({ ...after, output }, null, 2));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error('APK signing: ' + error.message); process.exitCode = 1; }
}
