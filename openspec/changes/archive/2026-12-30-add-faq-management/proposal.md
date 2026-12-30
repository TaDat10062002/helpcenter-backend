# Đề xuất

## Why

Danh mục quyền đã có 26 mã `faq_category.*` và `faq.*` (change `add-faq-permissions`), nhưng chưa có dữ liệu hay API nào dùng chúng. Tenant cần quản lý câu hỏi thường gặp theo danh mục riêng, tách khỏi bài viết.

## What Changes

- Thêm bảng danh mục FAQ và FAQ, tách theo tenant.
- Thêm API danh mục FAQ: tạo, xem, tìm, sửa, sắp xếp, công khai hoặc ẩn, xóa mềm, thùng rác, khôi phục, xóa vĩnh viễn.
- Thêm API FAQ: tạo, xem, tìm, sửa, chuyển danh mục, đổi chủ sở hữu, công khai hoặc ẩn, xóa mềm, thùng rác, danh sách bị ẩn do danh mục đã xóa, khôi phục, xóa vĩnh viễn.
- Thao tác trên FAQ theo quyền `.own` và `.all` như bài viết.
- Xóa mềm danh mục không đổi FAQ con; xóa vĩnh viễn danh mục xóa luôn mọi FAQ con.

Ngoài phạm vi: phiên bản và bản nháp của FAQ, sắp xếp FAQ trong danh mục, màn hình quản trị, trang công khai và API công khai cho người đọc.

## Capabilities

### New Capabilities

- `faq-category-management`: Quản lý vòng đời, thứ tự và trạng thái công khai của danh mục FAQ trong một tenant.
- `faq-management`: Quản lý câu hỏi và câu trả lời trong danh mục FAQ, gồm chủ sở hữu, thùng rác và FAQ bị ẩn theo danh mục.

### Modified Capabilities

Không có.

## Impact

- **Phụ thuộc:** change `add-faq-permissions` phải được triển khai trước để có 26 mã quyền.
- **Database:** hai bảng và hai enum mới; không đổi bảng hiện có.
- **Backend:** hai module mới trong `src/modules/workspace`, README và tài liệu mã lỗi. Không thêm thư viện.
- **API:** chỉ thêm route dưới `/api/v1/workspace/faq-categories` và `/api/v1/workspace/faqs`.
