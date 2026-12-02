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
