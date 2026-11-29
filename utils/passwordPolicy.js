// Password rules for register and reset. The site was wiped through an admin account whose
// password was 123456, so short and well-known passwords are refused outright.
const COMMON = [
  '123456', '12345678', '123456789', '1234567890', '1234567', '12345', '111111', '000000', '123123', '654321',
  '11111111', '00000000', '88888888', '66666666', '12341234', '87654321', '112233', '123321',
  'password', 'password1', 'password123', 'matkhau', 'matkhau123', 'abc123', 'abcd1234', 'qwerty', 'qwerty123',
  'admin', 'admin123', 'iloveyou', 'ueh123', 'ueh12345', 'choueh', 'choueh123', 'sinhvien', 'sinhvien123'
];
const MIN_LENGTH = 8;

// Returns an error message, or null when the password is acceptable.
function checkPassword(password, { email, studentId } = {}) {
  if (typeof password !== 'string' || password.length < MIN_LENGTH) return `Mật khẩu phải có ít nhất ${MIN_LENGTH} ký tự`;
  const lower = password.toLowerCase();
  if (COMMON.includes(lower)) return 'Mật khẩu này quá phổ biến, hãy chọn mật khẩu khác';
  if (studentId && lower.includes(String(studentId).toLowerCase())) return 'Mật khẩu không được chứa MSSV';
  const local = String(email || '').split('@')[0].toLowerCase();
  if (local.length >= 4 && lower.includes(local)) return 'Mật khẩu không được chứa tên email';
  return null;
}

module.exports = { checkPassword, COMMON, MIN_LENGTH };
