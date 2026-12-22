# Design

## Context

Động cơ và phạm vi: xem `proposal.md`. Hành vi: xem `specs/`.

- Module `workspace/sections` là mẫu: controller / service / repository / dto / errors / docs / test; `write()` khóa dòng tenant bằng `SELECT ... FOR UPDATE`; kiểm tra trùng trước, `P2002` là chốt chặn cuối.
- Guard chỉ kiểm tra mã quyền, không kiểm tra tenant hay chủ sở hữu của bản ghi. Module phải tự làm.
- `users` đã có unique `(id, tenant_id)` và user không bao giờ đổi tenant.
- Các update cuối trong repository section dùng `where: { id }` sau khi đã kiểm tra tenant. Với article, yêu cầu là mọi truy vấn phải có `tenant_id`, nên không chép nguyên cách này.
- Body parser của Express mặc định giới hạn khoảng 100 KB. NestJS đang dùng đã đổi lỗi vượt giới hạn thành `HttpException` 413, filter chung giữ nguyên mã này.

## Goals / Non-Goals

**Goals:**
- Database tự bảo vệ các bất biến: đúng tenant, không trùng, `category_id` luôn khớp section, phiên bản công khai luôn tồn tại.
- Người đã đọc module section hiểu được module article ngay.

**Non-Goals:**
- Không refactor module category và section ngoài phần xóa vĩnh viễn.
- Không tạo abstraction phân quyền own/all dùng chung cho module khác.

## Decisions

### 1. Hai bảng, nội dung chỉ nằm ở phiên bản

```
categories 1---n sections 1---n articles 1---n article_revisions
```

**`articles`**

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | uuid PK | |
| `tenant_id`, `category_id`, `section_id` | uuid NOT NULL | |
| `owner_id` | uuid NOT NULL | cơ sở xét quyền `.own` |
| `title`, `title_search` | varchar(255) | bản sao tiêu đề của phiên bản hiện tại |
| `slug` | varchar(255) | |
| `status` | `article_status` | `PRIVATE` (mặc định), `PUBLISHED`, `DELETED` |
| `current_version` | int NOT NULL | mặc định 1 |
| `published_version` | int NULL | |
| `created_at`, `updated_at` | timestamptz(6) | |
| `created_by`, `updated_by` | uuid NOT NULL | |
| `deleted_by` | uuid NULL | |

**`article_revisions`**

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `article_id`, `version` | uuid, int | PK `(article_id, version)` |
| `tenant_id` | uuid NOT NULL | để mọi truy vấn lọc được theo tenant |
| `title` | varchar(255) | |
| `content` | text NOT NULL | Markdown nguyên văn |
| `restored_from` | int NULL | không còn được ghi từ khi bỏ API khôi phục phiên bản |
| `created_by`, `created_at` | uuid, timestamptz(6) | |

Danh sách không đọc `content`, nên để nội dung ở bảng phiên bản giúp bảng `articles` nhẹ và không lưu hai bản của nội dung hiện tại. `title` vẫn phải có ở `articles` vì unique index cần nó. Phương án lưu `content` ở cả hai bảng bị loại vì hai nơi có thể lệch nhau.

### 2. Ràng buộc database

- FK `(tenant_id, category_id, section_id)` → `sections (tenant_id, category_id, id)`, `ON DELETE RESTRICT ON UPDATE CASCADE`. Cần unique index mới trên `sections (tenant_id, category_id, id)`.
- FK `(owner_id, tenant_id)` → `users (id, tenant_id)`, `RESTRICT`.
- FK `created_by`, `updated_by`, `deleted_by` → `users (id)`, `RESTRICT`, như section.
- Unique `articles (tenant_id, id)`; FK `article_revisions (tenant_id, article_id)` → cột này, `ON DELETE CASCADE`.
- FK `articles (id, published_version)` → `article_revisions (article_id, version)`, `ON DELETE NO ACTION`: bản công khai không thể trỏ sang phiên bản không tồn tại hay của bài khác. Khi xóa bài, phiên bản bị xóa theo trong cùng câu lệnh nên ràng buộc này không chặn.
- Unique một phần `articles (tenant_id, lower(title))` và `articles (tenant_id, slug)`, `WHERE status <> 'DELETED'`.
- CHECK `(status = 'PUBLISHED') = (published_version IS NOT NULL)`.
- CHECK `current_version >= 1 AND (published_version IS NULL OR published_version <= current_version)`.
- Index: `(tenant_id, updated_at DESC, id)`, `(tenant_id, owner_id, updated_at DESC, id)`, `(tenant_id, category_id, section_id)`.
- Bật row level security cho cả hai bảng, như `sections`.

