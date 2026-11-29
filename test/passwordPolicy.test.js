const test = require('node:test');
const assert = require('node:assert');
const { checkPassword } = require('../utils/passwordPolicy');

test('refuses short, common and identity-based passwords', () => {
  assert.match(checkPassword('1234567'), /ít nhất 8/);
  assert.match(checkPassword('123456'), /ít nhất 8/);
  assert.match(checkPassword('12345678'), /phổ biến/);
  assert.match(checkPassword('Password123'), /phổ biến/);
  assert.match(checkPassword('x31241023650', { studentId: '31241023650' }), /MSSV/);
  assert.strictEqual(checkPassword('phucho2024!', { email: 'phucho.31241023650@student.ueh.edu.vn' }), null);
  assert.match(checkPassword('anvan-2024', { email: 'anvan@student.ueh.edu.vn' }), /email/);
  assert.strictEqual(checkPassword(undefined) !== null, true);
});

test('accepts a reasonable password', () => {
  assert.strictEqual(checkPassword('kem-dau-xanh-42', { email: 'a.b@student.ueh.edu.vn', studentId: '31211020001' }), null);
});
