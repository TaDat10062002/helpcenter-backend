# Công việc

## 1. Migration dữ liệu quyền

- [x] 1.1 Tạo migration `update_media_permissions` trong một transaction, đổi `system_permissions` đúng bảng seed trong `design.md`; xác nhận trên database kiểm thử có 95 mã, nhóm `media` có đúng 7 mã và 88 mã ngoài nhóm `media` không đổi.
- [x] 1.2 Trong cùng migration, chuyển `media.delete.all` thành `media.delete` ở role, gói và snapshot tenant, rồi gỡ hai mã cũ; xác nhận role có `.all` nhận `media.delete`, role chỉ có `.own` không nhận, và không bảng nào còn mã cũ.
- [x] 1.3 Trong cùng migration, cấp đủ 7 mã cho `HC_FREE`, `HC_PRO` và tenant `ACTIVE` của hai gói, đồng bộ tên và mô tả media trong mọi snapshot; xác nhận tenant `PENDING` hoặc dùng gói khác không nhận mã thư mục, và không role nào có mã thư mục.

## 2. Backend

- [x] 2.1 Đổi cache key sang `system-permissions:catalog:v11`, mô tả Swagger thành 95 quyền và cập nhật `system-permissions.controller.spec.ts`; chạy test của module và xác nhận đạt.
- [x] 2.2 Đổi stub `DELETE /workspace/media/:id` sang yêu cầu `media.delete`, cập nhật `workspace.spec.ts`; chạy test và xác nhận có quyền trả 200, thiếu quyền trả 403.
- [x] 2.3 Cập nhật README: 95 quyền, cache key `v11`, quyền của stub xóa media, ghi chú ba mã thư mục chưa có chức năng; tìm trong `src` và README để xác nhận không còn `media.delete.own`, `media.delete.all`, số 93 hoặc key `v10`.

## 3. Giao diện workspace

- [ ] 3.1 Chạy `npm run sync:permissions` trong `workspace` với backend đã migrate, thay mã cũ trong `permission-actions.test.ts`; xác nhận `npm run sync:permissions -- --check` và test `workspace` đạt.

## 4. Kiểm tra tích hợp

- [ ] 4.1 Chạy lint, test và build backend; gọi `GET /api/v1/system-permissions` bằng SUPERADMIN và xác nhận trả 95 phần tử, 7 phần tử nhóm `media`.
- [ ] 4.2 Đăng nhập ADMIN của tenant `ACTIVE`; xác nhận `/api/v1/auth/me` có đủ 7 mã media và gán được chúng cho role tùy chỉnh.