Không đặt FK cho `current_version`: bài và phiên bản 1 tham chiếu lẫn nhau sẽ cần ràng buộc deferrable. `write()` luôn ghi cả hai trong một transaction.

### 3. `category_id` do database đồng bộ

Khi `SectionsRepository.move` đổi `sections.category_id`, `ON UPDATE CASCADE` đổi luôn `articles.category_id`. Module section không phải biết về article, và không có cách ghi nào tạo ra cặp category/section lệch nhau. Khi tạo hoặc chuyển bài, repository lấy `category_id` từ section đích.

Phương án tự cập nhật trong code bị loại vì mọi chỗ sửa section sau này đều phải nhớ làm.

### 4. Phạm vi own/all

Service nhận `ArticleScope { tenantId, actorId, ownerId? }`. Controller tính scope cho từng route từ identity và tiền tố quyền của chính route đó: có `<prefix>.all` thì không giới hạn, ngược lại `ownerId = actorId`. Repository luôn đưa `tenant_id` và `owner_id` (nếu có) vào `where`, gồm cả câu lệnh ghi cuối, nên bài ngoài phạm vi trả 404 giống bài không tồn tại.

`create`, `publish`, `unpublish` và `change_owner` không có cặp own/all nên không giới hạn chủ sở hữu.

Mọi update dùng `where` có `tenant_id` (khóa ghép `tenant_id_id` hoặc `updateMany`), không dùng `where: { id }`.

### 5. Ghi tuần tự theo tenant

Mọi thao tác ghi, gồm cả xóa mềm, chạy trong `write()`. Nhờ vậy kiểm tra trùng, kiểm tra cha và so phiên bản không bị chen ngang bởi thao tác ghi bài khác. Xóa mềm section/category không khóa tenant; nếu chen ngang thì kết quả chỉ là bài bị ẩn theo cha, vẫn hợp lệ.

### 6. Lưu phiên bản

Sửa bài chạy trong một hàm của repository:

1. Đọc bài trong phạm vi; kiểm tra status và cha.
2. So `baseVersion` với `current_version`, và `baseSavedAt` (nếu có) với thời điểm lưu của phiên bản hiện tại; lệch thì 409.
3. Nếu có slug khác hiện tại và bài đang `PUBLISHED` thì 409.
4. Kiểm tra trùng tiêu đề và slug, trừ chính bài đó.
5. So tiêu đề và nội dung mới với phiên bản hiện tại bằng so sánh chuỗi, sau khi đã chuẩn hóa xuống dòng.
6. Khác thì thêm phiên bản `current_version + 1` và cập nhật `articles`. Với `saveMode` là `CURRENT_VERSION` thì ghi đè phiên bản hiện tại, kèm `created_by` và `created_at` mới; phiên bản đó đang công khai thì 409. Chỉ slug đổi thì chỉ cập nhật `articles`. Không gì đổi thì không ghi, `updated_at` giữ nguyên.

Ghi đè giữ nguyên số phiên bản nên `version` không đủ để phát hiện sửa đồng thời. Phản hồi trả `currentVersionSavedAt` (là `created_at` của phiên bản hiện tại) để client gửi lại qua `baseSavedAt` khi sửa và `savedAt` khi xuất bản.

Xóa vĩnh viễn phiên bản chạy trong một transaction của `write()`:

1. Có phiên bản đang công khai hoặc không còn phiên bản nào thì 409.
2. Phiên bản hiện tại bị xóa thì phiên bản mới nhất còn lại lên thay; kiểm tra trùng tiêu đề trước khi đổi.
3. Còn đúng một phiên bản thì đánh số lại thành 1. `published_version` tham chiếu dòng này nên không sửa số tại chỗ được: chép sang dòng mới, trỏ bài sang dòng đó, rồi xóa dòng cũ.

