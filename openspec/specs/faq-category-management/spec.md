# faq-category-management Specification

## Purpose

Cho phép người dùng của một tenant quản lý danh mục FAQ của Helpcenter: tạo, sửa, tìm kiếm, sắp xếp, công khai hoặc ẩn, đưa vào thùng rác, khôi phục và xóa vĩnh viễn.

## Requirements

### Requirement: Cô lập tenant và phân quyền
Mọi thao tác MUST chỉ đọc và ghi danh mục FAQ của tenant trong identity hiện tại, và MUST yêu cầu đúng mã quyền `faq_category.*` tương ứng, không xét tên role.

#### Scenario: Truy cập danh mục của tenant khác
- **WHEN** user xem, sửa, công khai hoặc ẩn bằng ID danh mục FAQ thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

#### Scenario: Thiếu quyền
- **WHEN** user không có `faq_category.trash.read` gọi thùng rác
- **THEN** API trả 403

### Requirement: Ghi nhận người thao tác
Mỗi danh mục FAQ MUST lưu người tạo, người cập nhật cuối và người xóa mềm, lấy từ identity hiện tại. Phản hồi MUST trả `createdBy`, `updatedBy`, `deletedBy` gồm `id` và `name`; `deletedBy` là `null` khi chưa xóa.

#### Scenario: Xóa mềm rồi khôi phục
- **WHEN** user C xóa mềm danh mục và user D khôi phục
- **THEN** sau khi xóa `deletedBy` là C, sau khi khôi phục `deletedBy` là `null` và `updatedBy` là D

#### Scenario: Client tự gửi người thao tác
- **WHEN** body tạo hoặc sửa có `created_by` hoặc `tenantId`
- **THEN** API trả 400

### Requirement: Tạo danh mục FAQ
Hệ thống MUST tạo danh mục FAQ từ `name` (1–150 ký tự sau khi trim và gộp khoảng trắng), `slug` (bắt buộc), `description` (tối đa 1000) và `icon` (tên icon Lucide), hai trường sau tùy chọn. Danh mục mới MUST có status `PRIVATE` và nằm cuối thứ tự hiển thị.

#### Scenario: Tạo thành công
- **WHEN** user có `faq_category.create` gửi `name` "Thanh toán" và `slug` "thanh-toan"
- **THEN** API trả 201 với danh mục `PRIVATE`

#### Scenario: Gửi kèm status
- **WHEN** body tạo có trường `status`
- **THEN** API trả 400

### Requirement: Chuẩn hóa slug
Hệ thống MUST làm sạch slug do client gửi: trim, bỏ dấu tiếng Việt, chuyển chữ thường, đổi chuỗi ký tự ngoài `a-z0-9` thành một `-`, cắt `-` ở hai đầu. Slug dài tối đa 180 ký tự. Backend MUST NOT tự sinh slug từ `name`.

#### Scenario: Slug có dấu và ký tự lạ
- **WHEN** client gửi slug "  Thanh  toán!! "
- **THEN** slug được lưu là `thanh-toan`

#### Scenario: Slug rỗng sau khi làm sạch
- **WHEN** client gửi slug "!!!"
- **THEN** API trả 400

### Requirement: Không trùng tên và slug trong tenant
Khi tạo, sửa và khôi phục, hệ thống MUST trả 409 nếu `name` (không phân biệt hoa thường, có phân biệt dấu) hoặc `slug` trùng một danh mục FAQ khác chưa xóa của cùng tenant. Danh mục `DELETED`, danh mục của tenant khác và category của bài viết MUST NOT được tính.

#### Scenario: Trùng slug với danh mục đang dùng
- **WHEN** user tạo hoặc sửa danh mục thành slug của một danh mục `PUBLIC` hoặc `PRIVATE` khác
- **THEN** API trả 409 và dữ liệu không đổi

#### Scenario: Trùng slug với danh mục đã xóa
- **WHEN** user tạo hoặc sửa danh mục thành slug chỉ trùng với một danh mục `DELETED`
- **THEN** thao tác thành công

#### Scenario: Cùng slug với category bài viết
- **WHEN** tenant có category bài viết slug `thanh-toan` và user tạo danh mục FAQ slug `thanh-toan`
- **THEN** danh mục FAQ được tạo

#### Scenario: Hai request tạo cùng lúc
- **WHEN** hai request tạo cùng slug được gửi đồng thời
- **THEN** đúng một danh mục được tạo, request còn lại nhận 409

### Requirement: Sửa danh mục FAQ
Hệ thống MUST cho sửa từng phần `name`, `slug`, `description` và `icon`. Status MUST NOT đổi qua thao tác sửa. Danh mục `DELETED` MUST NOT sửa được.

#### Scenario: Gửi status khi sửa
- **WHEN** user chỉ có `faq_category.update` gửi `status` là `PUBLIC`
- **THEN** API trả 400 và danh mục không đổi

#### Scenario: Sửa danh mục trong thùng rác
- **WHEN** user sửa danh mục `DELETED`
- **THEN** API trả 409

### Requirement: Công khai và ẩn danh mục FAQ
Theo quyền `faq_category.publish`, hệ thống MUST chuyển danh mục `PRIVATE` sang `PUBLIC` và ngược lại, không đổi FAQ con. Công khai danh mục đã `PUBLIC` MUST thành công mà không đổi dữ liệu. Danh mục `DELETED`, hoặc ẩn danh mục đang `PRIVATE`, MUST trả 409.

#### Scenario: Công khai danh mục
- **WHEN** user có `faq_category.publish` công khai danh mục `PRIVATE`
- **THEN** danh mục có status `PUBLIC` và status của FAQ con không đổi

