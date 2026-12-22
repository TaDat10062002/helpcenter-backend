# Proposal

## Why

Catalog đã có đủ mã quyền `article.*`, category và section đã chạy thật, nhưng `ArticlesController` vẫn là stub và chưa có bảng lưu bài viết. Tenant chưa thể soạn, xuất bản hay quản lý phiên bản bài viết, là nội dung chính của Helpcenter.

## What Changes

- Thêm bảng `articles` và `article_revisions`. Bài viết lưu cả `section_id` và `category_id` (phục vụ breadcrumb).
- Thay stub `workspace/articles` bằng module thật. Mọi truy vấn giới hạn theo `tenant_id`; quyền `.own` xét theo chủ sở hữu hiện tại của bài.
- Xem danh sách, chi tiết, thùng rác, lịch sử phiên bản và nội dung một phiên bản.
- Nội dung bài viết nhận và lưu dạng Markdown, để sau này dùng được làm dữ liệu cho AI.
- Tạo, sửa, chuyển section, chuyển quyền sở hữu. Tiêu đề và slug không trùng trong cả tenant, bỏ qua bài `DELETED`.
- Xuất bản và gỡ xuất bản. Sửa bài đang xuất bản không đổi bản công khai cho tới khi xuất bản lại.
- Lưu đè phiên bản hiện tại hoặc tạo phiên bản mới; xóa vĩnh viễn phiên bản cũ.
- Bỏ quyền `article.preview.*` và `article.revision.restore.*` khỏi catalog: frontend xem trước nội dung đang soạn và mở phiên bản cũ trong trình soạn thảo, không cần API riêng.
- Xóa mềm, khôi phục, xóa vĩnh viễn theo lô, tối đa 100 bài mỗi lần.
- Xóa mềm category hoặc section không đổi bài viết; bài bị ẩn cho tới khi cha được khôi phục.
- Danh sách riêng cho bài bị ẩn bởi category hoặc section đã xóa, và section bị ẩn bởi category đã xóa; xóa vĩnh viễn được ngay từ danh sách này.
- Xóa vĩnh viễn category hoặc section kéo theo xóa vĩnh viễn mọi bài viết và phiên bản bên trong.
- **BREAKING** (chỉ với stub): bỏ `DELETE /articles/:id`, `POST /articles/:id/restore`, `DELETE /articles/:id/purge` và `DELETE /articles/trash`; thay bằng `bulk`, `bulk-restore`, `bulk-purge`. Tham số `:revisionId` (UUID) đổi thành `:version` (số).
- Ngoài phạm vi: tích hợp AI (chia đoạn, embedding, đồng bộ dữ liệu), API công khai, luồng duyệt bài (`review.*`), quản lý media, tự động lưu, so sánh phiên bản, giới hạn số phiên bản, sắp xếp bài viết, giao diện frontend.

## Capabilities

### New Capabilities
- `article-management`: quản lý bài viết của một tenant: xem, tạo, sửa, chuyển section, chuyển chủ sở hữu, xuất bản, thùng rác, khôi phục và xóa vĩnh viễn.
- `article-revisions`: lịch sử phiên bản của bài viết: ghi phiên bản, chống ghi đè, xem và xóa phiên bản.

### Modified Capabilities
- `category-management`: xóa vĩnh viễn category kéo theo bài viết và phiên bản bên trong.
- `section-management`: thêm danh sách section bị ẩn bởi category; xóa vĩnh viễn được section bị ẩn và kéo theo bài viết, phiên bản bên trong.
- `api-authorization`: articles không còn là endpoint stub.

## Impact

- Database: hai migration mới: một thêm hai bảng, một enum, một unique index trên `sections`; một gỡ 4 mã quyền `article.preview.*` và `article.revision.restore.*`. Không có mã quyền mới.
- Code: `src/modules/workspace/articles/*` (viết mới), repository của `categories` và `sections` (xóa vĩnh viễn, danh sách section bị ẩn), `src/main.ts` (giới hạn dung lượng body), `workspace.spec.ts`, bảng route trong `README.md`.
- Dependency: không thêm.
- Client: trình soạn thảo ở frontend phải đọc và xuất được Markdown, và chịu trách nhiệm hiển thị nội dung an toàn.
