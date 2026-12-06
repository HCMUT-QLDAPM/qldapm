// Development-only demo data: students, applications, room assignments, transfers,
// one-stop requests, announcements, room inspections, notifications and audit trail.
// Every demo account uses an @demo.local email so the data can be removed again.
//
//   npm run db:seed-demo          create demo data (skipped if it already exists)
//   npm run db:seed-demo:reset    remove previous demo data, then create it again
//   npm run db:clean-demo         remove all demo data
//
// Rows mirror what the API routes write (same statuses, notification texts and audit
// actions), with timestamps spread over the past weeks so dashboards have history.
import { ensureDatabase, query, passwordHash } from '../backend/db/index.js';

const DOMAIN = 'demo.local';
const DEMO_EMAILS = `%@${DOMAIN}`;
const PASSWORD = 'Demo123456';

const HOUR = 36e5;
const NOW = Date.now();
const ago = (days, hours = 0) => new Date(NOW - (days * 24 + hours) * HOUR).toISOString();
const later = (iso, hours) => new Date(Date.parse(iso) + hours * HOUR).toISOString();
const dayLabel = days => new Date(NOW + days * 24 * HOUR).toLocaleDateString('vi-VN');
const latest = (...isos) => isos.filter(Boolean).sort().at(-1);
const byTime = (a, b) => a.at.localeCompare(b.at);

const STAFF = [
  ['quanly', 'Phạm Minh Khoa'],
  ['kythuat', 'Lê Văn Bảo']
];
const STUDENTS = [
  ['sv01', 'Nguyễn Văn An', 32], ['sv02', 'Trần Thị Bích Ngọc', 31], ['sv03', 'Lê Hoàng Phúc', 30],
  ['sv04', 'Phạm Thị Thu Hà', 28], ['sv05', 'Võ Minh Quân', 22], ['sv06', 'Đặng Thị Mai Anh', 25],
  ['sv07', 'Bùi Quốc Huy', 14], ['sv08', 'Huỳnh Thị Kim Ngân', 10], ['sv09', 'Ngô Thanh Tùng', 6],
  ['sv10', 'Đỗ Thị Hải Yến', 4], ['sv11', 'Trương Gia Bảo', 2], ['sv12', 'Lý Thị Ngọc Trâm', 12],
  ['sv13', 'Phan Đức Thịnh', 15], ['sv14', 'Mai Thị Lan Chi', 40], ['sv15', 'Hồ Tấn Lộc', 1]
];

// [code, building, floor, capacity, active]
const ROOMS = [
  ['AG103', 'AG', 1, 4, true], ['AG201', 'AG', 2, 6, true], ['AG202', 'AG', 2, 6, true],
  ['AH203', 'AH', 2, 8, true], ['AH301', 'AH', 3, 6, true],
  ['BA101', 'BA', 1, 4, true], ['BA102', 'BA', 1, 4, true], ['BA201', 'BA', 2, 6, false]
];

