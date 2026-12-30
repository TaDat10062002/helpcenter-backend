# Công việc

## 1. Dữ liệu

- [x] 1.1 Xác nhận migration `add_faq_permissions` có trong thư mục migration, rồi thêm model Prisma và migration tạo `faq_categories`, `faqs`, hai enum, khóa ngoại, index và row level security theo `design.md`; `prisma validate` đạt và toàn bộ migration chạy được trên database kiểm thử dùng một lần.
- [x] 1.2 Kiểm tra trên database kiểm thử: unique index chặn trùng giữa bản ghi chưa xóa, cho phép trùng với bản ghi `DELETED`; khóa ngoại chặn danh mục và chủ sở hữu khác tenant.

## 2. API danh mục FAQ

- [x] 2.1 Tạo module `faq-categories` với tạo, danh sách, chi tiết, sửa và kiểm tra trùng; test đạt cho mọi scenario tạo, sửa, slug, trùng, danh sách và cô lập tenant.
- [x] 2.2 Thêm sắp xếp, công khai và ẩn; test xác nhận sửa không đổi được status, `faq_category.update` không công khai được và vị trí đúng.
- [x] 2.3 Thêm xóa mềm, thùng rác và khôi phục theo lô; test xác nhận FAQ con không đổi, giới hạn 100 ID và lô trùng không khôi phục gì.
- [x] 2.4 Thêm xóa vĩnh viễn theo lô cùng mọi FAQ con; test xác nhận FAQ mọi status và chủ sở hữu bị xóa, danh mục đang dùng được bỏ qua và lỗi giữa chừng không xóa gì.
- [x] 2.5 Viết `docs/ERROR_CODES.md` và Swagger cho module; đối chiếu mọi mã lỗi trong code đều có trong tài liệu.

## 3. API FAQ

- [x] 3.1 Tạo module `faqs` với phạm vi `.own`/`.all`, tạo, danh sách, chi tiết, sửa và kiểm tra trùng câu hỏi trong danh mục; test đạt cho các scenario tương ứng, gồm giới hạn `answer`.
- [x] 3.2 Thêm chuyển danh mục, đổi chủ sở hữu, công khai và ẩn; test đạt cho trường hợp thành công, trùng ở danh mục đích, chủ mới không hợp lệ và danh mục đã xóa.
- [x] 3.3 Thêm thùng rác và danh sách FAQ bị ẩn; test xác nhận mỗi FAQ thuộc đúng một danh sách, phạm vi `.own` và FAQ hiện lại khi danh mục được khôi phục.
- [x] 3.4 Thêm xóa mềm, khôi phục và xóa vĩnh viễn theo lô; test xác nhận bỏ qua ID ngoài phạm vi, lô lỗi không khôi phục gì, xóa được FAQ bị ẩn và không xóa FAQ đang dùng.
- [x] 3.5 Viết `docs/ERROR_CODES.md` và Swagger cho module; đối chiếu mọi mã lỗi trong code đều có trong tài liệu.

## 4. Kiểm tra tích hợp

- [x] 4.1 Cập nhật README với các route, quyền và lưu ý xóa vĩnh viễn danh mục; bỏ ghi chú "chưa có API quản lý FAQ" ở phần danh mục quyền.
- [x] 4.2 Chạy lint, test, build và bộ test tích hợp trên database kiểm thử dùng một lần; kiểm tra qua HTTP hai tenant không thấy dữ liệu của nhau, và user thiếu từng quyền nhận 403.