### 7. API

Tiền tố `/api/v1/workspace/articles`. Route tĩnh khai báo trước `:id`.

| API | Body / query | Quyền |
|---|---|---|
| `POST /` | `sectionId, title, slug, content` | `article.create` |
| `GET /` | `page, items_per_page, search, status, categoryId, sectionId, ownerId` | `article.read.own` \| `.all` |
| `GET /trash` | như trên, không có `status` | `article.trash.read.own` \| `.all` |
| `GET /hidden` | như `/trash`, thêm `hiddenBy` (`CATEGORY` \| `SECTION`, bắt buộc) | `article.trash.read.own` \| `.all` |
| `DELETE /bulk` | `selectedIds` | `article.delete.own` \| `.all` |
| `POST /bulk-restore` | `selectedIds` | `article.restore.own` \| `.all` |
| `DELETE /bulk-purge` | `selectedIds` | `article.purge.own` \| `.all` |
| `GET /:id` | | `article.read.own` \| `.all` |
| `PATCH /:id` | `baseVersion, baseSavedAt?, saveMode?, title?, slug?, content?` | `article.update.own` \| `.all` |
| `POST /:id/move` | `sectionId` | `article.move.own` \| `.all` |
| `PATCH /:id/owner` | `ownerId` | `article.change_owner` |
| `POST /:id/publish` | `version, savedAt?` | `article.publish` |
| `POST /:id/unpublish` | | `article.publish` |
| `GET /:id/revisions` | `page, items_per_page` | `article.revision.read.own` \| `.all` |
| `GET /:id/revisions/:version` | | `article.revision.read.own` \| `.all` |
| `DELETE /:id/revisions/bulk-purge` | `versions` | `article.purge.own` \| `.all` |

`GET /api/v1/workspace/sections/hidden` (quyền `section.trash.read`, bộ lọc như thùng rác) trả section bị ẩn bởi category đã xóa.

Các route bulk dùng lại `BulkDeleteDto` (1–100 ID không lặp). Bỏ `DELETE /trash` của stub vì dọn cả thùng rác vượt giới hạn 100 bài.

Thao tác ghi trả metadata, không trả `content`: người có `article.publish` chưa chắc có quyền đọc bài.

### 8. Nội dung là Markdown

`content` là chuỗi Markdown, lưu ở cột `text`. Lý do: sau này dùng làm dữ liệu cho AI. Markdown giữ được cấu trúc tiêu đề, danh sách, bảng, khối code và đọc trực tiếp được, không cần bước chuyển đổi.

DTO đổi CRLF thành LF nhưng không trim, vì khoảng trắng có nghĩa trong Markdown. Backend kiểm tra: là chuỗi, tối đa 1.048.576 byte UTF-8 (đo bằng `Buffer.byteLength`, không phải số ký tự), không có ký tự NUL (PostgreSQL từ chối). Không phân tích cú pháp Markdown nên không cần thư viện mới.

Hai phương án bị loại:
- JSON của trình soạn thảo: phụ thuộc trình soạn thảo cụ thể và phải chuyển đổi trước khi đưa cho AI.
- HTML: cần thư viện lọc XSS và lẫn nhiều thẻ không mang nội dung.

Markdown cho phép chèn HTML thô và link `javascript:`. Backend lưu nguyên văn, nên nơi hiển thị phải tắt HTML thô hoặc lọc, và kiểm tra giao thức của link.

Change này không thêm gì cho AI. Khi có yêu cầu, module AI đọc nội dung theo `published_version`, lọc theo `tenant_id`.

`main.ts` gọi `app.useBodyParser('json', { limit: '2mb' })` sau middleware session, đúng thứ tự parser mặc định đang chạy. Giới hạn 2 MB lớn hơn 1 MB của nội dung để có chỗ cho ký tự escape trong JSON của request; vượt 2 MB thì Express trả 413.

### 9. Xóa vĩnh viễn category và section

