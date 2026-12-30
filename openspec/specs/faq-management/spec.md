# faq-management Specification

## Purpose

Cho phép người dùng của một tenant quản lý FAQ (câu hỏi và câu trả lời) trong danh mục FAQ: xem, tìm, tạo, sửa, chuyển danh mục, đổi chủ sở hữu, công khai hoặc ẩn, đưa vào thùng rác, khôi phục và xóa vĩnh viễn.

## Requirements

### Requirement: Cô lập tenant
Mọi thao tác FAQ MUST chỉ đọc và ghi FAQ, danh mục FAQ và user thuộc tenant trong identity hiện tại. Tenant MUST NOT nhận từ client.

#### Scenario: Truy cập FAQ của tenant khác
- **WHEN** user xem, sửa, chuyển, công khai hoặc đổi chủ bằng ID FAQ thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

#### Scenario: Dùng danh mục của tenant khác
- **WHEN** user tạo hoặc chuyển FAQ với `faqCategoryId` thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

### Requirement: Phạm vi quyền own và all
Với thao tác có cặp quyền `.own` và `.all`, user có `.all` MUST tác động được mọi FAQ của tenant; user chỉ có `.own` MUST chỉ tác động được FAQ mình đang sở hữu. Phạm vi MUST xét riêng cho từng thao tác. FAQ ngoài phạm vi được coi như không tồn tại: trả 404 với thao tác một FAQ, bỏ qua với thao tác theo lô.

#### Scenario: Danh sách chỉ có quyền own
- **WHEN** user chỉ có `faq.read.own` gọi danh sách
- **THEN** chỉ FAQ do user sở hữu được trả về và được tính vào `total`

#### Scenario: Quyền all không lan sang thao tác khác
- **WHEN** user có `faq.read.all` và `faq.update.own` sửa FAQ của người khác
- **THEN** API trả 404 và FAQ không đổi

#### Scenario: Lô có FAQ của người khác
- **WHEN** user chỉ có `faq.delete.own` xóa mềm một FAQ của mình và một FAQ của người khác
- **THEN** chỉ FAQ của mình bị xóa và `count` là 1

### Requirement: Ghi nhận người thao tác
Mỗi FAQ MUST lưu chủ sở hữu, người tạo, người sửa cuối và người xóa, lấy từ identity hiện tại khi tạo, sửa, xóa. Phản hồi MUST trả `owner`, `createdBy`, `updatedBy`, `deletedBy` gồm `id` và `name`; `deletedBy` là `null` khi chưa xóa.

#### Scenario: Tạo mới
- **WHEN** user A tạo FAQ
- **THEN** `owner`, `createdBy` và `updatedBy` là A, `deletedBy` là `null`

#### Scenario: Client tự gửi chủ sở hữu
- **WHEN** body tạo hoặc sửa có `ownerId`
- **THEN** API trả 400

### Requirement: Tạo FAQ
Hệ thống MUST tạo FAQ từ `faqCategoryId`, `question` (1–500 ký tự sau khi trim và gộp khoảng trắng) và `answer`. FAQ mới MUST có status `PRIVATE`. Danh mục không tồn tại MUST trả 404; danh mục `DELETED` MUST trả 409.

#### Scenario: Tạo thành công
- **WHEN** user có `faq.create` gửi dữ liệu hợp lệ
- **THEN** API trả 201 với FAQ `PRIVATE` trong danh mục đó

#### Scenario: Danh mục đã xóa
- **WHEN** `faqCategoryId` là danh mục `DELETED`
- **THEN** API trả 409 và không tạo FAQ

#### Scenario: Gửi kèm status
- **WHEN** body tạo có `status`
- **THEN** API trả 400

### Requirement: Câu trả lời dạng Markdown
`answer` MUST là chuỗi Markdown không rỗng, tối đa 100 KB (102.400 byte UTF-8), không chứa ký tự NUL. Hệ thống MUST lưu và trả lại nguyên văn, riêng ký tự xuống dòng được chuẩn hóa về LF.

#### Scenario: Câu trả lời không hợp lệ
- **WHEN** `answer` rỗng, chỉ có khoảng trắng, quá 100 KB, chứa ký tự NUL hoặc không phải chuỗi
- **THEN** API trả 400

