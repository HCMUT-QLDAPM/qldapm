// A checklist of RECORDED artifacts, never a grading engine or an acceptance certificate.
// Data may be truthful, incomplete, or not yet verified by a human reviewer.
export function assessEvidence(allRecords){
  // Demonstration seeds never count as project evidence or grading coverage.
  const real=allRecords.filter(r=>!r.is_demo);
  const superseded=new Set(real.map(r=>Number(r.supersedes_id)).filter(Boolean));
  const rows=real.filter(r=>!superseded.has(Number(r.id)));
  const of=kind=>rows.filter(r=>r.kind===kind);
  const types=kind=>new Set(of(kind).map(r=>r.data?.[kind==='artifact'?'artifact_type':'topic']).filter(Boolean));
  const artifacts=types('artifact'),topics=types('initiation'),closure=types('closure');
  const acts=of('activity'),baselines=of('baseline'),changes=of('change');
  const checks=[];
  const add=(task,label,done,hint,conditional=false)=>checks.push({task,label,status:conditional?'conditional':done?'recorded':'missing',hint});
  add('1.1','Nhật ký trao đổi khách hàng (Client Interaction Log)',of('consultation').length>0,'Ghi câu hỏi, phản hồi thực tế và tác động dự án; phải được khách hàng xác nhận.');
  add('1.2–1.8','Định nghĩa dự án, bên liên quan & vòng đời', ['scope','objective','stakeholder','authority','lifecycle','feasibility','communication','business_case'].every(x=>topics.has(x)),'Cần đủ lý do kinh doanh, phạm vi, mục tiêu, các bên liên quan, thẩm quyền, giao tiếp, vòng đời và tính khả thi.');
  add('2.1','Cây phân rã sản phẩm (PBS)',artifacts.has('pbs'),'Đính kèm cây phân rã sản phẩm (PBS).');
  add('2.2','Tối thiểu 5 mô tả sản phẩm',of('product').length>=5,'Ít nhất 5 bản mô tả sản phẩm có tiêu chí chất lượng.');
  add('2.3','Sơ đồ luồng sản phẩm (PFD)',artifacts.has('pfd'),'Đính kèm sơ đồ luồng sản phẩm (PFD).');
  add('2.4','Mạng lưới hoạt động',artifacts.has('network'),'Đính kèm sơ đồ phụ thuộc giữa các hoạt động.');
  add('2.5','Các mốc kiểm soát (Checkpoints)',of('checkpoint').length>0,'Checkpoint phải có người duyệt, tiêu chí đạt và cách xử lý khi không đạt.');
  add('2.6–2.7','Ước lượng giờ công từ dưới lên',acts.some(a=>a.data?.planned_hours!==undefined),'Ghi giờ công theo hoạt động, phân biệt giờ công nhân sự và thời lượng lịch.');
  add('2.8–2.9','Sổ đăng ký rủi ro & phương án dự phòng',of('risk').length>0,'Rủi ro định lượng, người phụ trách, biện pháp giảm thiểu và phương án dự phòng.');
  add('2.10','Phân bổ nguồn lực có ràng buộc',artifacts.has('resource'),'Cần bảng phân bổ nguồn lực và lịch trình khả thi.');
  add('2.11','Lịch trình Gantt',artifacts.has('gantt')||acts.some(a=>a.data?.planned_start&&a.data?.planned_finish),'Có ngày kế hoạch; hệ thống tự vẽ biểu đồ Gantt từ hoạt động hoặc dùng bản đã duyệt.');
  add('2.11','Dự toán chi phí cơ sở',artifacts.has('cost')||baselines.some(b=>b.data?.planned_cost!==undefined),'Dự toán chi phí có giả định rõ ràng.');
  add('2.12','Kế hoạch chất lượng',artifacts.has('quality_plan'),'Quy trình rà soát, tiêu chí nghiệm thu và chiến lược kiểm thử.');
  add('2.12','Baseline dự án V1.0',baselines.some(b=>b.data?.version==='V1.0'),'V1.0 là bản chốt bất biến dùng để đối chiếu sai lệch.');
  add('3.1','Phần mềm KTX hoạt động thực tế',artifacts.has('demo')||artifacts.has('repository'),'Cần đường dẫn mã nguồn và bản triển khai demo chạy được.');
  add('3.2','Nhật ký tiến độ hằng tuần',of('weekly_log').length>0,'Không điền số giờ hoặc sự kiện không có thật.');
  add('3.3','Đối chiếu Kế hoạch – Thực tế',acts.some(a=>a.data?.actual_hours!==undefined),'Ghi số giờ thực tế, ngày hoàn thành thực tế và giải thích sai lệch.');
  add('3.4','Cập nhật rủi ro & vấn đề phát sinh',of('risk').length>0,'Cập nhật rủi ro phát sinh và tác động thực tế.');
  add('3.5','Bằng chứng kiểm thử & đảm bảo chất lượng',of('test').length>0,'Mã kiểm thử, tình huống, kết quả mong đợi/thực tế và ảnh chụp hoặc nhật ký chạy thật.');
  add('3.6','Đánh giá tác động yêu cầu thay đổi từ giảng viên',changes.length>0,'Chỉ ghi nhận khi có sự kiện thay đổi thực tế từ giảng viên.',changes.length===0);
  const approved=changes.some(c=>['approved','implemented'].includes(c.data?.status)&&c.data?.baseline_version);
  add('3.7','Baseline cập nhật (nếu thay đổi được duyệt)',!approved||baselines.some(b=>b.data?.version===changes.find(c=>['approved','implemented'].includes(c.data?.status)&&c.data?.baseline_version)?.data?.baseline_version),'Nếu phê duyệt thay đổi làm đổi kế hoạch cơ sở, cần tạo phiên bản mới và giữ nguyên V1.0.',!approved);
  add('3.8','Kế hoạch chi tiết giai đoạn sau',artifacts.has('other')||acts.some(a=>a.data?.note),'Lập kế hoạch chi tiết khi có thông tin mới; giải thích lý do chưa chi tiết hóa từ đầu.',true);
  add('Final 4.1–4.5','Đánh giá phạm vi, nghiệm thu & tổng kết',['scope_delivery','planned_actual','objectives','handover','acceptance','issues','lessons_learned'].every(x=>closure.has(x)),'Hoàn thành đánh giá mục tiêu, bàn giao và bài học kinh nghiệm.');
  add('Final 4.6','Đóng góp cá nhân',of('contribution').length>0,'Mỗi thành viên tự đánh giá đóng góp và kinh nghiệm rút ra, kèm dẫn chứng commit/issue.');
  add('Bắt buộc','Ma trận truy vết (Traceability Matrix)',of('traceability').length>0,'Mục tiêu → Sản phẩm → Hoạt động → Nhân sự → Rủi ro → Kiểm thử → Checkpoint.');
  add('Khai báo AI','Khai báo sử dụng công cụ AI',of('ai_usage').length>0,'Khai báo công cụ AI đã dùng và cách nhóm kiểm chứng, chỉnh sửa kết quả.');
  return {checks,total:checks.length,recorded:checks.filter(c=>c.status==='recorded').length,missing:checks.filter(c=>c.status==='missing').length,conditional:checks.filter(c=>c.status==='conditional').length,
    note:'Chỉ tính các bản ghi thật do nhóm nhập (không tính mẫu demo). Sự xuất hiện của bản ghi không đồng nghĩa với việc đã được kiểm chứng hoặc được giảng viên chấp thuận.'};
}