// room = room assigned on approval. sv06 later transfers AG202 → AG201; sv14 checked out.
const APPLICATIONS = [
  { sv: 'sv01', status: 'approved', at: ago(20), decided: ago(19), room: 'BA101', preferred: 'BA101',
    note: 'Sinh viên năm 2 khoa Kỹ thuật Hóa học, quê Quảng Ngãi.', review: 'Đủ điều kiện, xếp phòng BA101.' },
  { sv: 'sv02', status: 'approved', at: ago(19), decided: ago(18), room: 'BA101',
    note: 'Tân sinh viên khoa Khoa học và Kỹ thuật Máy tính, quê Bình Định.', review: 'Ưu tiên tân sinh viên, xếp phòng BA101.' },
  { sv: 'sv03', status: 'approved', at: ago(18), decided: ago(17), room: 'BA101', preferred: 'BA101',
    note: 'Sinh viên năm 3 khoa Cơ khí, gia đình thuộc hộ cận nghèo.', review: 'Diện ưu tiên hoàn cảnh khó khăn, xếp phòng BA101.' },
  { sv: 'sv04', status: 'approved', at: ago(16), decided: ago(15), room: 'BA101',
    note: 'Sinh viên năm 2 khoa Quản lý Công nghiệp, quê Nghệ An.', review: 'Đủ điều kiện, xếp phòng BA101.' },
  { sv: 'sv06', status: 'approved', at: ago(14), decided: ago(13), room: 'AG202', preferred: 'AG202',
    note: 'Sinh viên năm 3 khoa Công nghệ Vật liệu, quê Tiền Giang.', review: 'Đủ điều kiện, xếp phòng AG202.' },
  { sv: 'sv05', status: 'approved', at: ago(9), decided: ago(8), room: 'AG201', preferred: 'AG201',
    note: 'Sinh viên năm 4 khoa Điện – Điện tử, đang làm đồ án tốt nghiệp.', review: 'Đủ điều kiện, xếp phòng AG201.' },
  { sv: 'sv07', status: 'approved', at: ago(6), decided: ago(5), room: 'AH203',
    note: 'Tân sinh viên khoa Kỹ thuật Xây dựng, quê Gia Lai.', review: 'Ưu tiên tân sinh viên, xếp phòng AH203.' },
  { sv: 'sv08', status: 'approved', at: ago(4), decided: ago(3), room: 'AG103', preferred: 'AG103',
    note: 'Sinh viên năm 2 khoa Môi trường và Tài nguyên, quê Cà Mau.', review: 'Đủ điều kiện, xếp phòng AG103.' },
  { sv: 'sv09', status: 'pending', at: ago(2), preferred: 'AH301',
    note: 'Tân sinh viên khoa Kỹ thuật Giao thông, quê Đắk Lắk, chưa có người thân ở TP.HCM.' },
  { sv: 'sv10', status: 'pending', at: ago(1),
    note: 'Sinh viên năm 2 khoa Khoa học Ứng dụng, hiện ở trọ xa trường.' },
  { sv: 'sv11', status: 'pending', at: ago(0, 5), preferred: 'BA102',
    note: 'Tân sinh viên khoa Khoa học và Kỹ thuật Máy tính, xin ở cùng bạn cùng lớp.' },
  { sv: 'sv12', status: 'rejected', at: ago(8), decided: ago(7),
    note: 'Sinh viên năm 3, gia đình ở TP. Thủ Đức.', review: 'Hộ khẩu tại TP.HCM, không thuộc diện ưu tiên đợt này.' },
  { sv: 'sv13', status: 'closed', withdrawn: true, at: ago(10), decided: ago(9), preferred: 'AH301',
    note: 'Sinh viên năm 2 khoa Kỹ thuật Hóa học.' },
  { sv: 'sv14', status: 'closed', at: ago(28), decided: ago(27), closed: ago(5), room: 'AG202',
    note: 'Sinh viên năm 4 khoa Kỹ thuật Địa chất và Dầu khí.', review: 'Đủ điều kiện, xếp phòng AG202.' }
].sort(byTime);

const HOUSING_CHANGES = [
  { sv: 'sv14', kind: 'checkout', status: 'approved', at: ago(7), decided: ago(5),
    reason: 'Em đã hoàn thành chương trình học và chuyển về quê làm việc.', review: 'Đã kiểm tra phòng và nhận lại chìa khóa.' },
  { sv: 'sv02', kind: 'transfer', target: 'AG202', status: 'rejected', at: ago(6), decided: ago(4),
    reason: 'Phòng hiện tại đông người, em muốn chuyển sang phòng rộng hơn để tiện học.',
    review: 'Phòng AG202 đang giữ cho tân sinh viên, vui lòng đăng ký lại đợt sau.' },
  { sv: 'sv06', kind: 'transfer', target: 'AG201', status: 'approved', at: ago(5), decided: ago(3),
    reason: 'Em muốn chuyển sang phòng có bạn cùng lớp để tiện học nhóm.', review: 'Đồng ý, phòng AG201 còn giường trống.' },
  { sv: 'sv05', kind: 'transfer', target: 'AH301', status: 'pending', at: ago(1),
    reason: 'Em muốn chuyển sang tòa AH gần nhà xe để tiện đi thực tập buổi sáng.' },
  { sv: 'sv07', kind: 'checkout', status: 'pending', at: ago(0, 8),
    reason: 'Từ tháng sau em chuyển sang ở cùng người thân tại quận 10.' }
].sort(byTime);