- `CategoriesRepository.purge`: xóa bài theo `category_id` trước khi xóa section.
- `SectionsRepository.purgeMany`: chuyển vào `write()`, lấy các section `DELETED` hoặc có category `DELETED`, xóa bài theo `section_id`, rồi xóa section.
- Phiên bản bị xóa theo bài nhờ `ON DELETE CASCADE`.

FK bài → section giữ `RESTRICT` thay vì `CASCADE`, để việc mất bài viết luôn là một câu lệnh rõ ràng trong code.

### 10. Mã lỗi

| Mã | HTTP |
|---|---|
| `ARTICLE_INVALID_PAGINATION`, `ARTICLE_SAME_SECTION`, `ARTICLE_SAME_OWNER` | 400 |
| `ARTICLE_NOT_FOUND`, `ARTICLE_SECTION_NOT_FOUND`, `ARTICLE_OWNER_NOT_FOUND`, `ARTICLE_REVISION_NOT_FOUND` | 404 |
| `ARTICLE_SECTION_DELETED`, `ARTICLE_CATEGORY_DELETED` | 409 |
| `ARTICLE_STATUS_NOT_ALLOWED`, `ARTICLE_SLUG_LOCKED`, `ARTICLE_VERSION_CONFLICT`, `ARTICLE_REVISION_IN_USE`, `ARTICLE_OWNER_NOT_ACTIVE` | 409 |
| `ARTICLE_TITLE_ALREADY_EXISTS`, `ARTICLE_SLUG_ALREADY_EXISTS`, `ARTICLE_TITLE_OR_SLUG_ALREADY_EXISTS` | 409 |

Lỗi `content` đi qua validation của DTO, trả 400 theo định dạng chung. Khi bài trùng nằm trong section hoặc category đã xóa, mã lỗi giữ nguyên, chỉ thông báo nói rõ thêm.

## Risks / Trade-offs

- [Xóa vĩnh viễn section/category làm mất bài của người khác, kể cả bài đang xuất bản, dù người xóa không có `article.purge.*`] → ghi rõ trong Swagger; client cần cảnh báo trước khi gọi.
- [Phiên bản tăng không giới hạn, mỗi bản tới 1 MB] → không tạo phiên bản khi không đổi và không có tự động lưu; giới hạn số phiên bản để change sau.
- [Bài bị ẩn theo cha vẫn giữ tiêu đề và slug] → thông báo 409 nói rõ nguyên nhân.
- [Bản công khai giữ tiêu đề cũ, nên có thể trùng tiêu đề mới của bài khác] → chấp nhận; slug không trùng và bị khóa khi xuất bản, nên URL vẫn duy nhất.
- [Chuyển section có nhiều bài làm một câu update lan ra nhiều dòng] → chấp nhận; có index `(tenant_id, category_id, section_id)`.
- [Markdown chứa HTML thô hoặc link độc hại gây XSS khi hiển thị] → frontend và API công khai sau này phải render an toàn; ghi rõ trong mô tả Swagger của `content`.
- [Định dạng Markdown không biểu diễn được, như màu chữ hay gộp ô bảng, sẽ mất khi trình soạn thảo xuất ra] → chấp nhận; frontend chỉ nên bật định dạng Markdown hỗ trợ.
- [Giới hạn body 2 MB áp dụng cho mọi route] → chấp nhận; tách riêng theo route phức tạp hơn lợi ích.
- [API công khai hoặc AI sau này lấy nhầm nội dung chưa xuất bản] → phải đọc theo `published_version`, chỉ khi section và category đều `PUBLIC`.

## Migration Plan

1. Chạy migration `add_articles`: unique index trên `sections`, enum, hai bảng. Không sửa dữ liệu cũ.
2. Chạy migration `remove_article_preview_revision_restore_permissions`: xóa 4 mã quyền khỏi catalog và mọi gói. Quyền đã cấp cho tenant và role chỉ gỡ ở một tenant được chỉ định trong migration; tenant khác còn giữ bản sao cũ trong snapshot cho tới lần đổi gói tiếp theo.
3. Deploy code.

Rollback: deploy lại code cũ, giữ nguyên bảng. Khi đã có bài viết, code cũ sẽ lỗi khóa ngoại nếu xóa vĩnh viễn section hoặc category còn bài; dữ liệu không bị mất.
