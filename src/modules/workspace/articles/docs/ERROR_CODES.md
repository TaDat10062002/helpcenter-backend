# Mã lỗi nghiệp vụ

Response lỗi nghiệp vụ bổ sung `code` ở cấp cao nhất.

| Code | HTTP | Ý nghĩa / message |
| --- | --- | --- |
| `ARTICLE_INVALID_PAGINATION` | 400 | Invalid page or limit. |
| `ARTICLE_SAME_SECTION` | 400 | Article is already in this section. Chuyển bài vào chính section hiện tại. |
| `ARTICLE_SAME_OWNER` | 400 | User already owns this article. Chuyển bài cho chính chủ hiện tại. |
| `ARTICLE_NOT_FOUND` | 404 | Article not found. ID không tồn tại, thuộc tenant khác, ngoài phạm vi quyền `.own`; hoặc xem bài đã xóa, bài có section hay category cha đã xóa. |
| `ARTICLE_SECTION_NOT_FOUND` | 404 | Section not found. `sectionId` không tồn tại hoặc thuộc tenant khác. |
| `ARTICLE_OWNER_NOT_FOUND` | 404 | User not found. `ownerId` không tồn tại hoặc thuộc tenant khác. |
| `ARTICLE_REVISION_NOT_FOUND` | 404 | Revision not found. Bài không có phiên bản này. |
| `ARTICLE_REVISION_IN_USE` | 409 | Lưu đè lên phiên bản đang xuất bản, hoặc xóa phiên bản đang xuất bản hay toàn bộ phiên bản của bài. Không có gì thay đổi. |
| `ARTICLE_SECTION_DELETED` | 409 | Section is deleted. Section hiện tại hoặc section đích đang ở thùng rác. |
| `ARTICLE_CATEGORY_DELETED` | 409 | Category is deleted. Category của section hiện tại hoặc section đích đang ở thùng rác. |
| `ARTICLE_STATUS_NOT_ALLOWED` | 409 | Article status does not allow this operation. Thao tác trên bài trong thùng rác, hoặc gỡ xuất bản bài chưa xuất bản. |
| `ARTICLE_SLUG_LOCKED` | 409 | Slug cannot change while the article is published. Gỡ xuất bản trước khi đổi slug. |
| `ARTICLE_VERSION_CONFLICT` | 409 | Article has changed since this version. `baseVersion` hoặc `version` khác phiên bản hiện tại, hoặc `baseSavedAt`, `savedAt` khác thời điểm lưu của phiên bản đó; tải lại bài rồi thử lại. |
| `ARTICLE_OWNER_NOT_ACTIVE` | 409 | User is not active. Chủ mới không ở trạng thái `ACTIVE`. |
| `ARTICLE_TITLE_ALREADY_EXISTS` | 409 | Article title already exists. Tenant đã có bài chưa xóa trùng tiêu đề (không phân biệt hoa thường). |
| `ARTICLE_SLUG_ALREADY_EXISTS` | 409 | Article slug already exists. Tenant đã có bài chưa xóa trùng slug. |
| `ARTICLE_TITLE_OR_SLUG_ALREADY_EXISTS` | 409 | Article title or slug already exists. Unique index từ chối khi ghi đồng thời. |

Khi bài trùng không hiện trong danh sách vì section hoặc category của nó đã xóa, message của hai mã trùng có thêm `The other article is in a deleted section or category.`

Lỗi xác thực, phân quyền, UUID và validation (gồm `content` không phải chuỗi, quá 1 MB hoặc có ký tự NUL) dùng cơ chế chung. Request lớn hơn 2 MB trả 413.