// handled = when staff moved the request to its current status.
const REQUESTS = [
  { sv: 'sv03', category: 'maintenance', priority: 'high', title: 'Quạt trần phòng kêu to, rung lắc',
    description: 'Quạt trần phòng BA101 khi bật số lớn bị rung lắc mạnh và kêu to, sợ không an toàn.',
    status: 'resolved', staff: 'kythuat', at: ago(16), handled: ago(14),
    resolution: 'Đã siết lại ốc treo và thay bạc đạn quạt, quạt chạy êm.',
    feedback: [2, 'Sửa xong nhưng hai ngày sau mới có người đến.'] },
  { sv: 'sv01', category: 'maintenance', priority: 'high', title: 'Bóng đèn phòng BA101 bị cháy',
    description: 'Bóng đèn chính trong phòng bị cháy từ tối qua, phòng rất tối không học bài được.',
    status: 'resolved', staff: 'kythuat', at: ago(13), handled: ago(12),
    resolution: 'Đã thay bóng đèn LED mới, kiểm tra công tắc hoạt động bình thường.',
    feedback: [5, 'Xử lý rất nhanh, cảm ơn tổ kỹ thuật!'],
    messages: [['kythuat', ago(12, 20), 'Chiều nay 15h tổ kỹ thuật qua thay, bạn có ở phòng không?'],
      ['sv01', ago(12, 19), 'Dạ em có ở phòng ạ, em cảm ơn.']] },
  { sv: 'sv02', category: 'cleaning', priority: 'normal', title: 'Vệ sinh hành lang tầng 1 tòa BA',
    description: 'Hành lang tầng 1 tòa BA có nhiều rác và nước đọng sau mưa, mong được dọn dẹp.',
    status: 'resolved', staff: 'quanly', at: ago(11), handled: ago(10),
    resolution: 'Tổ vệ sinh đã dọn rác và lau khô hành lang tầng 1.', feedback: [4, 'Sạch sẽ hơn nhiều.'] },
  { sv: 'sv04', category: 'residence_certificate', priority: 'normal', title: 'Xin giấy xác nhận nội trú để làm hồ sơ vay vốn',
    description: 'Em cần giấy xác nhận đang ở ký túc xá để nộp hồ sơ vay vốn sinh viên tại ngân hàng chính sách.',
    status: 'resolved', staff: 'quanly', at: ago(9), handled: ago(8),
    resolution: 'Đã ký giấy xác nhận, sinh viên nhận tại văn phòng Ban quản lý trong giờ hành chính.',
    feedback: [5, 'Thủ tục nhanh gọn.'] },
  { sv: 'sv06', category: 'late_return', priority: 'normal', title: 'Đăng ký về trễ do đi thực tập',
    description: 'Em thực tập tại công ty ở quận 7, tuần này có 3 buổi về sau 23h. Em xin đăng ký về trễ.',
    status: 'resolved', staff: 'quanly', at: ago(6), handled: ago(5),
    resolution: 'Đã duyệt về trễ 3 buổi trong tuần và báo cho bảo vệ cổng.', feedback: [3, 'Được duyệt nhưng hơi lâu.'] },
  { sv: 'sv03', category: 'maintenance', priority: 'normal', title: 'Vòi nước nhà vệ sinh bị rò rỉ',
    description: 'Vòi nước lavabo trong nhà vệ sinh phòng BA101 bị rò rỉ liên tục, nước chảy cả đêm.',
    status: 'in_progress', staff: 'kythuat', at: ago(4), handled: ago(3, 21),
    messages: [['kythuat', ago(3, 20), 'Đã ghi nhận, đang chờ vật tư thay vòi mới, dự kiến 2 ngày.'],
      ['sv03', ago(3, 10), 'Dạ em cảm ơn, tạm thời em khóa van nước ạ.'],
      ['kythuat', ago(2), 'Vật tư đã về, sáng mai tổ kỹ thuật qua thay.']] },
  { sv: 'sv07', category: 'semester_payment', priority: 'normal', title: 'Xin gia hạn đóng phí nội trú',
    description: 'Gia đình em đang gặp khó khăn, em xin gia hạn đóng phí nội trú học kỳ này thêm 2 tuần.',
    status: 'in_progress', staff: 'quanly', at: ago(3), handled: ago(2, 23),
    messages: [['quanly', ago(2, 22), 'Bạn vui lòng bổ sung đơn xin gia hạn có xác nhận của địa phương.'],
      ['sv07', ago(2, 5), 'Dạ em sẽ gửi bản scan trong hôm nay ạ.'],
      ['quanly', ago(1), 'Đã nhận đơn, đang trình lãnh đạo duyệt.']] },
  { sv: 'sv05', category: 'resident_card', priority: 'low', title: 'Cấp lại thẻ nội trú bị mất',
    description: 'Em làm mất thẻ nội trú khi đi xe buýt, xin được cấp lại thẻ mới.',
    status: 'open', at: ago(2) },
  { sv: 'sv01', category: 'security', priority: 'high', title: 'Phát hiện người lạ vào tòa BA lúc khuya',
    description: 'Khoảng 23h30 tối qua có người lạ không đeo thẻ đi lên tầng 1 tòa BA, nhờ Ban quản lý kiểm tra camera.',
    status: 'in_progress', staff: 'quanly', at: ago(1, 10), handled: ago(1, 4),
    messages: [['quanly', ago(1, 2), 'Đã chuyển thông tin cho đội bảo vệ, đang trích xuất camera hành lang.']] },
  { sv: 'sv08', category: 'equipment_move', priority: 'low', title: 'Xin mang thêm kệ sách vào phòng',
    description: 'Em muốn mang thêm 1 kệ sách nhỏ (60x30 cm) vào phòng AG103, xin phép Ban quản lý.',
    status: 'open', at: ago(1) },
  { sv: 'sv09', category: 'other', priority: 'low', title: 'Hỏi lịch xét duyệt hồ sơ đợt 2',
    description: 'Em đã nộp hồ sơ đăng ký phòng, cho em hỏi khi nào có kết quả xét duyệt đợt 2 ạ?',
    status: 'open', at: ago(0, 18) },
  { sv: 'sv07', category: 'cleaning', priority: 'normal', title: 'Thu gom rác tồn đọng tầng 2 tòa AH',
    description: 'Thùng rác tầng 2 tòa AH đầy 2 ngày chưa được thu gom, bắt đầu có mùi.',
    status: 'open', at: ago(0, 6) }
].sort(byTime);

