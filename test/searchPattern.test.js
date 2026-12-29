const test = require('node:test');
const assert = require('node:assert');
const searchPattern = require('../utils/searchPattern');
const hit = (q, s) => new RegExp(searchPattern(q), 'i').test(s);

test('missing accents still match, typed accents stay exact', () => {
  assert.ok(hit('giao trinh', 'Giáo trình Kinh tế vi mô'));
  assert.ok(hit('dien tu', 'Đồ ĐIỆN TỬ'));
  assert.ok(hit('giáo trình', 'Giáo trình'));
  assert.ok(!hit('cà', 'ca nô'));
});
test('laptop also finds model names; metacharacters stay literal', () => {
  assert.ok(hit('laptop', 'Lenovo ThinkPad T14'));
  assert.ok(hit('C++ (', 'Sách C++ (bản 2)'));
  assert.ok(!hit('a.c', 'abc'));
});
