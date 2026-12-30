# Đặc tả thay đổi

## ADDED Requirements

### Requirement: Quyền media không tách theo chủ sở hữu
Danh mục MUST có nhóm `media` gồm đúng 7 mã: `media.read`, `media.upload`, `media.update`, `media.delete`, `media.folder.create`, `media.folder.update` và `media.folder.purge`. Các mã này MUST áp dụng cho mọi thư mục và ảnh của tenant, MUST NOT có biến thể `.own` hoặc `.all`.

#### Scenario: Hiển thị nhóm media
- **WHEN** SUPERADMIN lấy danh mục quyền
- **THEN** `data` có đúng 7 phần tử `groupCode` là `media`, và không có `media.delete.own` hay `media.delete.all`

#### Scenario: Quyền xem gồm thư mục và ảnh
- **WHEN** SUPERADMIN xem mô tả của `media.read`
- **THEN** mô tả nêu quyền xem danh sách thư mục và ảnh JPG, JPEG, PNG trong thư mục; không có mã riêng để xem thư mục

#### Scenario: Cảnh báo khi cấp quyền xóa thư mục
- **WHEN** SUPERADMIN hoặc ADMIN xem mô tả của `media.folder.purge`
- **THEN** mô tả nêu rõ thư mục và toàn bộ ảnh bên trong bị xóa vĩnh viễn

### Requirement: Cấp quyền media cho gói và tenant hiện có
Khi triển khai, hệ thống MUST bảo đảm gói `HC_FREE`, `HC_PRO` và snapshot quyền của mọi tenant có đăng ký `ACTIVE` dùng hai gói này có đủ 7 mã media. Tên và mô tả media trong mọi snapshot MUST khớp danh mục mới. Hệ thống MUST NOT tự thêm mã thư mục vào role tùy chỉnh.

#### Scenario: Tenant đang hoạt động
- **WHEN** tenant có đăng ký `ACTIVE` dùng `HC_FREE` hoặc `HC_PRO` tại thời điểm triển khai
- **THEN** snapshot có đủ 7 mã media, và ADMIN của tenant có các quyền này chậm nhất khi cache danh tính hết hạn

#### Scenario: Role tùy chỉnh
- **WHEN** tenant đó có role tùy chỉnh
- **THEN** role chỉ có quyền thư mục media sau khi được gán

#### Scenario: Gói khác hoặc đăng ký chưa kích hoạt
- **WHEN** tenant dùng gói khác hoặc chỉ có đăng ký `PENDING`
- **THEN** snapshot không nhận thêm mã thư mục media

### Requirement: Chuyển đổi quyền xóa media đã cấp
Khi triển khai, mọi gói, snapshot tenant và role có `media.delete.all` MUST có `media.delete` thay thế. Role chỉ có `media.delete.own` MUST NOT tự nhận `media.delete`. Hai mã cũ MUST bị gỡ khỏi danh mục, gói, snapshot tenant và role.

#### Scenario: Role có quyền xóa mọi media
- **WHEN** role có `media.delete.all` trước khi triển khai
- **THEN** sau khi triển khai role có `media.delete` và không còn mã cũ

#### Scenario: Role chỉ có quyền xóa media của mình
- **WHEN** role chỉ có `media.delete.own` trước khi triển khai
- **THEN** sau khi triển khai role không có quyền xóa media cho đến khi ADMIN gán `media.delete`; các quyền khác của role giữ nguyên

## MODIFIED Requirements

### Requirement: Danh mục quyền gốc đầy đủ
Hệ thống MUST seed cố định đúng một bản ghi cho mỗi mã quyền trong danh mục dưới đây. Mỗi bản ghi MUST có mã duy nhất, tên hiển thị tiếng Việt, nhóm hiển thị, mô tả và thứ tự hiển thị ổn định. Danh mục này độc lập với quyền đã cấp cho vai trò hoặc tenant.

#### Scenario: Khởi tạo danh mục
- **WHEN** hệ thống được triển khai với danh mục quyền gốc
- **THEN** có đủ 95 mã quyền dưới đây, không trùng mã và không có quyền quản trị nền tảng như `tenant.create` trong danh mục