const ANNOUNCEMENTS = [
  { title: 'Đăng ký phòng ở đợt 1 năm học 2026–2027 (đã kết thúc)', audience: 'all', status: 'archived', at: ago(25),
    body: 'Đợt đăng ký 1 đã kết thúc. Kết quả xét duyệt được cập nhật trong mục Hồ sơ của từng sinh viên.' },
  { title: 'Hướng dẫn sử dụng phiếu kiểm tra tình trạng phòng', audience: 'all', at: ago(10),
    body: 'Sinh viên mới nhận phòng vui lòng vào mục Kiểm tra phòng, đánh dấu tình trạng khóa cửa, điện, quạt, nội thất và nhà vệ sinh trong vòng 3 ngày để Ban quản lý kịp xử lý hư hỏng.' },
  { title: 'Lịch đóng phí nội trú học kỳ 2 năm học 2026–2027', audience: 'all', pinned: true, at: ago(5),
    body: `Sinh viên nội trú đóng phí học kỳ 2 từ ngày ${dayLabel(7)} đến ngày ${dayLabel(21)} tại văn phòng Ban quản lý. Sinh viên có hoàn cảnh khó khăn có thể gửi yêu cầu Một cửa "Hỗ trợ phí học kỳ" để được xem xét gia hạn.` },
  { title: 'Tòa AG: tổng vệ sinh phòng ở định kỳ', audience: 'building', building: 'AG', at: ago(4),
    body: 'Ban quản lý kiểm tra vệ sinh phòng ở tòa AG vào cuối tuần này. Các phòng đạt loại tốt được cộng điểm rèn luyện.' },
  { title: 'Bảo trì hệ thống điện toàn khu', audience: 'all', at: ago(2), expires: later(new Date(NOW).toISOString(), 6 * 24),
    body: `Từ 7h00 đến 11h00 ngày ${dayLabel(5)}, khu A tạm ngắt điện để bảo trì trạm biến áp. Sinh viên vui lòng sạc đầy thiết bị và rút phích cắm các thiết bị điện trước giờ bảo trì.` },
  { title: 'Tòa BA: tạm ngưng cấp nước sáng thứ Bảy', audience: 'building', building: 'BA', at: ago(1), expires: later(new Date(NOW).toISOString(), 6 * 24),
    body: 'Tòa BA tạm ngưng cấp nước từ 8h00 đến 12h00 sáng thứ Bảy tuần này để vệ sinh bồn chứa. Sinh viên chủ động trữ nước sinh hoạt.' }
].sort(byTime);

// [student, room, [door, lighting, fan, furniture, bathroom], note, at]
const INSPECTIONS = [
  ['sv14', 'AG202', ['ok', 'ok', 'ok', 'ok', 'ok'], 'Phòng sạch, thiết bị đầy đủ.', ago(26)],
  ['sv01', 'BA101', ['ok', 'ok', 'ok', 'ok', 'ok'], 'Phòng sạch sẽ, đầy đủ thiết bị, đã nhận chìa khóa.', ago(18)],
  ['sv03', 'BA101', ['ok', 'ok', 'issue', 'ok', 'issue'], 'Quạt trần rung lắc khi bật số lớn, vòi lavabo hơi rỉ nước.', ago(16, 6)],
  ['sv06', 'AG202', ['ok', 'ok', 'ok', 'issue', 'ok'], 'Tủ quần áo bị gãy một bản lề.', ago(12, 18)],
  ['sv05', 'AG201', ['ok', 'issue', 'ok', 'ok', 'ok'], 'Đèn nhà vệ sinh chập chờn.', ago(7)],
  ['sv07', 'AH203', ['ok', 'ok', 'ok', 'unchecked', 'ok'], 'Chưa kiểm tra kỹ nội thất, sẽ cập nhật sau.', ago(4)],
  ['sv06', 'AG201', ['ok', 'ok', 'ok', 'ok', 'ok'], 'Đã chuyển sang phòng mới, mọi thứ ổn.', ago(2, 20)],
  ['sv08', 'AG103', ['issue', 'ok', 'ok', 'ok', 'ok'], 'Ổ khóa cửa phòng khó mở, phải xoay nhiều lần.', ago(2)]
];

// Multi-row INSERT; every row object must have the same keys.
async function insert(table, rows, returning = 'id', conflict = '') {
  if (!rows.length) return [];
  const cols = Object.keys(rows[0]);
  const params = [];
  const values = rows.map(row => `(${cols.map(col => {
    params.push(row[col] ?? null);
    return `$${params.length}`;
  }).join(',')})`);
  return query(`INSERT INTO ${table}(${cols.join(',')}) VALUES ${values.join(',')} ${conflict} RETURNING ${returning}`, params);
}

