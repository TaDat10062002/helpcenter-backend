# Công việc

## 1. Migration dữ liệu quyền

- [x] 1.1 Tạo migration `add_faq_permissions` trong một transaction, thêm 26 dòng vào `system_permissions` đúng bảng seed trong `design.md`; xác nhận trên database kiểm thử có 93 mã, 9 mã nhóm `faq_category`, 17 mã nhóm `faq` và 67 mã cũ không đổi.
- [x] 1.2 Trong cùng migration, thêm 26 mã vào gói `HC_FREE` và `HC_PRO`; truy vấn `package_permissions` để xác nhận mỗi gói có đủ 26 mã và gói khác không đổi.
- [x] 1.3 Trong cùng migration, thêm 26 mã vào `tenant_permissions` của tenant có đăng ký `ACTIVE` trên hai gói, bỏ qua mã đã có; xác nhận tenant `ACTIVE` có đủ mã, tenant chỉ có đăng ký `PENDING` và `role_permissions` không đổi.

## 2. API danh mục

- [x] 2.1 Đổi cache key sang `system-permissions:catalog:v10` và cập nhật `system-permissions.controller.spec.ts`; chạy test của module và xác nhận đạt.
- [x] 2.2 Sửa mô tả Swagger từ 52 thành 93 quyền; cập nhật README: 93 quyền, cache key `v10`, hai nhóm `faq_category` và `faq`, ghi chú mã FAQ chưa có chức năng. Tìm lại trong mã nguồn và README để xác nhận không còn số lượng hoặc key cũ.

## 3. Giao diện

- [x] 3.1 Thêm tiêu đề "Danh mục FAQ" và "FAQ" vào `platform/src/shared/components/permission-matrix/permission-catalog.ts`; chạy build `platform` và xác nhận hai nhóm hiện đúng tên trên ma trận quyền.
- [x] 3.2 Thêm hai tiêu đề đó vào `workspace/src/admin/features/auth/permission-catalog.ts`, chạy `npm run sync:permissions` với backend đã migrate; xác nhận `npm run sync:permissions -- --check` và test `workspace` đạt.

## 4. Kiểm tra tích hợp

- [x] 4.1 Chạy lint, test và build backend; gọi `GET /api/v1/system-permissions` bằng SUPERADMIN và xác nhận trả 93 phần tử, hai nhóm FAQ xếp cuối.
- [x] 4.2 Đăng nhập ADMIN của tenant `ACTIVE`; xác nhận `/api/v1/auth/me` có đủ 26 mã FAQ và có thể gán chúng cho role tùy chỉnh.