| Nhóm | Mã quyền | Tên hiển thị |
|---|---|---|
| Tổng quan | `dashboard.read` | Xem dashboard |
| Người dùng | `user.read` | Xem người dùng |
| Người dùng | `user.create` | Tạo người dùng |
| Người dùng | `user.change_role` | Đổi vai trò người dùng |
| Người dùng | `user.change_status` | Đổi trạng thái người dùng |
| Người dùng | `user.update` | Sửa người dùng |
| Người dùng | `user.delete` | Xóa mềm người dùng |
| Người dùng | `user.restore` | Khôi phục người dùng |
| Người dùng | `user.reset_password` | Đặt lại mật khẩu người dùng |
| Vai trò | `role.read` | Xem vai trò |
| Vai trò | `role.create` | Tạo vai trò |
| Vai trò | `role.update` | Sửa vai trò |
| Vai trò | `role.delete` | Xóa vai trò |
| Vai trò | `role.assign` | Gán vai trò |
| Vai trò | `role.unassign` | Gỡ vai trò |
| Category | `category.read` | Xem category |
| Category | `category.create` | Tạo category |
| Category | `category.update` | Sửa category |
| Category | `category.delete` | Xóa mềm category |
| Category | `category.restore` | Khôi phục category |
| Category | `category.reorder` | Sắp xếp category |
| Category | `category.purge` | Xóa vĩnh viễn category |
| Category | `category.trash.read` | Xem thùng rác category |
| Section | `section.read` | Xem section |
| Section | `section.create` | Tạo section |
| Section | `section.update` | Sửa section |
| Section | `section.delete` | Xóa mềm section |
| Section | `section.restore` | Khôi phục section |
| Section | `section.move` | Chuyển section sang category khác |
| Section | `section.purge` | Xóa vĩnh viễn section |
| Section | `section.trash.read` | Xem thùng rác section |
| Bài viết | `article.create` | Tạo bài viết |
| Bài viết | `article.read.own` | Xem bài viết của mình |
| Bài viết | `article.read.all` | Xem mọi bài viết |
| Bài viết | `article.update.own` | Sửa bài viết của mình |
| Bài viết | `article.update.all` | Sửa mọi bài viết |
| Bài viết | `article.delete.own` | Xóa mềm bài viết của mình |
| Bài viết | `article.delete.all` | Xóa mềm mọi bài viết |
| Bài viết | `article.restore.own` | Khôi phục bài viết của mình |
| Bài viết | `article.restore.all` | Khôi phục mọi bài viết |
| Bài viết | `article.publish` | Xuất bản hoặc gỡ xuất bản bài viết |
| Bài viết | `article.move.own` | Chuyển bài viết của mình sang section khác |
| Bài viết | `article.move.all` | Chuyển mọi bài viết sang section khác |
| Bài viết | `article.revision.read.own` | Xem lịch sử bài viết của mình |
| Bài viết | `article.revision.read.all` | Xem lịch sử mọi bài viết |
| Bài viết | `article.purge.own` | Xóa vĩnh viễn bài viết của mình |
| Bài viết | `article.purge.all` | Xóa vĩnh viễn mọi bài viết |
| Bài viết | `article.change_owner` | Chuyển quyền sở hữu bài viết |
| Bài viết | `article.trash.read.own` | Xem thùng rác bài viết của mình |
| Bài viết | `article.trash.read.all` | Xem thùng rác mọi bài viết |
| Duyệt bài | `review.submit.own` | Gửi hoặc rút duyệt bài viết của mình |
| Duyệt bài | `review.submit.all` | Gửi hoặc rút duyệt mọi bài viết |
| Duyệt bài | `review.queue.read` | Xem hàng đợi duyệt bài |
| Duyệt bài | `review.decide` | Duyệt hoặc từ chối bài viết |
| Media | `media.upload` | Tải ảnh lên |
| Media | `media.read` | Xem thư mục và ảnh |
| Media | `media.update` | Đổi tên ảnh |
| Media | `media.delete` | Xóa ảnh |
| Media | `media.folder.create` | Tạo thư mục media |
| Media | `media.folder.update` | Sửa thư mục media |
| Media | `media.folder.purge` | Xóa vĩnh viễn thư mục media |
| Cài đặt | `tenant_settings.view` | Xem cấu hình Helpcenter |
| Cài đặt | `tenant_settings.update` | Cập nhật cài đặt Helpcenter |
| Chatbot | `chatbot.settings.view` | Xem cấu hình chatbot |
| Chatbot | `chatbot.settings.update` | Cập nhật cấu hình chatbot |
| Chatbot | `chatbot.knowledge.manage` | Quản lý nguồn kiến thức chatbot |
| Chatbot | `chatbot.conversation.read` | Xem lịch sử hội thoại |
| Chatbot | `chatbot.conversation.delete` | Xóa lịch sử hội thoại |
| Chatbot | `chatbot.analytics.read` | Xem thống kê chatbot |
| Danh mục FAQ | `faq_category.read` | Xem danh mục FAQ |
| Danh mục FAQ | `faq_category.create` | Tạo danh mục FAQ |
| Danh mục FAQ | `faq_category.update` | Sửa danh mục FAQ |
| Danh mục FAQ | `faq_category.delete` | Xóa mềm danh mục FAQ |
| Danh mục FAQ | `faq_category.trash.read` | Xem thùng rác danh mục FAQ |
| Danh mục FAQ | `faq_category.restore` | Khôi phục danh mục FAQ |
| Danh mục FAQ | `faq_category.reorder` | Sắp xếp danh mục FAQ |
| Danh mục FAQ | `faq_category.purge` | Xóa vĩnh viễn danh mục FAQ |
| Danh mục FAQ | `faq_category.publish` | Công khai hoặc ẩn danh mục FAQ |
| FAQ | `faq.create` | Tạo FAQ |
| FAQ | `faq.read.own` | Xem FAQ của mình |
| FAQ | `faq.read.all` | Xem mọi FAQ |
| FAQ | `faq.update.own` | Sửa FAQ của mình |
| FAQ | `faq.update.all` | Sửa mọi FAQ |
| FAQ | `faq.delete.own` | Xóa mềm FAQ của mình |
| FAQ | `faq.delete.all` | Xóa mềm mọi FAQ |
| FAQ | `faq.trash.read.own` | Xem thùng rác FAQ của mình |
| FAQ | `faq.trash.read.all` | Xem thùng rác mọi FAQ |
| FAQ | `faq.restore.own` | Khôi phục FAQ của mình |
| FAQ | `faq.restore.all` | Khôi phục mọi FAQ |
| FAQ | `faq.purge.own` | Xóa vĩnh viễn FAQ của mình |
| FAQ | `faq.purge.all` | Xóa vĩnh viễn mọi FAQ |
| FAQ | `faq.move.own` | Chuyển FAQ của mình sang danh mục FAQ khác |
| FAQ | `faq.move.all` | Chuyển mọi FAQ sang danh mục FAQ khác |
| FAQ | `faq.change_owner` | Chuyển quyền sở hữu FAQ |
| FAQ | `faq.publish` | Công khai hoặc ẩn FAQ |

