// Incident response for the production database after the admin takeover.
//
//   node secure-accounts.js                                  -> report only: admins, weak passwords, new accounts
//   node secure-accounts.js --apply --admin <email|MSSV>     -> keep ONE admin (that account), demote every other
//                                                              admin, give every weak-password account a random
//                                                              password nobody knows (signs them out everywhere)
//   node secure-accounts.js --apply                          -> same, but leaves NO admin (until your account exists)
//   add --delete <email|MSSV|userId> (repeatable)            -> also delete that account, its listings and photos
//
// Reads MONGODB_URI and CLOUDINARY_* from .env, like the other scripts. Prints no password.
const crypto = require('crypto');
const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
require('dotenv').config();
const User = require('./models/User');
const Product = require('./models/Product');
const Message = require('./models/Message');

// Passwords that were published (123456 in seed.js / README) or that anyone would try first.
const WEAK = ['123456', '12345678', '123456789', '1234567890', '111111', '000000', 'password', 'password1', 'abc123', 'qwerty', '123123', 'admin123', 'ueh123', 'choueh'];
const DAY = 24 * 3600 * 1000;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const argValues = (flag) => process.argv.flatMap((a, i) => (a === flag && process.argv[i + 1] ? [process.argv[i + 1]] : []));
const findUser = (key) => User.findOne(mongoose.isValidObjectId(key)
  ? { _id: key }
  : { $or: [{ email: String(key).toLowerCase() }, { studentId: key }] }).select('+password');
const label = (u) => `${u.name} <${u.email}> MSSV ${u.studentId} [${u.role}] tạo ${u.createdAt?.toISOString().slice(0, 16).replace('T', ' ')}`;

// Same public_id parsing the app uses when it deletes a listing.
const publicIdOf = (url) => {
  const parts = String(url).split('/');
  const i = parts.indexOf('upload');
  return i === -1 ? null : parts.slice(i + 2).join('/').replace(/\.[^/.]+$/, '');
};

(async () => {
  const apply = process.argv.includes('--apply');
  const [adminKey] = argValues('--admin');
  const deleteKeys = argValues('--delete');
  if (!process.env.MONGODB_URI) {
    console.error('Thiếu MONGODB_URI (đặt trong .env).');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);

  const users = await User.find().select('+password').sort({ createdAt: 1 });
  console.log(`Tổng số tài khoản: ${users.length}, tổng số tin: ${await Product.countDocuments()}`);

  console.log('\nAdmin hiện tại:');
  users.filter((u) => u.role === 'admin').forEach((u) => console.log('  ' + label(u)));

  console.log('\nTài khoản tạo trong 3 ngày qua:');
  users.filter((u) => Date.now() - u.createdAt < 3 * DAY).forEach((u) => console.log('  ' + label(u)));

  const weak = [];
  for (const u of users) {
    for (const pw of WEAK) {
      if (await u.matchPassword(pw)) { weak.push(u); break; }
    }
  }
  console.log('\nTài khoản dùng mật khẩu phổ biến / đã bị công khai:');
  weak.forEach((u) => console.log('  ' + label(u)));
  if (!weak.length) console.log('  (không có)');

  if (!apply) {
    console.log('\nĐây là chạy thử. Thêm --apply --admin <email|MSSV> để khoá lại.');
    return mongoose.disconnect();
  }

  // Without --admin nobody stays admin (used when the owner's own account does not exist yet).
  const keeper = adminKey ? await findUser(adminKey) : null;
  if (adminKey && !keeper) throw new Error(`Không tìm thấy tài khoản ${adminKey}. Hãy đăng ký tài khoản của bạn trên web trước.`);
  if (keeper && weak.some((u) => u._id.equals(keeper._id))) throw new Error(`${keeper.email} đang dùng mật khẩu yếu: đổi mật khẩu mạnh trước khi đặt làm admin.`);

  for (const key of deleteKeys) {
    const u = await findUser(key);
    if (!u) { console.log(`  không tìm thấy ${key} để xoá`); continue; }
    if (keeper && u._id.equals(keeper._id)) throw new Error('Không xoá tài khoản admin được giữ lại.');
    const listings = await Product.find({ seller: u._id }).select('images').lean();
    for (const id of listings.flatMap((p) => p.images || []).filter((x) => String(x).includes('cloudinary.com')).map(publicIdOf).filter(Boolean)) {
      await cloudinary.uploader.destroy(id).catch((e) => console.log('  không xoá được ảnh', id, e.message));
    }
    await Product.deleteMany({ seller: u._id });
    await Message.deleteMany({ $or: [{ sender: u._id }, { receiver: u._id }] });
    await User.deleteOne({ _id: u._id });
    console.log(`  đã xoá ${label(u)} và ${listings.length} tin của tài khoản này`);
  }

  if (keeper && keeper.role !== 'admin') await User.updateOne({ _id: keeper._id }, { $set: { role: 'admin' } });
  const demoted = await User.updateMany({ role: 'admin', ...(keeper && { _id: { $ne: keeper._id } }) }, { $set: { role: 'user' } });
  console.log(keeper
    ? `\nAdmin duy nhất: ${keeper.email}. Đã hạ quyền ${demoted.modifiedCount} admin khác.`
    : `\nĐã hạ quyền ${demoted.modifiedCount} admin. Hiện KHÔNG còn admin nào; đăng ký tài khoản của bạn rồi chạy lại với --admin <email|MSSV>.`);

  let reset = 0;
  for (const u of weak) {
    if (deleteKeys.length && !(await User.exists({ _id: u._id }))) continue;
    reset++;
    u.password = crypto.randomBytes(24).toString('base64url'); // nobody knows it; pre-save hashes it and
    await u.save({ validateBeforeSave: false });                // sets passwordChangedAt, which signs the account out
  }
  console.log(`Đã đặt mật khẩu ngẫu nhiên (không ai biết) cho ${reset} tài khoản mật khẩu yếu; các phiên đăng nhập của chúng đã bị huỷ.`);
  await mongoose.disconnect();
})().catch((e) => { console.error('LỖI:', e.message); process.exit(1); });
