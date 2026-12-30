# Mã lỗi nghiệp vụ

Response lỗi nghiệp vụ bổ sung `code` ở cấp cao nhất.

| Code | HTTP | Ý nghĩa / message |
| --- | --- | --- |
| `MEDIA_INVALID_PAGINATION` | 400 | Invalid page or limit. Phân trang danh sách thư mục vượt giới hạn. |
| `MEDIA_INVALID_CURSOR` | 400 | Invalid image cursor. Cursor sai cấu trúc, hoặc thuộc thư mục hay `sort` khác. |
| `MEDIA_FOLDER_NOT_FOUND` | 404 | Media folder not found. ID không tồn tại hoặc thuộc tenant khác. |
| `MEDIA_FOLDER_NAME_ALREADY_EXISTS` | 409 | Media folder name already exists. Tenant đã có thư mục trùng tên (không phân biệt hoa thường). |
| `MEDIA_FOLDER_NOT_EMPTY` | 409 | Media folder still has images. Phải xóa hết ảnh trước khi xóa thư mục. |
| `MEDIA_IMAGE_REQUIRED` | 400 | An image file is required. Request không có trường `file`. |
| `MEDIA_IMAGE_INVALID_TYPE` | 400 | Đuôi không phải `.jpg`, `.jpeg`, `.png`, hoặc nội dung tệp không khớp đuôi. |
| `MEDIA_IMAGE_INVALID_NAME` | 400 | Tên dài hơn 255 ký tự, có ký tự điều khiển, hoặc đổi tên làm thay đổi đuôi tệp. |
| `MEDIA_IMAGE_TOO_LARGE` | 413 | Image must be 1MB or smaller. |
| `MEDIA_IMAGE_NOT_FOUND` | 404 | Media image not found. Ảnh không tồn tại hoặc không nằm trong thư mục ở đường dẫn. |
| `MEDIA_IMAGE_NAME_ALREADY_EXISTS` | 409 | An image with this name already exists in the folder. Không phân biệt hoa thường; đuôi là một phần của tên. |

Tệp vượt xa 1 MB bị chặn khi đang nhận nên trả 413 không có `code`; client nên dựa vào mã HTTP. Gửi nhiều tệp hoặc kèm trường khác ngoài `file` trả 400 không có `code`.

Khi storage lỗi hoặc chưa cấu hình, API trả 503 với message chung và không có `code`. Tải lên bị 503 thì không có ảnh nào được tạo; xóa bị 503 thì mọi ảnh vẫn còn trong danh sách, gọi lại được.

Lỗi xác thực, phân quyền, UUID và validation dùng cơ chế chung.