#### Scenario: Lưu và đọc lại Markdown
- **WHEN** user tạo FAQ với `answer` có danh sách và liên kết Markdown
- **THEN** xem chi tiết trả lại đúng chuỗi đó

### Requirement: Không trùng câu hỏi trong danh mục
Khi tạo, sửa, chuyển danh mục và khôi phục, hệ thống MUST trả 409 nếu `question` (không phân biệt hoa thường, có phân biệt dấu) trùng một FAQ khác chưa xóa trong cùng danh mục, bất kể chủ sở hữu. FAQ `DELETED` và FAQ ở danh mục khác MUST NOT được tính. Câu trả lời không được so sánh.

#### Scenario: Trùng câu hỏi khác hoa thường
- **WHEN** danh mục đã có FAQ "Làm sao đổi mật khẩu?" và user tạo hoặc sửa FAQ thành "LÀM SAO ĐỔI MẬT KHẨU?" trong danh mục đó
- **THEN** API trả 409 và dữ liệu không đổi

#### Scenario: Trùng với FAQ đã xóa
- **WHEN** user tạo hoặc sửa FAQ thành câu hỏi chỉ trùng với một FAQ `DELETED`
- **THEN** thao tác thành công

#### Scenario: Cùng câu hỏi ở danh mục khác
- **WHEN** user tạo FAQ có câu hỏi đã có ở danh mục khác
- **THEN** FAQ được tạo

#### Scenario: Hai request tạo cùng lúc
- **WHEN** hai request tạo cùng câu hỏi trong một danh mục được gửi đồng thời
- **THEN** đúng một FAQ được tạo, request còn lại nhận 409

### Requirement: Sửa FAQ
Hệ thống MUST cho sửa từng phần `question` và `answer`. Nội dung mới MUST có hiệu lực ngay, kể cả khi FAQ đang `PUBLIC`, và MUST NOT đổi status. Danh mục, status và chủ sở hữu MUST NOT đổi qua thao tác sửa (400). FAQ `DELETED` hoặc có danh mục `DELETED` MUST trả 409.

#### Scenario: Sửa FAQ đang công khai
- **WHEN** user chỉ có `faq.update.own` sửa `answer` của FAQ `PUBLIC` của mình
- **THEN** câu trả lời mới được lưu và FAQ vẫn `PUBLIC`

#### Scenario: Gửi status hoặc danh mục
- **WHEN** body sửa có `status` hoặc `faqCategoryId`
- **THEN** API trả 400

#### Scenario: Danh mục đã xóa
- **WHEN** user sửa FAQ có danh mục `DELETED`
- **THEN** API trả 409 và FAQ không đổi

### Requirement: Danh sách FAQ
Danh sách MUST chỉ gồm FAQ chưa xóa có danh mục chưa xóa của tenant, phân trang bằng `page` (mặc định 1) và `items_per_page` (mặc định 10, từ 1 đến 100), xếp theo lần cập nhật mới nhất. Danh sách lọc được theo `status`, `faqCategoryId`, `ownerId` và `search` trong câu hỏi, không phân biệt hoa thường và dấu. Mỗi item MUST có `faqCategory` gồm `id`, `name`, `status` và MUST NOT có `answer`.

#### Scenario: Danh mục đã xóa
- **WHEN** danh mục của một FAQ `PUBLIC` bị xóa mềm
- **THEN** FAQ không có trong `items` và không được tính vào `total`

#### Scenario: Lọc chủ sở hữu ngoài phạm vi
- **WHEN** user chỉ có `faq.read.own` gọi với `ownerId` của người khác
- **THEN** `items` rỗng

#### Scenario: Tham số sai
- **WHEN** user gọi với `status=DELETED` hoặc `items_per_page=101`
- **THEN** API trả 400

### Requirement: Xem chi tiết FAQ
Hệ thống MUST trả chi tiết FAQ gồm `answer`. FAQ `DELETED` hoặc có danh mục `DELETED` MUST trả 404.

#### Scenario: Xem FAQ đang dùng
- **WHEN** user có `faq.read.all` xem FAQ chưa xóa có danh mục chưa xóa
- **THEN** API trả 200 với câu hỏi và câu trả lời

