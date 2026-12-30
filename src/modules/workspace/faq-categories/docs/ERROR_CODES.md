# Mã lỗi nghiệp vụ

Response lỗi nghiệp vụ bổ sung `code` ở cấp cao nhất.

| Code                                       | HTTP | Ý nghĩa / message                                                                                                                    |
| ------------------------------------------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `FAQ_CATEGORY_INVALID_PAGINATION`          | 400  | Invalid page or limit.                                                                                                               |
| `FAQ_CATEGORY_NOT_FOUND`                   | 404  | FAQ category not found. ID không tồn tại, thuộc tenant khác, hoặc danh mục đã xóa khi xem chi tiết hay sắp xếp.                      |
| `FAQ_CATEGORY_STATUS_NOT_ALLOWED`          | 409  | FAQ category status does not allow this operation. Sửa, công khai hoặc ẩn danh mục trong thùng rác; hoặc ẩn danh mục đang `PRIVATE`. |
| `FAQ_CATEGORY_NAME_ALREADY_EXISTS`         | 409  | FAQ category name already exists. Tenant đã có danh mục FAQ chưa xóa trùng tên (không phân biệt hoa thường).                         |
| `FAQ_CATEGORY_SLUG_ALREADY_EXISTS`         | 409  | FAQ category slug already exists. Tenant đã có danh mục FAQ chưa xóa trùng slug.                                                     |
| `FAQ_CATEGORY_NAME_OR_SLUG_ALREADY_EXISTS` | 409  | FAQ category name or slug already exists. Unique index từ chối khi ghi đồng thời.                                                    |

Lỗi xác thực, phân quyền, UUID và validation dùng cơ chế chung.
