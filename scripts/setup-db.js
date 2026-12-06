import { ensureDatabase } from '../db/index.js';

try {
  await ensureDatabase();
  console.log('Đã khởi tạo schema Neon. Tài khoản quản trị và phòng mẫu (nếu bật) đã sẵn sàng.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
