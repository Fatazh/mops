import assert from 'node:assert/strict';
import test from 'node:test';
import { isPublicKey, longDate, shortDate, timeRange, toWibInput, wibToIcs, wibToIso } from './admin.ts';

test('waktu WIB bolak-balik tanpa bergeser', () => {
  assert.equal(toWibInput('20270814T010000Z'), '2027-08-14T08:00');
  assert.equal(toWibInput('2027-08-14T01:00:00+00:00'), '2027-08-14T08:00');
  assert.equal(toWibInput(''), '');
  assert.equal(wibToIcs('2027-08-14T08:00'), '20270814T010000Z');
  assert.equal(wibToIcs('2027-08-14T05:00'), '20270813T220000Z');
  assert.equal(Date.parse(wibToIso('2027-08-14T08:00')), Date.UTC(2027, 7, 14, 1));
});

test('label sama dengan format undangan', () => {
  assert.equal(longDate('2027-08-14T00:30'), 'Sabtu, 14 Agustus 2027');
  assert.equal(shortDate('2027-08-14T08:00'), '14.08.27');
  assert.equal(timeRange('2027-08-14T08:00', '2027-08-14T10:00'), '08.00 – 10.00 WIB');
});

test('key rahasia tidak pernah dianggap publik', () => {
  const jwt = (role) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.x`;
  assert.equal(isPublicKey('sb_publishable_abc'), true);
  assert.equal(isPublicKey(jwt('anon')), true);
  assert.equal(isPublicKey(jwt('service_role')), false);
  assert.equal(isPublicKey('sb_secret_abc'), false);
  assert.equal(isPublicKey(''), false);
});