async function demoUserCount() {
  const [{ n }] = await query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', [DEMO_EMAILS]);
  return n;
}

async function clean() {
  const ids = (await query('SELECT id FROM users WHERE email LIKE $1', [DEMO_EMAILS])).map(u => Number(u.id));
  const roomCodes = ROOMS.map(r => r[0]);
  if (ids.length) {
    // Rows that belong to real users but point at a demo staff account are kept and
    // handed to a real staff member (NOT NULL columns) or unlinked (nullable columns).
    const [fallback] = await query(`SELECT id FROM users WHERE role='staff' AND email NOT LIKE $1 ORDER BY id LIMIT 1`, [DEMO_EMAILS]);
    const of = table => `(SELECT id FROM ${table} WHERE student_id = ANY($1::int[]))`;
    const statements = [
      `DELETE FROM notifications WHERE user_id = ANY($1::int[])
        OR (target_type='applications' AND target_id IN ${of('applications')})
        OR (target_type='requests' AND target_id IN ${of('requests')})
        OR (target_type='housing_changes' AND target_id IN ${of('housing_changes')})`,
      `DELETE FROM audit_events WHERE actor_id = ANY($1::int[])
        OR (entity='applications' AND entity_id IN ${of('applications')})
        OR (entity='requests' AND entity_id IN ${of('requests')})
        OR (entity='housing_changes' AND entity_id IN ${of('housing_changes')})
        OR (entity='room_inspections' AND entity_id IN ${of('room_inspections')})`,
      `DELETE FROM service_feedback WHERE student_id = ANY($1::int[]) OR request_id IN ${of('requests')}`,
      `DELETE FROM request_messages WHERE author_id = ANY($1::int[]) OR request_id IN ${of('requests')}`,
      `DELETE FROM requests WHERE student_id = ANY($1::int[])`,
      `UPDATE requests SET assigned_to=NULL WHERE assigned_to = ANY($1::int[])`,
      `UPDATE requests SET updated_by=NULL WHERE updated_by = ANY($1::int[])`,
      `DELETE FROM room_inspections WHERE student_id = ANY($1::int[])`,
      `DELETE FROM allocation_transfers WHERE student_id = ANY($1::int[])`,
      `DELETE FROM housing_changes WHERE student_id = ANY($1::int[])`,
      `UPDATE housing_changes SET reviewed_by=NULL WHERE reviewed_by = ANY($1::int[])`,
      `DELETE FROM allocation_history WHERE student_id = ANY($1::int[])`,
      `WITH removed AS (DELETE FROM allocations WHERE student_id = ANY($1::int[]) RETURNING room_id),
        released AS (SELECT room_id, count(*)::int AS n FROM removed GROUP BY room_id)
        UPDATE rooms r SET occupied = GREATEST(r.occupied - released.n, 0) FROM released WHERE r.id = released.room_id`,
      `DELETE FROM applications WHERE student_id = ANY($1::int[])`,
      `UPDATE applications SET reviewer_id=NULL WHERE reviewer_id = ANY($1::int[])`,
      `DELETE FROM announcements WHERE created_by = ANY($1::int[])`
    ];
    for (const statement of statements) await query(statement, [ids]);
    for (const [table, column] of [['allocations', 'assigned_by'], ['allocation_history', 'checked_out_by'],
      ['allocation_transfers', 'handled_by'], ['pm_evidence', 'created_by'], ['pm_evidence_files', 'uploaded_by']]) {
      const [{ n }] = await query(`SELECT count(*)::int AS n FROM ${table} WHERE ${column} = ANY($1::int[])`, [ids]);
      if (!n) continue;
      if (!fallback) throw new Error(`${table}.${column} references a demo staff account and no real staff exists to take it over.`);
      await query(`UPDATE ${table} SET ${column}=$2 WHERE ${column} = ANY($1::int[])`, [ids, fallback.id]);
    }
    await query('DELETE FROM users WHERE id = ANY($1::int[])', [ids]);
  }
  await query('DELETE FROM login_attempts WHERE email LIKE $1', [DEMO_EMAILS]);
  // Demo rooms go only when nothing references them any more.
  const rooms = await query(`DELETE FROM rooms r WHERE r.code = ANY($1::text[]) AND r.occupied=0
    AND NOT EXISTS (SELECT 1 FROM allocations WHERE room_id=r.id)
    AND NOT EXISTS (SELECT 1 FROM applications WHERE preferred_room_id=r.id)
    AND NOT EXISTS (SELECT 1 FROM housing_changes WHERE target_room_id=r.id)
    AND NOT EXISTS (SELECT 1 FROM room_inspections WHERE room_id=r.id)
    AND NOT EXISTS (SELECT 1 FROM allocation_history WHERE room_id=r.id)
    AND NOT EXISTS (SELECT 1 FROM allocation_transfers WHERE from_room_id=r.id OR to_room_id=r.id)
    RETURNING r.code`, [roomCodes]);
  return { users: ids.length, rooms: rooms.map(r => r.code) };
}