#### Scenario: Xem FAQ trong thùng rác bằng ID
- **WHEN** user xem chi tiết FAQ `DELETED`
- **THEN** API trả 404

### Requirement: Công khai và ẩn FAQ
Theo quyền `faq.publish`, hệ thống MUST chuyển mọi FAQ của tenant giữa `PRIVATE` và `PUBLIC`, không xét chủ sở hữu. Công khai FAQ đã `PUBLIC` MUST thành công mà không đổi dữ liệu. FAQ `DELETED`, FAQ có danh mục `DELETED`, hoặc ẩn FAQ đang `PRIVATE` MUST trả 409.

#### Scenario: Công khai FAQ của người khác
- **WHEN** user có `faq.publish` công khai FAQ `PRIVATE` do người khác sở hữu
- **THEN** FAQ có status `PUBLIC`

#### Scenario: Chỉ có quyền sửa
- **WHEN** user có `faq.update.all` nhưng không có `faq.publish` gọi công khai
- **THEN** API trả 403

#### Scenario: Danh mục đang ẩn
- **WHEN** user công khai FAQ trong danh mục `PRIVATE`
- **THEN** FAQ có status `PUBLIC` và status của danh mục không đổi

### Requirement: Chuyển FAQ sang danh mục khác
Theo quyền `faq.move.*`, hệ thống MUST chuyển FAQ sang danh mục đích của tenant và giữ nguyên status. FAQ `DELETED`, danh mục hiện tại hoặc danh mục đích `DELETED`, hoặc câu hỏi đã có trong danh mục đích MUST trả 409.

#### Scenario: Chuyển thành công
- **WHEN** user chuyển FAQ `PUBLIC` sang danh mục B chưa có câu hỏi đó
- **THEN** FAQ thuộc danh mục B và vẫn `PUBLIC`

#### Scenario: Danh mục đích đã có câu hỏi
- **WHEN** danh mục đích có FAQ chưa xóa cùng câu hỏi
- **THEN** API trả 409 và FAQ vẫn ở danh mục cũ

#### Scenario: Chuyển vào danh mục hiện tại
- **WHEN** danh mục đích là danh mục hiện tại của FAQ
- **THEN** API trả 400

### Requirement: Đổi chủ sở hữu FAQ
Theo quyền `faq.change_owner`, hệ thống MUST đổi chủ của mọi FAQ trong tenant sang một user `ACTIVE` cùng tenant. FAQ `DELETED` hoặc có danh mục `DELETED` MUST trả 409.

#### Scenario: Đổi thành công
- **WHEN** user đổi chủ FAQ từ A sang B
- **THEN** `owner` là B, `createdBy` không đổi, và A nếu chỉ có quyền `.own` thì không còn truy cập được FAQ

#### Scenario: Chủ mới không hợp lệ
- **WHEN** chủ mới không tồn tại hoặc thuộc tenant khác
- **THEN** API trả 404 và chủ sở hữu không đổi

#### Scenario: Chủ mới không hoạt động
- **WHEN** chủ mới thuộc tenant nhưng không `ACTIVE`
- **THEN** API trả 409 và chủ sở hữu không đổi

#### Scenario: Chuyển cho chủ hiện tại
- **WHEN** chủ mới chính là chủ hiện tại
- **THEN** API trả 400

### Requirement: Xóa mềm FAQ theo lô
Theo quyền `faq.delete.*`, hệ thống MUST chuyển các FAQ được chọn (1–100 ID không lặp) sang `DELETED` và trả số FAQ đã đổi. ID không tồn tại, ngoài phạm vi, đã xóa hoặc có danh mục `DELETED` MUST được bỏ qua.

#### Scenario: Xóa FAQ đang công khai
- **WHEN** user xóa mềm FAQ `PUBLIC`
- **THEN** FAQ là `DELETED` và có trong thùng rác

#### Scenario: Quá 100 ID
- **WHEN** lô có 101 ID
- **THEN** API trả 400 và không FAQ nào đổi

