# Công việc

## 1. Dữ liệu và bucket

- [x] 1.1 Thêm model Prisma và migration tạo `media_folders`, `media_images` cùng khóa ngoại, index, collation và row level security theo `design.md`; `prisma validate` đạt và toàn bộ migration chạy được trên database kiểm thử dùng một lần.
- [x] 1.2 Kiểm tra trên database kiểm thử: unique index chặn tên trùng khác hoa thường, khóa ngoại chặn ảnh trỏ tới thư mục của tenant khác và chặn xóa thư mục còn ảnh.
- [x] 1.3 Thêm migration sửa mô tả `media.folder.purge` trong `system_permissions` và `tenant_permissions`, đổi cache key sang `v12` ở code, test và README; xác nhận danh mục vẫn có 95 mã và mọi snapshot có mô tả mới.
- [x] 1.4 Thêm `scripts/create-media-bucket.mjs` (public, 1 MB, JPEG và PNG), lệnh `storage:create-media-bucket` và biến `MEDIA_BUCKET` mặc định `helpcenter-media` trong `.env.example`, ghi lệnh vào README; chạy script hai lần và xác nhận lần sau chỉ cập nhật cấu hình.

## 2. Storage

- [x] 2.1 Thêm vào `StorageService` hàm xóa nhiều tệp bằng một lần gọi, trả 503 khi lỗi, và hàm tạo link public; giữ nguyên `remove`; test mới đạt cho xóa cả lô, storage lỗi, và test avatar hiện có không đổi kết quả.

## 3. API thư mục

- [x] 3.1 Thay module stub `media` bằng tạo, danh sách, chi tiết và đổi tên thư mục; bỏ các route media khỏi `workspace.spec.ts`; test đạt cho các scenario tạo, trùng tên, đổi tên, phân trang, tìm không dấu và cô lập tenant.
- [x] 3.2 Thêm xóa vĩnh viễn thư mục; test xác nhận thư mục rỗng bị xóa, thư mục còn ảnh trả 409 và không đổi.
- [x] 3.3 Viết Swagger, `docs/ERROR_CODES.md` và README cho route thư mục; bỏ khỏi README các dòng stub media và ghi chú ba mã thư mục chưa có chức năng; đối chiếu mọi mã lỗi thư mục trong code đều có trong tài liệu.

## 4. API ảnh

- [x] 4.1 Thêm tải ảnh lên với kiểm tra đuôi, nội dung, dung lượng và tên; test đạt cho các scenario tương ứng, gồm tên tệp tiếng Việt gửi qua multipart thật, đúng 1.048.576 byte và 1.048.577 byte.
- [x] 4.2 Xử lý lỗi khi tải lên; test xác nhận storage lỗi trả 503 và không có bản ghi, ghi bản ghi lỗi thì tệp vừa lưu bị xóa, hai request trùng tên đồng thời chỉ một request thành công.
- [x] 4.3 Thêm danh sách ảnh bằng cursor với 4 cách sắp xếp; test tích hợp duyệt hết thư mục bằng trang nhỏ cho từng cách sắp xếp, có ảnh trùng thời điểm và trùng `name_search`, xác nhận không lặp hay bỏ sót; cursor sai hoặc khác `sort` trả 400.
- [x] 4.4 Thêm đổi tên ảnh; test đạt cho ảnh ở thư mục khác, trùng tên, đổi đuôi và `url` không đổi.
- [x] 4.5 Thêm xóa ảnh theo lô theo thứ tự đọc bản ghi, xóa tệp, xóa bản ghi; test xác nhận đúng thứ tự gọi, giới hạn 1–100, bỏ qua ID ngoài thư mục và không xóa tệp của chúng, storage lỗi trả 503 và giữ mọi bản ghi, gọi lại sau lỗi thì xóa được.
- [x] 4.6 Viết Swagger, `docs/ERROR_CODES.md` và README cho route ảnh, gồm lưu ý link public và cache ảnh đã xóa; đối chiếu mọi mã lỗi trong code đều có trong tài liệu, và Swagger cho chọn tệp ở route tải lên.

## 5. Kiểm tra tích hợp

- [x] 5.1 Chạy lint, test, build và test tích hợp trên database kiểm thử dùng một lần; tất cả đạt.
- [x] 5.2 Chạy backend với bucket thật: tạo thư mục, tải ảnh, mở `url` khi chưa đăng nhập, đổi tên, xóa ảnh, xóa thư mục; xác nhận tệp nằm dưới `tenantId/folderId/` rồi không còn sau khi xóa; xóa tay một tệp trong bucket rồi gọi API xóa ảnh đó, xác nhận vẫn thành công.
- [x] 5.3 Chạy `npm run sync:permissions` trong `workspace`; xác nhận `npm run sync:permissions -- --check` đạt.

## Workflow follow-up

- Archive `update-media-permissions` trước khi archive change này.