async function seed() {
  const notifications = [];
  const audits = [];
  const notify = (userId, title, body, targetType, targetId, at) => notifications.push({
    user_id: userId, title, body, target_type: targetType, target_id: targetId, created_at: at,
    read_at: Date.parse(at) < NOW - 48 * HOUR ? later(at, 2) : null
  });
  const audit = (actorId, action, entity, entityId, summary, at) => audits.push({
    actor_id: actorId, action, entity, entity_id: entityId, summary, created_at: at
  });

  // Rooms. An existing room with the same code is reused, not overwritten.
  const createdRooms = await insert('rooms', ROOMS.map(([code, building, floor, capacity, active]) =>
    ({ code, building, floor, capacity, active, created_at: ago(45) })), 'id,code,capacity', 'ON CONFLICT (code) DO NOTHING');
  const room = Object.fromEntries((await query('SELECT id,code FROM rooms WHERE code = ANY($1::text[])',
    [ROOMS.map(r => r[0])])).map(r => [r.code, Number(r.id)]));

  // Accounts.
  const accounts = [
    ...STAFF.map(([key, name]) => ({ key, name, role: 'staff', days: 60 })),
    ...STUDENTS.map(([key, name, days]) => ({ key, name, role: 'student', days }))
  ];
  const users = await insert('users', accounts.map(({ key, name, role, days }) => ({
    name, email: `${key}@${DOMAIN}`, password_hash: passwordHash(PASSWORD), role, created_at: ago(days)
  })), 'id,email');
  const uid = Object.fromEntries(users.map(u => [u.email.split('@')[0], Number(u.id)]));
  const manager = uid.quanly;
  for (const r of createdRooms) audit(manager, 'room_created', 'rooms', Number(r.id), `Thêm phòng ${r.code} (${r.capacity} giường)`, ago(45));

  // Applications.
  const apps = await insert('applications', APPLICATIONS.map(a => ({
    student_id: uid[a.sv], note: a.note, status: a.status,
    reviewer_id: a.review ? manager : null, review_note: a.review || '',
    preferred_room_id: a.preferred ? room[a.preferred] : null, withdrawn: a.withdrawn === true,
    created_at: a.at, updated_at: a.closed || a.decided || a.at
  })), 'id,student_id');
  const appId = Object.fromEntries(apps.map(a => [Number(a.student_id), Number(a.id)]));
  for (const a of APPLICATIONS) {
    const id = appId[uid[a.sv]];
    audit(uid[a.sv], 'application_submitted', 'applications', id, 'Gửi hồ sơ đăng ký nội trú', a.at);
    if (a.withdrawn) audit(uid[a.sv], 'application_withdrawn', 'applications', id, 'Sinh viên rút hồ sơ đăng ký nội trú', a.decided);
    else if (a.status === 'rejected') {
      audit(manager, 'application_rejected', 'applications', id, 'Từ chối hồ sơ đăng ký nội trú', a.decided);
      notify(uid[a.sv], 'Kết quả xét duyệt hồ sơ nội trú', 'Hồ sơ đăng ký nội trú chưa được chấp thuận. Vui lòng xem ghi chú xét duyệt.', 'applications', id, a.decided);
    } else if (a.room) {
      audit(manager, 'application_approved', 'applications', id, 'Duyệt hồ sơ và xếp phòng nội trú', a.decided);
      notify(uid[a.sv], 'Hồ sơ nội trú đã được duyệt', 'Bạn đã được xếp phòng ở. Vui lòng xem chi tiết phân phòng trong ứng dụng.', 'applications', id, a.decided);
    }
  }

  // Housing changes (transfer / checkout).
  const changes = await insert('housing_changes', HOUSING_CHANGES.map(c => ({
    student_id: uid[c.sv], kind: c.kind, target_room_id: c.target ? room[c.target] : null, reason: c.reason,
    status: c.status, review_note: c.review || '', reviewed_by: c.decided ? manager : null,
    created_at: c.at, updated_at: c.decided || c.at
  })), 'id,student_id');
  const changeId = Object.fromEntries(changes.map(c => [Number(c.student_id), Number(c.id)]));
  for (const c of HOUSING_CHANGES) {
    const id = changeId[uid[c.sv]];
    audit(uid[c.sv], 'housing_change_requested', 'housing_changes', id, `Gửi yêu cầu ${c.kind === 'transfer' ? 'chuyển phòng' : 'trả phòng'}`, c.at);
    if (c.status === 'pending') continue;
    const verb = c.status === 'approved' ? 'approve' : 'reject';
    audit(manager, `housing_change_${c.status}`, 'housing_changes', id, `${verb === 'approve' ? 'Duyệt' : 'Từ chối'} yêu cầu ${c.kind === 'transfer' ? 'chuyển phòng' : 'trả phòng'}`, c.decided);
    notify(uid[c.sv], 'Kết quả yêu cầu chuyển / trả phòng',
      `Yêu cầu ${c.kind === 'transfer' ? 'chuyển phòng' : 'trả phòng'} của bạn đã ${verb === 'approve' ? 'được chấp thuận' : 'bị từ chối'}.`,
      'housing_changes', id, c.decided);
  }

  // Current assignments; bed counters move in the same statement, like the API.
  const transfer = HOUSING_CHANGES.find(c => c.kind === 'transfer' && c.status === 'approved');
  const current = APPLICATIONS.filter(a => a.status === 'approved').map(a => a.sv === transfer.sv
    ? { student_id: uid[a.sv], room_id: room[transfer.target], assigned_by: manager, assigned_at: transfer.decided }
    : { student_id: uid[a.sv], room_id: room[a.room], assigned_by: manager, assigned_at: a.decided });
  await query(`WITH data AS (
      SELECT * FROM jsonb_to_recordset($1::jsonb) AS d(student_id int, room_id int, assigned_by int, assigned_at timestamptz)
    ), added AS (
      INSERT INTO allocations(student_id,room_id,assigned_by,assigned_at)
      SELECT student_id,room_id,assigned_by,assigned_at FROM data RETURNING room_id
    ), counted AS (SELECT room_id, count(*)::int AS n FROM added GROUP BY room_id)
    UPDATE rooms r SET occupied = r.occupied + counted.n FROM counted WHERE r.id = counted.room_id`,
  [JSON.stringify(current)]);
  const from = APPLICATIONS.find(a => a.sv === transfer.sv);
  await insert('allocation_transfers', [{
    student_id: uid[transfer.sv], from_room_id: room[from.room], to_room_id: room[transfer.target],
    handled_by: manager, change_request_id: changeId[uid[transfer.sv]], transferred_at: transfer.decided
  }]);
  const leaver = APPLICATIONS.find(a => a.closed);
  await insert('allocation_history', [{
    student_id: uid[leaver.sv], room_id: room[leaver.room], assigned_at: leaver.decided,
    checked_out_at: leaver.closed, checked_out_by: manager
  }]);

  // One-stop requests, conversations and ratings.
  const staffIds = (await query(`SELECT id FROM users WHERE role='staff'`)).map(s => Number(s.id));
  const requests = await insert('requests', REQUESTS.map(r => ({
    student_id: uid[r.sv], category: r.category, priority: r.priority, title: r.title, description: r.description,
    status: r.status, assigned_to: r.staff ? uid[r.staff] : null, updated_by: r.staff ? uid[r.staff] : null,
    resolution_note: r.resolution || '', resolved_at: r.status === 'resolved' ? r.handled : null,
    created_at: r.at, updated_at: latest(r.at, r.handled, ...(r.messages || []).map(m => m[1]))
  })), 'id,title');
  const requestId = Object.fromEntries(requests.map(r => [r.title, Number(r.id)]));
  const messages = [];
  const feedback = [];
  const statusVi = { open: 'mới tiếp nhận', in_progress: 'đang xử lý', resolved: 'đã hoàn tất' };
  const prioVi = { low: 'thấp', normal: 'bình thường', high: 'khẩn' };
  const catVi = {
    maintenance: 'sửa chữa', cleaning: 'vệ sinh', other: 'hỗ trợ khác',
    residence_certificate: 'xác nhận nội trú', resident_card: 'cấp lại thẻ nội trú',
    late_return: 'về trễ / ra sớm', semester_payment: 'đóng phí học kỳ',
    equipment_move: 'mang thiết bị ra/vào', security: 'an ninh'
  };
  for (const r of REQUESTS) {
    const id = requestId[r.title];
    audit(uid[r.sv], 'request_submitted', 'requests', id, `Gửi yêu cầu ${catVi[r.category] || r.category}`, r.at);
    for (const staffId of staffIds) notify(staffId, 'Yêu cầu Một cửa mới', `${r.title.slice(0, 85)} · yêu cầu #${id}`, 'requests', id, r.at);
    if (r.handled) {
      audit(uid[r.staff], 'request_updated', 'requests', id, `Trạng thái: ${statusVi[r.status] || r.status}; ưu tiên: ${prioVi[r.priority] || r.priority}`, r.handled);
      notify(uid[r.sv], 'Cập nhật yêu cầu Một cửa', `Yêu cầu dịch vụ #${id} của bạn hiện ở trạng thái ${statusVi[r.status] || r.status}.`, 'requests', id, r.handled);
    }
    for (const [author, at, message] of r.messages || []) {
      messages.push({ request_id: id, author_id: uid[author], message, created_at: at });
      if (author !== r.sv) notify(uid[r.sv], 'Phản hồi mới từ Ban quản lý', `Cán bộ quản lý đã phản hồi yêu cầu #${id} của bạn.`, 'requests', id, at);
    }
    if (r.feedback) {
      const at = later(r.handled, 3);
      feedback.push({ request_id: id, student_id: uid[r.sv], rating: r.feedback[0], comment: r.feedback[1], created_at: at });
      audit(uid[r.sv], 'service_rated', 'requests', id, `Đánh giá dịch vụ ${r.feedback[0]}/5 sao`, at);
    }
  }
  await insert('request_messages', messages.sort((a, b) => a.created_at.localeCompare(b.created_at)));
  await insert('service_feedback', feedback.sort((a, b) => a.created_at.localeCompare(b.created_at)));

  // Announcements.
  const notices = await insert('announcements', ANNOUNCEMENTS.map(n => ({
    title: n.title, body: n.body, audience: n.audience, building: n.building || null, pinned: n.pinned === true,
    status: n.status || 'published', expires_at: n.expires || null, created_by: manager, created_at: n.at, updated_at: n.at
  })), 'id,title,status');
  for (const n of notices) {
    const at = ANNOUNCEMENTS.find(x => x.title === n.title).at;
    audit(manager, 'announcement_published', 'announcements', Number(n.id), `Đăng thông báo: ${n.title}`, at);
    if (n.status === 'archived') audit(manager, 'announcement_status_changed', 'announcements', Number(n.id), `Lưu trữ: ${n.title}`, later(at, 24 * 14));
  }

  // Room condition reports.
  const inspections = await insert('room_inspections', INSPECTIONS.map(([sv, code, states, note, at]) => ({
    student_id: uid[sv], room_id: room[code], door_state: states[0], lighting_state: states[1], fan_state: states[2],
    furniture_state: states[3], bathroom_state: states[4], note, created_at: at
  })), 'id');
  inspections.forEach(({ id }, i) => {
    const [sv, , states, , at] = INSPECTIONS[i];
    audit(uid[sv], 'room_inspection_recorded', 'room_inspections', Number(id),
      `Ghi phiếu kiểm tra phòng; ${states.filter(s => s === 'issue').length} hạng mục cần xử lý`, at);
  });

  // Oldest first, so id order matches time order in id-sorted lists.
  await insert('notifications', notifications.sort((a, b) => a.created_at.localeCompare(b.created_at)));
  await insert('audit_events', audits.sort((a, b) => a.created_at.localeCompare(b.created_at)));

  return {
    rooms: createdRooms.map(r => r.code), users: users.length, applications: apps.length, allocations: current.length,
    housing: changes.length, requests: requests.length, messages: messages.length, feedback: feedback.length,
    announcements: notices.length, inspections: inspections.length, notifications: notifications.length, audits: audits.length
  };
}

