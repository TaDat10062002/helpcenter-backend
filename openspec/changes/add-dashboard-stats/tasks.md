# Công việc

## 1. API số liệu tổng quan

- [x] 1.1 Tạo module `src/modules/workspace/dashboard` với repository đếm bốn tổng theo `design.md`, service, controller `GET workspace/dashboard/stats` yêu cầu `dashboard.read`, và đăng ký vào `WorkspaceModule`; test controller xác nhận quyền yêu cầu, `tenantId` lấy từ identity và phản hồi có đủ bốn trường.
- [x] 1.2 Thêm test tích hợp cho cách tính từng tổng: user ở mọi trạng thái, bài viết và FAQ đã xóa hoặc bị ẩn theo cha, role hệ thống, tenant chưa có nội dung; test đạt, và `totalArticles`, `totalFaqs` bằng `total` của danh sách tương ứng khi có quyền `.all`.
- [x] 1.3 Thêm test tích hợp cho quyền và cô lập: chưa đăng nhập nhận 401, thiếu quyền và SUPERADMIN nhận 403, user chỉ có quyền `.own` thấy tổng của cả tenant, dữ liệu và `tenant_id` của tenant khác không ảnh hưởng kết quả; test đạt.
- [x] 1.4 Viết Swagger và mục `workspace/dashboard` trong README, nêu quyền, cách đếm và lý do `totalUsers` lớn hơn danh sách user; đối chiếu ví dụ phản hồi với kết quả gọi thật.

## 2. Kiểm tra tích hợp

- [ ] 2.1 Chạy lint, test, build và bộ test tích hợp trên database kiểm thử dùng một lần; tất cả đạt và test của các module hiện có không đổi kết quả.