### Requirement: Thùng rác FAQ
Theo quyền `faq.trash.read.*`, hệ thống MUST trả các FAQ `DELETED`, kể cả khi danh mục cũng `DELETED`, có phân trang và lọc theo `search`, `faqCategoryId`, `ownerId`, xếp theo thời điểm xóa mới nhất. Mỗi item MUST có status của danh mục.

#### Scenario: Chỉ có quyền thùng rác của mình
- **WHEN** user chỉ có `faq.trash.read.own` gọi thùng rác
- **THEN** chỉ FAQ do user sở hữu được trả về

#### Scenario: Danh mục cũng đã xóa
- **WHEN** FAQ `DELETED` có danh mục `DELETED`
- **THEN** FAQ có trong thùng rác với `faqCategory.status` là `DELETED`

### Requirement: Danh sách FAQ bị ẩn theo danh mục
Theo quyền `faq.trash.read.*`, hệ thống MUST trả danh sách riêng các FAQ của tenant chưa bị xóa nhưng có danh mục `DELETED`, với phân trang và bộ lọc như thùng rác. Mỗi item MUST giữ status của FAQ và có `faqCategory` gồm `id`, `name`, `status`.

#### Scenario: Danh mục bị xóa mềm
- **WHEN** danh mục của một FAQ `PUBLIC` bị xóa mềm và user có `faq.trash.read.all` gọi danh sách bị ẩn
- **THEN** FAQ có trong danh sách với status `PUBLIC` và `faqCategory.status` là `DELETED`

#### Scenario: FAQ đã bị xóa riêng
- **WHEN** FAQ `DELETED` nằm trong danh mục `DELETED`
- **THEN** FAQ chỉ có trong thùng rác, không có trong danh sách bị ẩn

#### Scenario: Chỉ có quyền own
- **WHEN** user chỉ có `faq.trash.read.own` gọi danh sách bị ẩn
- **THEN** chỉ FAQ do user sở hữu được trả về

#### Scenario: Danh mục được khôi phục
- **WHEN** danh mục được khôi phục
- **THEN** FAQ không còn trong danh sách bị ẩn và có lại trong danh sách thường với status cũ

### Requirement: Khôi phục FAQ theo lô
Theo quyền `faq.restore.*`, hệ thống MUST khôi phục các FAQ `DELETED` được chọn (1–100 ID) về `PRIVATE`, bỏ qua ID không hợp lệ hoặc ngoài phạm vi, và trả số đã khôi phục. Nếu bất kỳ FAQ nào có danh mục `DELETED` hoặc gây trùng câu hỏi trong danh mục thì MUST trả 409 và không khôi phục FAQ nào.

#### Scenario: Khôi phục FAQ từng công khai
- **WHEN** FAQ từng `PUBLIC` bị xóa mềm rồi được khôi phục
- **THEN** FAQ có status `PRIVATE` và `deletedBy` là `null`

#### Scenario: Trùng khi khôi phục
- **WHEN** một FAQ trong lô trùng câu hỏi với FAQ đang dùng, hoặc với FAQ khác trong lô, ở cùng danh mục
- **THEN** API trả 409 và cả lô vẫn trong thùng rác

#### Scenario: Danh mục đang ở thùng rác
- **WHEN** lô có FAQ thuộc danh mục `DELETED`
- **THEN** API trả 409 và cả lô vẫn trong thùng rác

### Requirement: Xóa vĩnh viễn FAQ theo lô
Theo quyền `faq.purge.*`, hệ thống MUST xóa hẳn các FAQ được chọn (1–100 ID) đang `DELETED` hoặc bị ẩn vì danh mục `DELETED`, bỏ qua ID không tồn tại, ngoài phạm vi hoặc của FAQ đang dùng, và trả số đã xóa.

#### Scenario: Lô có FAQ đang dùng
- **WHEN** lô gồm một FAQ `DELETED` và một FAQ `PRIVATE` có danh mục chưa xóa
- **THEN** chỉ FAQ `DELETED` bị xóa và `count` là 1

#### Scenario: Danh mục được khôi phục trước khi xóa
- **WHEN** user chọn FAQ bị ẩn nhưng danh mục vừa được khôi phục
- **THEN** FAQ không bị xóa và không được tính vào `count`