#### Scenario: Chỉ có quyền sửa
- **WHEN** user có `faq_category.update` nhưng không có `faq_category.publish` gọi công khai
- **THEN** API trả 403

#### Scenario: Công khai danh mục đã xóa
- **WHEN** user công khai danh mục `DELETED`
- **THEN** API trả 409

### Requirement: Danh sách và chi tiết danh mục FAQ
Danh sách MUST chỉ gồm danh mục chưa xóa của tenant, phân trang bằng `page` (mặc định 1) và `items_per_page` (mặc định 10, từ 1 đến 100), xếp theo lần cập nhật mới nhất. Danh sách lọc được theo `status` và `search` là chuỗi con của tên, không phân biệt hoa thường và dấu. Chi tiết của danh mục `DELETED` MUST trả 404. Mỗi item của danh sách và chi tiết MUST có `faqCount` là số FAQ chưa xóa của danh mục, của mọi chủ sở hữu.

#### Scenario: Đếm FAQ
- **WHEN** danh mục có một FAQ `PUBLIC`, một FAQ `PRIVATE` và một FAQ `DELETED`
- **THEN** `faqCount` là 2

#### Scenario: Tìm không dấu
- **WHEN** user gọi `search=thanh toan`
- **THEN** danh mục "Thanh toán" có trong kết quả

#### Scenario: Yêu cầu status DELETED
- **WHEN** user gọi danh sách thường với `status=DELETED`
- **THEN** API trả 400

#### Scenario: Phân trang sai
- **WHEN** `items_per_page=101`
- **THEN** API trả 400

### Requirement: Sắp xếp danh mục FAQ
Hệ thống MUST nhận `orderedIds` (1–100 ID không lặp) và gán lại các vị trí mà những danh mục đó đang giữ theo thứ tự gửi lên. Sắp xếp MUST NOT đổi `updatedAt`.

#### Scenario: Đổi thứ tự
- **WHEN** thứ tự hiện tại là A, B, C và client gửi `[C, A, B]`
- **THEN** `position` của C, A, B tăng dần theo thứ tự đó

#### Scenario: Có ID không hợp lệ
- **WHEN** `orderedIds` chứa ID đã xóa hoặc thuộc tenant khác
- **THEN** API trả 404 và không vị trí nào đổi

### Requirement: Xóa mềm danh mục FAQ theo lô
Hệ thống MUST chuyển các danh mục được chọn (1–100 ID không lặp) sang `DELETED` và trả `count` danh mục đã đổi, bỏ qua ID không tồn tại, thuộc tenant khác hoặc đã xóa. Thao tác này MUST NOT đổi FAQ con.

#### Scenario: Danh mục có FAQ
- **WHEN** user xóa mềm danh mục có một FAQ `PUBLIC` và một FAQ `PRIVATE`
- **THEN** danh mục là `DELETED`, còn hai FAQ giữ nguyên `status`, `updatedBy` và `updatedAt`

#### Scenario: Quá 100 ID
- **WHEN** lô có 101 ID
- **THEN** API trả 400 và không danh mục nào đổi

### Requirement: Thùng rác danh mục FAQ
Hệ thống MUST cung cấp danh sách riêng các danh mục `DELETED` của tenant, có phân trang và `search` như danh sách thường, xếp theo thời điểm xóa mới nhất.

#### Scenario: Xem thùng rác
- **WHEN** user có `faq_category.trash.read` gọi thùng rác
- **THEN** chỉ danh mục `DELETED` của tenant được trả về

### Requirement: Khôi phục danh mục FAQ theo lô
Hệ thống MUST khôi phục các danh mục `DELETED` được chọn (1–100 ID) về `PRIVATE`, xếp cuối thứ tự hiển thị, bỏ qua ID khác và trả số đã khôi phục. Nếu bất kỳ danh mục nào gây trùng tên hoặc slug thì MUST trả 409 và không khôi phục danh mục nào.

#### Scenario: FAQ con hiện lại
- **WHEN** danh mục có một FAQ `PUBLIC` và một FAQ `DELETED` được khôi phục
- **THEN** FAQ `PUBLIC` có lại trong danh sách với status cũ, FAQ `DELETED` vẫn ở thùng rác

#### Scenario: Trùng khi khôi phục
- **WHEN** một danh mục trong lô trùng slug với danh mục đang dùng hoặc với danh mục khác trong lô
- **THEN** API trả 409 và cả lô vẫn trong thùng rác

### Requirement: Xóa vĩnh viễn danh mục FAQ theo lô
Hệ thống MUST xóa hẳn các danh mục `DELETED` được chọn (1–100 ID) cùng mọi FAQ con, bất kể status hay chủ sở hữu, trong một thao tác; nếu một bước lỗi thì không có gì bị xóa. Quyền `faq_category.purge` là đủ, không cần `faq.purge.*`. ID khác MUST được bỏ qua và `count` chỉ tính danh mục.

#### Scenario: Danh mục còn FAQ
- **WHEN** user xóa vĩnh viễn danh mục `DELETED` có FAQ `PUBLIC`, `PRIVATE` và `DELETED` của nhiều chủ sở hữu
- **THEN** danh mục và cả ba FAQ biến mất hẳn và `count` là 1

#### Scenario: Lô có danh mục đang dùng
- **WHEN** lô gồm một danh mục `DELETED` và một danh mục `PUBLIC`
- **THEN** chỉ danh mục `DELETED` cùng FAQ của nó bị xóa và `count` là 1
