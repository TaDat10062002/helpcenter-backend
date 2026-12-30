# Thiết kế

## Context

Xem `proposal.md` về mục đích. Các ràng buộc hiện tại:

- `system_permissions.code` là khóa chính, `display_order` là duy nhất. Nhóm `media` đang dùng 300, 310, 315, 320, 330; nhóm `settings` bắt đầu từ 335, nên mã media phải nằm dưới 335. Mã mới dùng số còn trống để không phải đổi chỗ mã cũ.
- `package_permissions` có khóa ngoại tới `system_permissions`; `tenant_permissions` và `role_permissions` chỉ lưu mã, không có khóa ngoại.
- `tenant_permissions` sao chép cả tên, mô tả và thứ tự, nên sửa danh mục không tự cập nhật tenant.
- API danh mục cache 24 giờ với key `system-permissions:catalog:v10`.

## Goals / Non-Goals

**Goals:** đổi nhóm `media` bằng một migration chạy trọn trong một transaction; không role nào có quyền rộng hơn trước.

**Non-Goals:** tạo bảng hoặc API thư mục, thêm stub cho thư mục, đổi nhóm quyền khác.

## Decisions

1. **Migration mới, không sửa migration cũ.** Migration cũ đã chạy; sửa lại sẽ lệch checksum của Prisma.
2. **Mã thư mục nằm trong nhóm `media`, dạng `media.folder.<hành động>`.** Yêu cầu là một nhóm quyền media. Dạng này giống `article.revision.read` và giữ hành động ở cuối, nên ma trận quyền của `workspace` tự xếp đúng cột Thêm, Sửa, Xóa. Phương án khác là nhóm `media_folder` riêng, nhưng sẽ tách media thành hai nhóm trên giao diện.
3. **Dùng `purge` cho xóa vĩnh viễn thư mục, `delete` cho xóa ảnh.** `purge` là quy ước hiện có cho xóa vĩnh viễn. Xóa ảnh giữ từ `delete` theo yêu cầu; change quản lý media sẽ quyết định ảnh có thùng rác hay không.
4. **Không có mã xem thư mục riêng.** `media.read` gồm cả thư mục và ảnh bên trong, đúng yêu cầu.
5. **Chỉ `media.delete.all` được chuyển thành `media.delete`.** Chuyển cả `media.delete.own` sẽ cho người chỉ được xóa ảnh của mình xóa mọi ảnh. ADMIN gán lại nếu cần.
6. **Định dạng JPG, JPEG, PNG chỉ nằm trong mô tả.** Quyền không kiểm tra được định dạng tệp; API upload sau này phải kiểm tra.
7. **Đổi cache key sang `v11`.** Không cần xóa key cũ; key đó tự hết hạn.

### Dữ liệu seed

| Thứ tự | Mã | Tên | Mô tả | Thay đổi |
|---|---|---|---|---|
| 300 | `media.upload` | Tải ảnh lên | Tải ảnh JPG, JPEG, PNG vào thư mục media | Sửa chữ |
| 310 | `media.read` | Xem thư mục và ảnh | Xem danh sách thư mục media và ảnh JPG, JPEG, PNG trong thư mục | Sửa chữ |
| 315 | `media.update` | Đổi tên ảnh | Cập nhật tên của ảnh trong thư viện media | Sửa chữ |
| 325 | `media.delete` | Xóa ảnh | Xóa bất kỳ ảnh nào trong thư viện media | Thay hai mã cũ |
| 331 | `media.folder.create` | Tạo thư mục media | Tạo thư mục mới trong thư viện media | Mới |
| 332 | `media.folder.update` | Sửa thư mục media | Cập nhật tên thư mục media | Mới |
| 333 | `media.folder.purge` | Xóa vĩnh viễn thư mục media | Xóa vĩnh viễn thư mục media và toàn bộ ảnh bên trong | Mới |

### Thứ tự trong migration

1. Sửa ba mã giữ lại và thêm bốn mã mới vào `system_permissions`.
2. Cấp `media.delete` cho gói, tenant và role đang có `media.delete.all`.
3. Xóa hai mã cũ khỏi `role_permissions`, `tenant_permissions`, `package_permissions` rồi `system_permissions`.
4. Cấp đủ 7 mã cho `HC_FREE`, `HC_PRO` và tenant `ACTIVE` của hai gói, bỏ qua mã đã có.
5. Cập nhật tên và mô tả của mã media trong mọi `tenant_permissions` theo danh mục.

## Risks / Trade-offs

- [Role chỉ có `media.delete.own` mất quyền xóa] → Trước khi chạy, truy vấn danh sách role bị ảnh hưởng để báo ADMIN gán lại. Hiện xóa media mới là stub nên không ảnh hưởng dữ liệu.
- [`media.folder.purge` xóa cả ảnh do người khác tải lên, kể cả khi role không có `media.delete`] → Mô tả quyền nêu rõ điều này.
- [ADMIN thấy quyền thư mục chưa có chức năng] → Ghi rõ trong README; triển khai change quản lý media sau.
- [Tenant được cấp quyền thủ công, không có đăng ký `ACTIVE`, không nhận mã thư mục] → Kiểm tra các tenant đó sau khi chạy migration.
- [Backend cũ vẫn yêu cầu mã xóa cũ khi migration đã chạy] → Triển khai backend ngay sau migration; trong khoảng đó chỉ stub xóa media trả 403.

## Migration Plan

1. Liệt kê role chỉ có `media.delete.own`.
2. Chạy migration, sau đó triển khai backend với cache key `v11`.
3. Chạy `npm run sync:permissions` trong `workspace`, rồi triển khai `workspace`.
4. Rollback: trong một transaction, thay `media.delete` bằng `media.delete.all`, thêm lại `media.delete.own`, xóa ba mã thư mục, khôi phục tên và mô tả cũ, rồi đổi cache key. Role từng chỉ có `media.delete.own` phải gán lại theo danh sách ở bước 1.
