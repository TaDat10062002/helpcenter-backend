# Đề xuất

## Why

Trang Media sắp quản lý ảnh theo thư mục, nhưng nhóm quyền `media` chưa có mã nào cho thư mục. Nhóm này cũng đang tách quyền xóa theo chủ sở hữu, trong khi media là tài nguyên dùng chung của tenant và không cần phân biệt.

## What Changes

- Thêm 3 mã thư mục: `media.folder.create`, `media.folder.update`, `media.folder.purge`.
- **BREAKING** Thay `media.delete.own` và `media.delete.all` bằng một mã `media.delete`. Danh mục tăng từ 93 lên 95 mã, nhóm `media` có 7 mã.
- Giữ mã `media.read`, `media.upload`, `media.update`; sửa tên và mô tả để nói rõ thư mục và ảnh JPG, JPEG, PNG.
- Cấp đủ 7 mã cho gói `HC_FREE`, `HC_PRO` và tenant `ACTIVE` trên hai gói này. Role tùy chỉnh không tự nhận mã thư mục.
- Chuyển quyền xóa đã cấp: nơi có `media.delete.all` nhận `media.delete`; nơi chỉ có `media.delete.own` mất quyền xóa để không bị nâng quyền.
- Endpoint stub `DELETE /workspace/media/:id` yêu cầu `media.delete`.

Ngoài phạm vi: bảng dữ liệu, API media và thư mục thật, kiểm tra định dạng tệp, nối giao diện Media với backend. Ba mã thư mục chưa có chức năng cho đến khi có change quản lý media.

## Capabilities

### New Capabilities

Không có.

### Modified Capabilities

- `system-permission-catalog`: Đổi nhóm `media` thành 7 mã, tổng 95 mã; cấp mã mới và chuyển quyền xóa đã cấp.
- `api-authorization`: Endpoint stub xóa media chỉ yêu cầu `media.delete`.

## Impact

- **Database:** đổi dữ liệu trong `system_permissions`, `package_permissions`, `tenant_permissions`, `role_permissions`. Không đổi cấu trúc bảng hay model Prisma.
- **Backend:** cache key và Swagger của `system-permissions`, stub media, README và test. Hợp đồng response không đổi.
- **Frontend:** `workspace` sinh lại catalog quyền và cập nhật test. `platform` không cần sửa vì đã có tiêu đề nhóm `media`. Hai dự án này nằm ngoài `helpcenter-backend`.
