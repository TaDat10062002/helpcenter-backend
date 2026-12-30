# Thiết kế

## Context

Xem `proposal.md` về mục đích. Các điểm có sẵn để dùng lại:

- `faq-categories`: khóa dòng tenant khi ghi, kiểm tra trùng tên, phân trang theo trang, tìm không dấu bằng `name_search`.
- `tenants/active` và `roles/cursor`: cursor base64url, so sánh thời gian đến micro giây.
- `AvatarService`: kiểm tra định dạng bằng nội dung tệp, tải qua `StorageService`.
- `BulkDeleteDto`: 1–100 UUID không trùng.

`StorageService.remove` hiện chỉ xóa một object, và chỉ ghi log khi lỗi.

## Goals / Non-Goals

**Goals:** không tạo bản ghi khi tệp chưa lưu được, và không xóa bản ghi khi tệp chưa xóa được.

**Non-Goals:** lớp trừu tượng cho nhiều nhà cung cấp storage; hàng đợi dọn tệp mồ côi; tải trực tiếp từ trình duyệt lên Supabase.

## Decisions

1. **Hai bảng, khóa ngoại kép theo tenant.** `media_images(tenant_id, folder_id)` trỏ tới `media_folders(tenant_id, id)`, `ON DELETE RESTRICT`. Database tự chặn ảnh nằm trong thư mục của tenant khác và chặn xóa thư mục còn ảnh.
2. **Không có status hay `deleted_by`.** Media xóa vĩnh viễn, không có thùng rác.
3. **Chống trùng bằng unique index trên `lower(name)`.** Thư mục theo `tenant_id`, ảnh theo `(tenant_id, folder_id)`. Repository kiểm tra trước để trả lỗi rõ; vi phạm index khi ghi đồng thời cũng trả 409.
4. **Đường dẫn object là `tenantId/folderId/{uuid}.{ext}`.** Không dùng tên ảnh trong đường dẫn, nên đổi tên chỉ sửa database và không ảnh hưởng link đã chèn vào nội dung.
5. **Lưu `object_path`, không lưu URL.** API ghép link public của Supabase khi trả về. Khi bỏ bucket public chỉ cần đổi cách tạo link, không phải sửa dữ liệu. Bucket public là lựa chọn tạm thời theo yêu cầu.
6. **Tải lên: kiểm tra, lưu tệp, rồi ghi bản ghi.** Kiểm tra thư mục và tên trước khi gọi storage. Không giữ transaction trong lúc tải. Khi ghi, khóa dòng tenant và kiểm tra lại; nếu ghi thất bại thì xóa tệp vừa tải.
7. **Xóa ảnh: đọc bản ghi, xóa tệp trên storage, rồi mới xóa bản ghi.** Service lấy `object_path` của các ảnh thuộc đúng tenant và thư mục, xóa các tệp đó bằng một lần gọi storage, sau đó xóa đúng các bản ghi đã đọc. Storage lỗi thì trả 503 và giữ mọi bản ghi, nên user gọi lại được và không mất dấu tệp. Không giữ transaction trong lúc gọi storage. `StorageService` có thêm hàm xóa nhiều tệp và báo lỗi khi thất bại; `remove` hiện có chỉ ghi log khi lỗi, giữ nguyên cho avatar và cho việc dọn tệp khi tải lên thất bại.
8. **Cursor gắn với thư mục và cách sắp xếp.** Cursor chứa phiên bản, `folderId`, `sort`, giá trị sắp xếp của ảnh cuối và `id`. Dùng cursor với thư mục hoặc cách sắp xếp khác trả 400. `id` phân định khi trùng giá trị, cùng chiều với cột chính để một index phục vụ cả hai chiều. `media_images.created_at` chỉ lưu đến mili giây, đúng độ chính xác của `Date` trong cursor.
9. **Sắp theo tên bằng `name_search` với collation `C`.** Kết quả không phụ thuộc hoa thường, dấu hay cấu hình database, và khớp với phép so sánh của cursor. `name_search` ánh xạ nhiều tên về một giá trị nên vẫn cần `id`. Hệ quả: `anh-10` đứng trước `anh-2`, khác mockup. Phương án ICU collation sắp số tự nhiên bị loại để giữ schema đơn giản.
10. **Đọc tên tệp bằng UTF-8.** Multer mặc định đọc `filename` theo latin1, làm hỏng tên tiếng Việt. Route tải lên đặt `defParamCharset: 'utf8'`.
11. **Ảnh quá 1 MB luôn trả 413.** Multer tự trả 413 khi vượt giới hạn; service trả cùng mã cho tệp chỉ vượt vài byte. Avatar trả 400 trong trường hợp sau và giữ nguyên.
12. **Tải ảnh không đổi `updated_at` của thư mục.** `updated_at` và `updated_by` của thư mục chỉ ghi nhận việc đổi tên.
13. **Bật row level security** trên hai bảng mới, không thêm policy, như các bảng nội dung hiện có.
14. **Migration riêng cho mô tả quyền.** Cập nhật `system_permissions` và mọi `tenant_permissions`, đổi cache key danh mục sang `v12`. Mô tả mới: "Xóa vĩnh viễn thư mục media không còn ảnh".

