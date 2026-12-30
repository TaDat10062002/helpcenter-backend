# Mã lỗi nghiệp vụ

Response lỗi nghiệp vụ bổ sung `code` ở cấp cao nhất.

| Code                          | HTTP | Ý nghĩa / message                                                                                                           |
| ----------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------- |
| `FAQ_INVALID_PAGINATION`      | 400  | Invalid page or limit.                                                                                                      |
| `FAQ_SAME_CATEGORY`           | 400  | FAQ is already in this category. Chuyển FAQ vào chính danh mục hiện tại.                                                    |
| `FAQ_SAME_OWNER`              | 400  | User already owns this FAQ. Chuyển FAQ cho chính chủ hiện tại.                                                              |
| `FAQ_NOT_FOUND`               | 404  | FAQ not found. ID không tồn tại, thuộc tenant khác, ngoài phạm vi quyền `.own`; hoặc xem FAQ đã xóa hay có danh mục đã xóa. |
| `FAQ_CATEGORY_NOT_FOUND`      | 404  | FAQ category not found. `faqCategoryId` không tồn tại hoặc thuộc tenant khác.                                               |
| `FAQ_OWNER_NOT_FOUND`         | 404  | User not found. `ownerId` không tồn tại hoặc thuộc tenant khác.                                                             |
| `FAQ_CATEGORY_DELETED`        | 409  | FAQ category is deleted. Danh mục hiện tại hoặc danh mục đích đang ở thùng rác.                                             |
| `FAQ_STATUS_NOT_ALLOWED`      | 409  | FAQ status does not allow this operation. Thao tác trên FAQ trong thùng rác, hoặc ẩn FAQ đang `PRIVATE`.                    |
| `FAQ_OWNER_NOT_ACTIVE`        | 409  | User is not active. Chủ mới không ở trạng thái `ACTIVE`.                                                                    |
| `FAQ_QUESTION_ALREADY_EXISTS` | 409  | Question already exists in this FAQ category. Danh mục đã có FAQ chưa xóa trùng câu hỏi (không phân biệt hoa thường).       |

Lỗi xác thực, phân quyền, UUID và validation (gồm `answer` rỗng, quá 100 KB hoặc có ký tự NUL) dùng cơ chế chung.
