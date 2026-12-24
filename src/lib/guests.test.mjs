import assert from 'node:assert/strict';
import test from 'node:test';
import { guestUrl, normalizePhone, parseGuests, renderMessage } from './guests.ts';

test('nomor Indonesia dan luar negeri', () => {
  for (const raw of ['081234567890', '0812-3456-7890', '+62 812 3456 7890', '6281234567890', 81234567890, '+62 0812 3456 7890', '006281234567890']) {
    assert.equal(normalizePhone(raw), '6281234567890', String(raw));
  }
  assert.equal(normalizePhone('+65 9123 4567'), '6591234567');
  for (const raw of [null, '', 'abc', '0812', '0211234567', '081234567890/081234567891', '6.28123E+12', '6591234567']) {
    assert.equal(normalizePhone(raw), '', String(raw));
  }
});

test('kolom dikenali, nomor urut diabaikan, masalah dilaporkan', () => {
  const rows = [
    ['Daftar tamu', null, null],
    ['Nomor', 'Nama Tamu', 'No. HP'],
    [1, ' Budi  Santoso ', 81234567890],
    [2, 'Ani', '081234567890'],
    [3, 'Siti', '123'],
    [4, 'Rahma', null],
    [null, null, null],
    [5, 'Joko', '081298765432'],
  ];
  const result = parseGuests(rows, [{ name: 'Joko', phone: '6281298765432', opened: true }]);
  assert.deepEqual(result.guests, [
    { name: 'Budi Santoso', phone: '6281234567890', opened: false },
    { name: 'Joko', phone: '6281298765432', opened: true },
  ]);
  assert.deepEqual(result.problems, [
    'Ani: nomor sama dengan Budi Santoso',
    'Siti: nomor "123" tidak valid',
    'Rahma: nomor kosong',
  ]);
  assert.equal(parseGuests([['Nama', 'Nomor'], ['Ani', '081234567890']]).guests.length, 1);
  assert.equal(parseGuests([['Budi', '081234567890']]), null);
});

test('tautan tamu', () => {
  const cases = {
    'Budi Santoso': '/to=Budi+Santoso',
    'Dr. Siti': '/to=Dr.+Siti',
    'Dr. Siti, S.Pd.': '?to=Dr.+Siti%2C+S.Pd%2E',
    'Budi & Ani': '?to=Budi+%26+Ani',
    'Budi/Ani': '?to=Budi%2FAni',
    'Pak Haji (RT 05)': '?to=Pak+Haji+(RT+05%29',
  };
  for (const [name, tail] of Object.entries(cases)) {
    assert.equal(guestUrl('https://contoh.test/mop', name), `https://contoh.test/mop${tail}`);
  }
});

test('isi pesan', () => {
  assert.equal(renderMessage('{nama} {link} {lain}', { nama: '$& {link}', link: 'L' }), '$& {link} L {lain}');
});