### Requirement: API đọc toàn bộ danh mục
Hệ thống MUST cung cấp `GET /api/v1/system-permissions` và MUST chỉ cho phép SUPERADMIN gọi (tài khoản đang hoạt động, session hợp lệ). API MUST trả toàn bộ bản ghi, không phân trang hay lọc, theo thứ tự nhóm và thứ tự hiển thị ổn định, trong hợp đồng response chung `{ success, data, message }`.

#### Scenario: SUPERADMIN lấy danh sách
- **WHEN** tài khoản SUPERADMIN đang hoạt động gọi GET với session hợp lệ
- **THEN** `data` là mảng 95 phần tử; mỗi phần tử có `code`, `name`, `description`, `groupCode`, `displayOrder` và kết quả được sắp xếp ổn định

#### Scenario: Danh sách không phụ thuộc quyền đang được cấp
- **WHEN** quyền trong bảng phân quyền vai trò hiện có thay đổi
- **THEN** GET vẫn trả đầy đủ 95 bản ghi của danh mục quyền gốc

#### Scenario: Không có session hợp lệ
- **WHEN** request GET thiếu session hợp lệ hoặc tài khoản không còn hoạt động
- **THEN** API trả 401 và không trả danh mục

#### Scenario: Vai trò không phải SUPERADMIN
- **WHEN** tài khoản đang hoạt động có role khác SUPERADMIN hoặc không có role gọi GET
- **THEN** API trả 403 và không trả danh mục
