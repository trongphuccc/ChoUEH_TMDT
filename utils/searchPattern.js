// Turns what a student types into a safe regex source that ignores missing Vietnamese accents
// ("giao trinh" finds "Giáo trình") and knows that a laptop listing is often titled by its model name.
// Letters typed WITH an accent stay exact, so "cà" does not match "ca".
const escapeRegex = require('./escapeRegex');

const VARIANTS = {
  a: 'aàáạảãâầấậẩẫăằắặẳẵ', e: 'eèéẹẻẽêềếệểễ', i: 'iìíịỉĩ', o: 'oòóọỏõôồốộổỗơờớợởỡ',
  u: 'uùúụủũưừứựửữ', y: 'yỳýỵỷỹ', d: 'dđ'
};
const SYNONYMS = {
  laptop: ['thinkpad', 'macbook', 'latitude', 'vivobook', 'inspiron', 'ideapad'],
  'may tinh bo tui': ['casio', 'vinacal'],
  'xe may': ['wave', 'vision', 'air blade'],
  sach: ['giao trinh', 'tai lieu']
};

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const loosen = (s) => escapeRegex(s).replace(/[aeiouyd]/gi, (c) => `[${VARIANTS[c.toLowerCase()]}]`);

module.exports = (value) => {
  const text = String(value).normalize('NFC').trim().replace(/\s+/g, ' ');
  return [text, ...(SYNONYMS[plain(text)] || [])].map(loosen).join('|');
};
