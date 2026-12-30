# Thiết kế

## Context

Xem `proposal.md` về mục đích. Module `categories`, `sections` và `articles` đã có sẵn mẫu cho hầu hết hành vi cần làm: khóa theo tenant khi ghi, unique index bỏ qua bản ghi `DELETED`, phạm vi `.own`/`.all`, thùng rác và danh sách bị ẩn theo cha.

## Goals / Non-Goals

**Goals:** dùng lại quy ước hiện có để API FAQ hoạt động giống các module nội dung khác.

**Non-Goals:** gộp code chung với `categories` hoặc `articles`; lưu phiên bản FAQ; chống ghi đè khi hai người cùng sửa (lần lưu sau thắng, như category).

## Decisions

1. **Bảng riêng `faq_categories` và `faqs`.** Không thêm cột loại vào `categories`, vì danh mục FAQ có mã quyền, quy tắc công khai và không gian slug riêng.
2. **Câu hỏi và câu trả lời nằm trong `faqs`.** Không có bảng phiên bản, nên sửa FAQ `PUBLIC` có hiệu lực ngay. Phương án có bản nháp như bài viết đã bị loại để giữ tính năng đơn giản.
3. **Chống trùng bằng unique index một phần.** `faq_categories`: `(tenant_id, lower(name))` và `(tenant_id, slug)`; `faqs`: `(tenant_id, faq_category_id, lower(question))`; đều có điều kiện `status <> 'DELETED'`. Repository kiểm tra trước để trả lỗi rõ; vi phạm index khi ghi đồng thời cũng trả 409.
4. **Khóa dòng tenant khi ghi.** Mỗi thao tác ghi chạy trong transaction khóa dòng `tenants` như các module hiện có, để kiểm tra trùng, vị trí và trạng thái danh mục cha luôn đúng.
5. **Khóa ngoại kép theo tenant.** `faqs(tenant_id, faq_category_id)` trỏ tới `faq_categories(tenant_id, id)`, `faqs(owner_id, tenant_id)` trỏ tới `users(id, tenant_id)`, đều `ON DELETE RESTRICT`. Xóa vĩnh viễn danh mục xóa FAQ con rồi xóa danh mục trong cùng transaction, không dựa vào cascade ngầm.
6. **Status đổi bằng route riêng.** DTO sửa không nhận `status`, để `faq_category.publish` và `faq.publish` là quyền duy nhất đổi trạng thái công khai. Danh mục bài viết vẫn đổi status qua sửa; khác biệt này là chủ ý.
7. **FAQ bị ẩn được suy ra khi truy vấn.** Không lưu cờ "bị ẩn". Mỗi FAQ thuộc đúng một danh sách:

| Status FAQ | Danh mục chưa xóa | Danh mục `DELETED` |
|---|---|---|
| `PUBLIC`, `PRIVATE` | Danh sách thường | Danh sách bị ẩn |
| `DELETED` | Thùng rác | Thùng rác |

8. **Dùng `faq.trash.read.*` cho danh sách bị ẩn.** Giống bài viết, không cần mã quyền mới. FAQ chỉ có một cha nên không cần tham số `hiddenBy`.
9. **`answer` không có trong danh sách và phản hồi của thao tác ghi khác tạo, sửa.** Giảm kích thước response; client lấy câu trả lời ở chi tiết.
10. **Bật row level security** trên hai bảng mới, không thêm policy, như các bảng nội dung hiện có.

### Cột chính

| Bảng | Cột |
|---|---|
| `faq_categories` | `id`, `tenant_id`, `name` (150), `name_search` (150), `slug` (180), `description` (1000), `icon` (64), `status`, `position`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_by` |
| `faqs` | `id`, `tenant_id`, `faq_category_id`, `owner_id`, `question` (500), `question_search` (500), `answer` (text), `status`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_by` |

Hai enum `faq_category_status` và `faq_status` đều gồm `PUBLIC`, `PRIVATE`, `DELETED`.

### Route

Tiền tố `/api/v1/workspace`. Route tĩnh phải khai báo trước `:id`.

| Route | Quyền |
|---|---|
| `POST /faq-categories` | `faq_category.create` |
| `GET /faq-categories`, `GET /faq-categories/:id` | `faq_category.read` |
| `GET /faq-categories/trash` | `faq_category.trash.read` |
| `PATCH /faq-categories/reorder` | `faq_category.reorder` |
| `PATCH /faq-categories/:id` | `faq_category.update` |
| `POST /faq-categories/:id/publish`, `POST /faq-categories/:id/unpublish` | `faq_category.publish` |
| `DELETE /faq-categories/bulk` | `faq_category.delete` |
| `POST /faq-categories/bulk-restore` | `faq_category.restore` |
| `DELETE /faq-categories/bulk-purge` | `faq_category.purge` |
| `POST /faqs` | `faq.create` |
| `GET /faqs`, `GET /faqs/:id` | `faq.read.own` hoặc `faq.read.all` |
| `GET /faqs/trash`, `GET /faqs/hidden` | `faq.trash.read.own` hoặc `faq.trash.read.all` |
| `PATCH /faqs/:id` | `faq.update.own` hoặc `faq.update.all` |
| `POST /faqs/:id/move` | `faq.move.own` hoặc `faq.move.all` |
| `PATCH /faqs/:id/owner` | `faq.change_owner` |
| `POST /faqs/:id/publish`, `POST /faqs/:id/unpublish` | `faq.publish` |
| `DELETE /faqs/bulk` | `faq.delete.own` hoặc `faq.delete.all` |
| `POST /faqs/bulk-restore` | `faq.restore.own` hoặc `faq.restore.all` |
| `DELETE /faqs/bulk-purge` | `faq.purge.own` hoặc `faq.purge.all` |

## Risks / Trade-offs

- [User chỉ có `faq.update.own` đổi được nội dung đang công khai] → Chấp nhận khi bỏ phiên bản; tài liệu API ghi rõ.
- [`faq_category.purge` xóa vĩnh viễn FAQ của người khác] → Chỉ áp dụng cho danh mục đã ở thùng rác; tài liệu API và hộp thoại xác nhận sau này phải nêu rõ.
- [Lần lưu sau ghi đè lần trước] → Chấp nhận như category; có thể thêm kiểm tra thời điểm cập nhật sau.
- [Khóa tenant làm các thao tác ghi của một tenant chạy lần lượt] → Giống các module hiện có.

## Migration Plan

1. Triển khai migration của `add-faq-permissions`, rồi migration tạo hai bảng (tên thư mục phải xếp sau), rồi backend.
2. Rollback: triển khai lại backend cũ, sau đó xóa hai bảng và hai enum. Dữ liệu FAQ đã nhập sẽ mất, nên sao lưu trước.
