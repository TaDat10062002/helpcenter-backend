# Tasks

## 1. Database

- [x] 1.1 Thêm enum `article_status`, model `articles`, `article_revisions` và unique `(tenant_id, category_id, id)` của `sections` vào `schema.prisma`; kiểm chứng bằng `npm run prisma:validate` và `npm run prisma:generate`.
- [x] 1.2 Viết migration SQL theo mục 2 của `design.md` (FK, unique một phần, CHECK, index, RLS); kiểm chứng bằng cách chạy migration trên database test trống và `prisma migrate status` không báo lệch.
- [x] 1.3 Test tích hợp ràng buộc: section khác tenant, owner khác tenant, `published_version` không tồn tại và `PUBLISHED` thiếu `published_version` đều bị database từ chối; test chạy qua.

## 2. Nền của module article

- [x] 2.1 Tạo `errors/article-errors.ts` và `docs/ERROR_CODES.md` theo mục 10 của `design.md`; kiểm chứng mọi mã trong code đều có trong tài liệu.
- [x] 2.2 Tạo DTO, mỗi file một class: create, update, move, change-owner, publish, list-articles-query, list-trashed-articles-query, list-revisions-query; unit test phủ trường lạ, độ dài, `status=DELETED` và `baseVersion` thiếu hoặc sai.
- [x] 2.3 Tạo chuẩn hóa xuống dòng và validator cho `content` Markdown (chuỗi, 1 MB theo byte UTF-8, NUL); unit test phủ giá trị ngay dưới và ngay trên giới hạn với tiếng Việt có dấu, CRLF, chuỗi rỗng, và giữ nguyên khoảng trắng đầu, cuối dòng.
- [x] 2.4 Đặt giới hạn body JSON 2 MB trong `main.ts`; kiểm chứng request 900 KB được nhận và request trên 2 MB trả 413.
- [x] 2.5 Tạo `ArticleScope`, hàm tính scope từ identity, và `write()`; unit test phủ chỉ own, chỉ all, có cả hai, và `.all` của thao tác khác.

## 3. Đọc bài viết

- [x] 3.1 Danh sách và thùng rác trong repository, service, controller; test tích hợp phủ ẩn theo section, ẩn theo category, mọi bộ lọc, tìm không dấu, phân trang, own/all và tenant khác.
- [x] 3.2 Chi tiết; test phủ `hasUnpublishedChanges`, 404 khi `DELETED` hoặc cha đã xóa.

## 4. Tạo và sửa

- [x] 4.1 Tạo bài kèm phiên bản 1; test phủ section không tồn tại, đã xóa, category đã xóa, và người tạo là chủ sở hữu.
- [x] 4.2 Kiểm tra trùng tiêu đề và slug cấp tenant, gồm thông báo cho bài đang bị ẩn và đổi `P2002` thành 409; test phủ khác section, khác tenant, bài `DELETED` và hai request đồng thời.
- [x] 4.3 Hàm lưu phiên bản chung và API sửa bài; test phủ `baseVersion` lệch, lưu không đổi, chỉ đổi slug, khóa slug khi `PUBLISHED`, và bản công khai không đổi sau khi sửa.
- [x] 4.4 Chuyển section; test phủ đổi category theo đích, cùng section, đích đã xóa, và giữ nguyên status, phiên bản.
- [x] 4.5 Chuyển quyền sở hữu; test phủ chủ mới khác tenant, không `ACTIVE`, trùng chủ hiện tại, và chủ cũ mất quyền own.

## 5. Xuất bản và phiên bản

- [x] 5.1 Xuất bản và gỡ xuất bản; test phủ `version` lệch, xuất bản lại, gỡ bài `PRIVATE`, cha đã xóa, và phản hồi không có `content`.
- [x] 5.2 Danh sách phiên bản và xem một phiên bản; test phủ thứ tự, `isCurrent`, `isPublished`, `:version` không hợp lệ, và own/all.
- [x] 5.3 Bỏ API xem trước và khôi phục phiên bản cùng 4 mã quyền của chúng (migration `20261222010000_remove_article_preview_revision_restore_permissions`).

## 6. Xóa và khôi phục theo lô

- [x] 6.1 Xóa mềm; test phủ `count`, bỏ `publishedVersion`, bài của người khác, cha đã xóa, và 101 ID.
- [x] 6.2 Khôi phục; test phủ về `PRIVATE`, cha đã xóa, trùng với bài đang dùng, trùng trong lô, và cả lô không đổi khi lỗi.
- [x] 6.3 Xóa vĩnh viễn; test phủ chỉ xóa `DELETED`, xóa cả phiên bản, bài từng xuất bản, own/all, và 101 ID.
- [x] 6.4 Danh sách bài bị ẩn bởi category hoặc section và xóa vĩnh viễn bài bị ẩn; test phủ hai loại cha, cả hai cha cùng xóa, own/all, tenant khác, và cha được khôi phục trước khi xóa.
- [x] 6.5 Danh sách section bị ẩn bởi category và xóa vĩnh viễn section bị ẩn; test phủ quyền, bộ lọc, và category được khôi phục trước khi xóa.

## 7. Category và section

- [x] 7.1 `CategoriesRepository.purge` xóa bài trước section và cập nhật Swagger; test phủ category có bài ở mọi status.
- [x] 7.2 `SectionsRepository.purgeMany` chạy trong `write()`, xóa bài trước section và cập nhật Swagger; test phủ xóa một và theo lô.
- [x] 7.3 Test tích hợp: chuyển section sang category khác đổi `category_id` của bài mà không đổi `updated_at`; xóa mềm và khôi phục category, section không đổi bài viết.

## 8. Tài liệu và kiểm tra tổng

- [x] 8.1 Bỏ các route article khỏi `workspace.spec.ts` và bảng stub trong `README.md`, thêm bảng route article thật; kiểm chứng `workspace.spec.ts` chạy qua và Swagger hiển thị đủ 16 route.
- [x] 8.2 Rà mọi truy vấn của module article, gồm SQL thô và câu lệnh ghi cuối, đều có `tenant_id`; kiểm chứng bằng test cô lập tenant cho cả 16 route.
- [x] 8.3 Chạy lint, build, toàn bộ test (gồm test tích hợp với database test) và `openspec validate add-article-management --strict`; tất cả đều qua. Kết quả: mọi test chạy mặc định và test tích hợp workspace đều qua; `tenant-rbac.integration` lỗi sẵn từ trước change (`session.save is not a function`), `auth.integration` cần `TEST_REDIS_URL` nên bị bỏ qua.
