# Đề xuất

## Why

Helpcenter sắp có danh mục FAQ và FAQ, nhưng danh mục quyền chưa có mã nào cho hai loại nội dung này. Cần bổ sung mã quyền trước để SUPERADMIN cấu hình gói và ADMIN cấu hình role.

## What Changes

- Thêm 26 mã vào `system_permissions` bằng migration mới: 9 mã `faq_category.*` và 17 mã `faq.*`. Danh mục tăng từ 67 lên 93 mã.
- Cấp 26 mã cho gói `HC_FREE`, `HC_PRO` và snapshot của tenant đang `ACTIVE` trên hai gói này. Role tùy chỉnh không tự nhận mã mới.
- Đổi phiên bản cache danh mục để API trả danh sách mới ngay sau khi triển khai.
- Thêm tiêu đề hai nhóm quyền mới ở giao diện `platform` và `workspace`.
- Sửa scenario cũ nói thùng rác không có mã riêng, vì các mã `*.trash.read` đã tồn tại.

Ngoài phạm vi: bảng dữ liệu, API và màn hình quản lý FAQ. Các mã mới chưa có chức năng tương ứng cho đến khi change quản lý FAQ được triển khai.

## Capabilities

### New Capabilities

Không có.

### Modified Capabilities

- `system-permission-catalog`: Bổ sung 26 mã quyền FAQ, cấp mã cho gói và tenant hiện có, sửa mô tả quyền xem thùng rác.

## Impact

- **Database:** thêm dòng vào `system_permissions`, `package_permissions`, `tenant_permissions`. Không đổi cấu trúc bảng hay model Prisma.
- **Backend:** cache key, Swagger, README và test của module `system-permissions`. Hợp đồng response không đổi.
- **Frontend:** `platform` và `workspace` thêm tiêu đề nhóm; `workspace` sinh lại catalog quyền. Hai dự án này nằm ngoài thư mục `helpcenter-backend`.