### Cột chính

| Bảng | Cột |
|---|---|
| `media_folders` | `id`, `tenant_id`, `name` (150), `name_search` (150), `created_at`, `updated_at`, `created_by`, `updated_by` |
| `media_images` | `id`, `tenant_id`, `folder_id`, `name` (255), `name_search` (255, collation `C`), `object_path` (255, unique), `mime_type` (50), `size_bytes` (int), `created_at`, `updated_at`, `created_by`, `updated_by` |

`created_by` và `updated_by` trỏ tới `users(id)`, `ON DELETE RESTRICT`.

| Index | Dùng cho |
|---|---|
| `media_folders(tenant_id, id)` unique | Đích của khóa ngoại kép |
| `media_folders(tenant_id, lower(name))` unique | Chống trùng tên |
| `media_folders(tenant_id, updated_at DESC, id)` | Danh sách thư mục |
| `media_images(tenant_id, folder_id, lower(name))` unique | Chống trùng tên |
| `media_images(tenant_id, folder_id, created_at, id)` | Sắp theo ngày, đếm ảnh |
| `media_images(tenant_id, folder_id, name_search, id)` | Sắp theo tên |

### Route

Tiền tố `/api/v1/workspace/media`.

| Route | Quyền |
|---|---|
| `POST /folders` | `media.folder.create` |
| `GET /folders`, `GET /folders/:folderId` | `media.read` |
| `PATCH /folders/:folderId` | `media.folder.update` |
| `DELETE /folders/:folderId` | `media.folder.purge` |
| `POST /folders/:folderId/images` | `media.upload` |
| `GET /folders/:folderId/images` | `media.read` |
| `PATCH /folders/:folderId/images/:imageId` | `media.update` |
| `DELETE /folders/:folderId/images/bulk` | `media.delete` |

`GET /folders/:folderId` trả tên và số ảnh cho trang thư mục đang mở, vì danh sách cursor không có tổng số.

### Mã lỗi

| Mã | HTTP |
|---|---|
| `MEDIA_FOLDER_NOT_FOUND`, `MEDIA_IMAGE_NOT_FOUND` | 404 |
| `MEDIA_FOLDER_NAME_ALREADY_EXISTS`, `MEDIA_IMAGE_NAME_ALREADY_EXISTS` | 409 |
| `MEDIA_FOLDER_NOT_EMPTY` | 409 |
| `MEDIA_INVALID_PAGINATION`, `MEDIA_INVALID_CURSOR` | 400 |
| `MEDIA_IMAGE_REQUIRED`, `MEDIA_IMAGE_INVALID_TYPE`, `MEDIA_IMAGE_INVALID_NAME` | 400 |
| `MEDIA_IMAGE_TOO_LARGE` | 413 |

Khi multer tự chặn tệp quá lớn, phản hồi 413 không có mã `MEDIA_IMAGE_TOO_LARGE`; client dựa vào mã HTTP.

## Risks / Trade-offs

- [Ai có link cũng xem được ảnh, kể cả ngoài tenant] → Chấp nhận tạm thời; README ghi không tải ảnh nhạy cảm.
- [Ảnh đã xóa còn trong cache trình duyệt hoặc CDN, vì `StorageService` đặt cache 1 năm] → README ghi rõ; link không được cấp lại cho ảnh khác vì tên tệp là UUID.
- [Xóa ảnh đang dùng trong bài viết làm hỏng ảnh trong bài] → Ngoài phạm vi; tài liệu API cảnh báo.
- [Tệp đã xóa nhưng xóa bản ghi thất bại, ảnh còn trong danh sách mà link hỏng] → Gọi xóa lại; storage bỏ qua tệp không còn tồn tại nên lần sau xóa được bản ghi.
- [Tệp mồ côi khi tải lên bị dừng giữa chừng hoặc không dọn được tệp sau khi ghi bản ghi lỗi] → Khi dọn lỗi, ghi log đường dẫn để xóa thủ công.
- [Tên phổ biến như `image.png` dễ bị 409 khi tải lên] → Đúng yêu cầu không trùng tên; client hiển thị lỗi để user đổi tên tệp.
- [Ảnh đổi tên khi đang cuộn danh sách theo tên có thể lặp hoặc bị bỏ qua] → Đặc điểm của cursor; tải lại danh sách là đúng.
- [Thiếu cấu hình Supabase thì danh sách ảnh cũng trả 503 vì không tạo được link] → Kiểm tra biến môi trường khi triển khai.

## Migration Plan

1. Tạo bucket bằng `npm run storage:create-media-bucket`.
2. Chạy hai migration: tạo bảng, rồi sửa mô tả quyền. Tên thư mục phải xếp sau `20261231000000_update_media_permissions`.
3. Triển khai backend với cache key `v12`.
4. Chạy `npm run sync:permissions` trong `workspace`.
5. Rollback: triển khai lại backend cũ, khôi phục mô tả quyền cũ, xóa hai bảng. Tệp trong bucket phải dọn riêng; sao lưu trước nếu đã có dữ liệu.
