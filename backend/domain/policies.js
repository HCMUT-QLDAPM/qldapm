import { fail, requiredText, safeId, optionalId, integer, oneOf, has,
  MAX_NOTES, CATEGORIES, PRIORITIES, REQUEST_STATES } from '../lib/validation.js';

// Data validation for real API routes. These functions are also unit-testable
// without opening a network connection or supplying a Neon database.
export function roomCreateFields(body) {
  return {
    code: requiredText(body.code, 'Mã phòng', 1, 20).toUpperCase(),
    building: requiredText(body.building, 'Tòa nhà', 1, 40),
    floor: integer(body.floor, 'Tầng', 0, 100),
    capacity: integer(body.capacity, 'Sức chứa', 1, 20)
  };
}

export function roomUpdateFields(body) {
  const capacity = integer(body.capacity, 'Sức chứa', 1, 20);
  if (typeof body.active !== 'boolean') fail(400, 'Trạng thái hoạt động phải là kiểu boolean (true/false).');
  return {
    capacity,
    active: body.active,
    building: has(body, 'building') ? requiredText(body.building, 'Tòa nhà', 1, 40) : null,
    floor: has(body, 'floor') ? integer(body.floor, 'Tầng', 0, 100) : null
  };
}

export function announcementFields(body, now = Date.now()) {
  const title = requiredText(body.title, 'Tiêu đề', 4, 120);
  const text = requiredText(body.body, 'Nội dung', 10, 3000);
  const audience = oneOf(body.audience, ['all', 'building'], 'Phạm vi thông báo');
  const building = audience === 'building' ? requiredText(body.building, 'Tòa nhà', 1, 40) : null;
  if (body.pinned !== undefined && typeof body.pinned !== 'boolean') fail(400, 'Tùy chọn ghim phải là kiểu boolean.');
  const pinned = body.pinned === true;
  const expiry = body.expires_at ? new Date(body.expires_at) : null;
  if (expiry && (Number.isNaN(expiry.getTime()) || expiry.getTime() <= now)) {
    fail(400, 'Thời điểm hết hạn phải hợp lệ và nằm trong tương lai.');
  }
  return [title, text, audience, building, pinned, expiry?.toISOString() || null];
}

export function newTicketFields(body) {
  return {
    category: oneOf(body.category, CATEGORIES, 'Danh mục yêu cầu'),
    priority: oneOf(body.priority || 'normal', PRIORITIES, 'Mức ưu tiên'),
    title: requiredText(body.title, 'Tiêu đề', 3, 120),
    description: requiredText(body.description, 'Mô tả chi tiết', 5, MAX_NOTES)
  };
}

export function ticketUpdateFields(body) {
  const status = oneOf(body.status, REQUEST_STATES, 'Trạng thái yêu cầu');
  const priority = oneOf(body.priority || 'normal', PRIORITIES, 'Mức ưu tiên');
  const assignedTo = optionalId(body.assigned_to);
  const resolutionNote = body.resolution_note === undefined ? '' :
    requiredText(body.resolution_note, 'Ghi chú xử lý', 0, MAX_NOTES);
  if (status === 'resolved' && resolutionNote.length < 5) {
    fail(400, 'Vui lòng nhập ghi chú kết quả xử lý (ít nhất 5 ký tự).');
  }
  return { status, priority, assignedTo, resolutionNote };
}

export function housingChangeFields(body) {
  const kind = oneOf(body.kind, ['transfer', 'checkout'], 'Loại yêu cầu');
  const reason = requiredText(body.reason, 'Lý do', 8, 1000);
  const target = kind === 'transfer' ? safeId(body.target_room_id) : null;
  return { kind, reason, target };
}