async function main() {
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed is for local/test databases only. Refusing to run in production.');
  }
  const args = process.argv.slice(2);
  await ensureDatabase();

  if (args.includes('--clean')) {
    const removed = await clean();
    console.log(`Đã xóa dữ liệu demo: ${removed.users} tài khoản, phòng: ${removed.rooms.join(', ') || 'không có'}.`);
    return;
  }
  if (await demoUserCount()) {
    if (!args.includes('--reset')) {
      console.log('Dữ liệu demo đã có sẵn, không tạo thêm. Dùng "npm run db:seed-demo:reset" để tạo lại từ đầu.');
      return;
    }
    await clean();
  }
  let result;
  try {
    result = await seed();
  } catch (error) {
    console.error('Seed thất bại, đang dọn phần đã tạo...');
    await clean().catch(cleanupError => console.error('Dọn dẹp lỗi:', cleanupError.message));
    throw error;
  }
  console.log(`Đã tạo dữ liệu demo:
  Phòng mới:        ${result.rooms.length ? result.rooms.join(', ') : '(dùng phòng đã có)'}
  Tài khoản:        ${result.users} (2 staff + ${result.users - 2} sinh viên)
  Hồ sơ đăng ký:    ${result.applications}, đang ở: ${result.allocations} sinh viên
  Chuyển/trả phòng: ${result.housing}
  Yêu cầu Một cửa:  ${result.requests} (${result.messages} tin nhắn, ${result.feedback} đánh giá)
  Bảng tin:         ${result.announcements}
  Phiếu kiểm tra:   ${result.inspections}
  Thông báo:        ${result.notifications}, nhật ký: ${result.audits}

Đăng nhập (mật khẩu chung: ${PASSWORD})
  Staff:  quanly@${DOMAIN}, kythuat@${DOMAIN}
  SV:     sv01@${DOMAIN} … sv15@${DOMAIN}
          sv01–sv08 đang ở (BA101 đầy) · sv09–sv11 chờ duyệt · sv12 bị từ chối
          sv13 đã rút hồ sơ · sv14 đã trả phòng · sv15 tài khoản mới`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
