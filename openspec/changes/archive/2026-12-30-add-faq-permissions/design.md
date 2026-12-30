# Thiết kế

## Context

Xem `proposal.md` về mục đích. Các ràng buộc hiện tại:

- `system_permissions.display_order` là duy nhất; giá trị lớn nhất đang dùng là 420 (`chatbot.analytics.read`).
- `tenant_permissions` là bản sao quyền tại lúc kích hoạt hoặc đổi gói, nên thêm mã vào gói không tự cập nhật tenant đang dùng.
- API danh mục cache 24 giờ trong Redis với key `system-permissions:catalog:v9`.

## Goals / Non-Goals

**Goals:** thêm mã bằng một migration chỉ thêm dữ liệu, chạy trọn vẹn trong một transaction.

**Non-Goals:** tạo bảng FAQ, gắn guard cho mã mới, đổi thứ tự hoặc nhãn của 67 mã hiện có.

## Decisions

1. **Migration mới, không sửa migration cũ.** Migration cũ đã chạy; sửa lại sẽ lệch checksum của Prisma.
2. **Đặt mã theo quy ước `category.*` và `article.*`.** Dùng `purge` cho xóa vĩnh viễn, `trash.read` cho xem thùng rác, `reorder` cho sắp xếp, `publish` cho công khai hoặc ẩn. Tiền tố là `faq_category` (gạch dưới) giống `tenant_settings`; `group_code` là `faq_category` và `faq`.
3. **`publish` là mã riêng cho danh mục FAQ.** Category thường đổi trạng thái bằng `category.update`; danh mục FAQ tách riêng theo yêu cầu. Vì vậy API FAQ sau này không được cho đổi trạng thái chỉ bằng `faq_category.update` hoặc `faq.update.*`.
4. **Xếp sau nhóm chatbot, từ 430, bước 10.** Khoảng trống giữa `article` (257) và `review` (260) không đủ cho 26 mã. Đánh số lại sẽ phải sửa cả `display_order` đã sao chép trong `tenant_permissions`.
5. **Cấp cho tenant theo đăng ký `ACTIVE`.** Chọn từ `tenants` với `EXISTS` trên `tenant_registrations` và `packages`, kèm `NOT EXISTS` trên `tenant_permissions`, để không trùng khóa. Không ghi `role_permissions`.
6. **Đổi cache key sang `v10`.** Không cần xóa key cũ; key đó tự hết hạn.

### Dữ liệu seed

| Thứ tự | Mã | Tên | Mô tả |
|---|---|---|---|
| 430 | `faq_category.read` | Xem danh mục FAQ | Xem danh sách danh mục FAQ |
| 440 | `faq_category.create` | Tạo danh mục FAQ | Tạo danh mục FAQ mới |
| 450 | `faq_category.update` | Sửa danh mục FAQ | Cập nhật danh mục FAQ |
| 460 | `faq_category.delete` | Xóa mềm danh mục FAQ | Đưa danh mục FAQ vào thùng rác |
| 470 | `faq_category.trash.read` | Xem thùng rác danh mục FAQ | Xem danh sách danh mục FAQ đã xóa mềm |
| 480 | `faq_category.restore` | Khôi phục danh mục FAQ | Khôi phục danh mục FAQ đã xóa mềm |
| 490 | `faq_category.reorder` | Sắp xếp danh mục FAQ | Thay đổi thứ tự hiển thị danh mục FAQ trên Helpcenter |
| 500 | `faq_category.purge` | Xóa vĩnh viễn danh mục FAQ | Xóa vĩnh viễn và dọn thùng rác danh mục FAQ |
| 510 | `faq_category.publish` | Công khai hoặc ẩn danh mục FAQ | Chuyển danh mục FAQ giữa công khai và riêng tư |
| 520 | `faq.create` | Tạo FAQ | Tạo FAQ gồm câu hỏi và câu trả lời |
| 530 | `faq.read.own` | Xem FAQ của mình | Xem FAQ do mình sở hữu |
| 540 | `faq.read.all` | Xem mọi FAQ | Xem tất cả FAQ của Helpcenter |
| 550 | `faq.update.own` | Sửa FAQ của mình | Cập nhật FAQ do mình sở hữu |
| 560 | `faq.update.all` | Sửa mọi FAQ | Cập nhật tất cả FAQ của Helpcenter |
| 570 | `faq.delete.own` | Xóa mềm FAQ của mình | Đưa FAQ do mình sở hữu vào thùng rác |
| 580 | `faq.delete.all` | Xóa mềm mọi FAQ | Đưa bất kỳ FAQ nào vào thùng rác |
| 590 | `faq.trash.read.own` | Xem thùng rác FAQ của mình | Xem FAQ đã xóa mềm do mình sở hữu |
| 600 | `faq.trash.read.all` | Xem thùng rác mọi FAQ | Xem tất cả FAQ đã xóa mềm |
| 610 | `faq.restore.own` | Khôi phục FAQ của mình | Khôi phục FAQ đã xóa mềm do mình sở hữu |
| 620 | `faq.restore.all` | Khôi phục mọi FAQ | Khôi phục bất kỳ FAQ đã xóa mềm nào |
| 630 | `faq.purge.own` | Xóa vĩnh viễn FAQ của mình | Xóa vĩnh viễn FAQ trong thùng rác do mình sở hữu |
| 640 | `faq.purge.all` | Xóa vĩnh viễn mọi FAQ | Xóa vĩnh viễn và dọn thùng rác của tất cả FAQ |
| 650 | `faq.move.own` | Chuyển FAQ của mình sang danh mục FAQ khác | Chọn danh mục FAQ đích để chuyển FAQ do mình sở hữu |
| 660 | `faq.move.all` | Chuyển mọi FAQ sang danh mục FAQ khác | Chọn danh mục FAQ đích để chuyển bất kỳ FAQ nào |
| 670 | `faq.change_owner` | Chuyển quyền sở hữu FAQ | Đổi chủ sở hữu của FAQ sang người dùng được chọn |
| 680 | `faq.publish` | Công khai hoặc ẩn FAQ | Chuyển bất kỳ FAQ nào giữa công khai và riêng tư |

## Risks / Trade-offs

- [ADMIN và SUPERADMIN thấy quyền chưa có chức năng] → Ghi rõ trong README; triển khai change quản lý FAQ sau.
- [Tenant được cấp quyền thủ công, không có đăng ký `ACTIVE`, sẽ không nhận mã mới] → Migration `20261217000000_add_dashboard_read_permission` từng ghi cứng hai tenant ID. Change này không lặp lại; kiểm tra hai tenant đó sau khi chạy migration.
- [Cache được ghi bằng dữ liệu cũ nếu ứng dụng mới chạy trước migration] → Chạy migration trước khi khởi động ứng dụng mới.

## Migration Plan

1. Chạy migration, sau đó triển khai backend với cache key `v10`.
2. Chạy `npm run sync:permissions` trong `workspace`, rồi triển khai hai frontend.
3. Rollback: trong một transaction, xóa 26 mã khỏi `role_permissions`, `tenant_permissions`, `package_permissions` rồi `system_permissions`; đổi cache key sang phiên bản mới. Role đã gán các mã này sẽ mất cấu hình đó.
