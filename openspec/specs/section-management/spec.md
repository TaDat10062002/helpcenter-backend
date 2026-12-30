# section-management Specification

## Purpose

Cho phép người dùng của một tenant quản lý section nằm trong category: xem, tìm, tạo, sửa, chuyển sang category khác, đưa vào thùng rác, khôi phục và xóa vĩnh viễn.

## Requirements

### Requirement: Cô lập tenant và phân quyền

Mọi thao tác section MUST chỉ tác động section và category của tenant trong identity hiện tại, và MUST yêu cầu đúng mã quyền `section.*` tương ứng, không xét tên role.

#### Scenario: Truy cập section của tenant khác

- **WHEN** user xem, sửa, chuyển hoặc xóa vĩnh viễn bằng ID section thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

#### Scenario: Dùng category của tenant khác

- **WHEN** user tạo hoặc chuyển section với `categoryId` thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

#### Scenario: Thiếu quyền thùng rác

- **WHEN** user không có `section.trash.read` gọi danh sách thùng rác
- **THEN** API trả 403

### Requirement: Ghi nhận người thao tác

Mỗi section MUST lưu `created_by`, `updated_by` và `deleted_by` lấy từ identity hiện tại, không nhận từ client. Phản hồi MUST trả `createdBy`, `updatedBy`, `deletedBy` gồm `id` và `name`; `deletedBy` là `null` khi section chưa xóa.

#### Scenario: Tạo mới

- **WHEN** user A tạo section
- **THEN** `createdBy` và `updatedBy` là A, `deletedBy` là `null`

#### Scenario: Sửa hoặc chuyển category

- **WHEN** user B sửa hoặc chuyển section do A tạo
- **THEN** `updatedBy` là B và `createdBy` vẫn là A

#### Scenario: Xóa mềm theo lô

- **WHEN** user C xóa mềm section
- **THEN** `deletedBy` và `updatedBy` là C

#### Scenario: Khôi phục

- **WHEN** user D khôi phục section đó
- **THEN** `deletedBy` là `null` và `updatedBy` là D

#### Scenario: Client tự gửi người thao tác

- **WHEN** body tạo hoặc sửa có `created_by` hoặc `updated_by`
- **THEN** API trả 400

### Requirement: Tạo section

Hệ thống MUST tạo section từ `categoryId`, `name`, `slug` (bắt buộc) và `description` (tùy chọn). Section mới MUST có status `PRIVATE`; client không được gửi status. `name` dài 1–150 ký tự sau khi trim và gộp khoảng trắng; `slug` được chuẩn hóa như category. Category đích MUST tồn tại, thuộc tenant và khác `DELETED`.

#### Scenario: Tạo thành công

- **WHEN** user gửi `categoryId` hợp lệ, `name` "Bắt đầu nhanh", `slug` "bat-dau-nhanh"
- **THEN** API trả 201 với section `PRIVATE` thuộc category đó, và section đứng đầu danh sách mặc định

#### Scenario: Category đã xóa

- **WHEN** `categoryId` là category `DELETED`
- **THEN** API trả 409 và không tạo section

#### Scenario: Category không tồn tại

- **WHEN** `categoryId` không tồn tại
- **THEN** API trả 404

#### Scenario: Gửi kèm status

- **WHEN** body tạo có trường `status`
- **THEN** API trả 400

### Requirement: Không trùng tên và slug trong category

Khi tạo, sửa, chuyển và khôi phục, hệ thống MUST từ chối với 409 nếu `name` (không phân biệt hoa thường, có phân biệt dấu) hoặc `slug` trùng một section chưa xóa trong cùng category. Section `DELETED` không được tính. Hai category khác nhau MAY có section cùng tên và slug. Xóa mềm và xóa vĩnh viễn không kiểm tra trùng.

#### Scenario: Trùng tên khác hoa thường

- **WHEN** category đã có section "Cài đặt" và user tạo "CÀI ĐẶT" trong category đó
- **THEN** API trả 409

#### Scenario: Cùng tên ở category khác

- **WHEN** user tạo section "Cài đặt" ở category B trong khi category A đã có section đó
- **THEN** section được tạo

#### Scenario: Trùng với section trong thùng rác

- **WHEN** user tạo section trùng tên và slug với một section `DELETED` cùng category
- **THEN** section được tạo

### Requirement: Sửa section

Hệ thống MUST cho sửa từng phần `name`, `slug`, `description` và `status`. `status` chỉ nhận `PUBLIC` hoặc `PRIVATE`. Sửa MUST NOT đổi `categoryId`. Section `DELETED` hoặc có category cha `DELETED` MUST NOT sửa được. Kiểm tra trùng chạy trong category hiện tại của section.

#### Scenario: Công khai section

- **WHEN** user sửa `status` thành `PUBLIC`
- **THEN** section có status `PUBLIC` và đứng đầu danh sách mặc định

#### Scenario: Đặt status DELETED qua sửa

- **WHEN** user sửa `status` thành `DELETED`
- **THEN** API trả 400

#### Scenario: Gửi categoryId khi sửa

- **WHEN** body sửa có `categoryId`
- **THEN** API trả 400

#### Scenario: Sửa section trong thùng rác

- **WHEN** user sửa một section `DELETED`
- **THEN** API trả 409

#### Scenario: Sửa thành tên đã có

- **WHEN** user đổi tên thành tên của section khác cùng category
- **THEN** API trả 409 và section không đổi

#### Scenario: Sửa section có category cha đã xóa

- **WHEN** user sửa một section `PUBLIC` có category cha `DELETED`
- **THEN** API trả 409 và section không đổi

### Requirement: Xem chi tiết section

Hệ thống MUST trả chi tiết một section chưa xóa, có category cha chưa xóa, của tenant, gồm `category` với `id`, `name`, `status`, cùng `createdBy`, `updatedBy`, `deletedBy` và `articleCount` là số article chưa xóa của section, của mọi chủ sở hữu.

#### Scenario: Xem section đang dùng

- **WHEN** user có `section.read` xem một section `PUBLIC` hoặc `PRIVATE` có category cha chưa xóa
- **THEN** API trả 200 với chi tiết section và category cha

#### Scenario: Xem section trong thùng rác bằng ID

- **WHEN** user xem chi tiết một section `DELETED`
- **THEN** API trả 404

#### Scenario: Xem section có category cha đã xóa

- **WHEN** user xem chi tiết một section `PUBLIC` có category cha `DELETED`
- **THEN** API trả 404

#### Scenario: Xem section của tenant khác

- **WHEN** user xem bằng ID section thuộc tenant khác
- **THEN** API trả 404

### Requirement: Danh sách section có phân trang

Danh sách MUST phân trang bằng `page` (mặc định 1) và `items_per_page` (mặc định 10, từ 1 đến 100), trả `items` và `pagination` gồm `page`, `limit`, `total`, `totalPages`, `hasPrevious`, `hasNext`. Danh sách MUST chỉ gồm section `PUBLIC` và `PRIVATE` có category cha chưa xóa, xếp theo lần cập nhật mới nhất. Mỗi item MUST có `category` gồm `id`, `name`, `status` và `articleCount` là số article chưa xóa của section, của mọi chủ sở hữu.

#### Scenario: Đếm article

- **WHEN** section có một article `PUBLISHED`, một article `PRIVATE` và một article `DELETED`
- **THEN** `articleCount` là 2

#### Scenario: Lọc theo status

- **WHEN** user gọi với `status=PUBLIC`
- **THEN** chỉ section `PUBLIC` được trả về

#### Scenario: Yêu cầu status DELETED

- **WHEN** user gọi danh sách thường với `status=DELETED`
- **THEN** API trả 400

#### Scenario: Lọc theo category

- **WHEN** user gọi với `categoryId` của một category
- **THEN** chỉ section của category đó được trả về

#### Scenario: Category cha đã xóa

- **WHEN** category của một section `PUBLIC` bị xóa mềm
- **THEN** section không có trong `items` và không được tính vào `total`, kể cả khi lọc `categoryId` của category đó

#### Scenario: Phân trang sai

- **WHEN** `items_per_page=101`
- **THEN** API trả 400

### Requirement: Tìm kiếm theo tên

Tham số `search` MUST tìm chuỗi con trong `name`, không phân biệt hoa thường và dấu, kết hợp được với `status`, `categoryId` và phân trang.

#### Scenario: Gõ không dấu

- **WHEN** user gọi `search=bat dau`
- **THEN** section "Bắt đầu nhanh" có trong kết quả

### Requirement: Thùng rác section

Hệ thống MUST cung cấp danh sách riêng các section `DELETED`, có phân trang, `search`, lọc `categoryId` như danh sách thường, xếp theo thời điểm xóa mới nhất. Mỗi item MUST có `category` kèm `status` để biết category cha còn ở thùng rác hay không. Section chưa bị xóa riêng MUST NOT có trong thùng rác dù category cha là `DELETED`.

#### Scenario: Xem thùng rác

- **WHEN** user có `section.trash.read` gọi thùng rác
- **THEN** chỉ section `DELETED` của tenant được trả về

#### Scenario: Category cha đang ở thùng rác

- **WHEN** section đã bị xóa riêng và category cha cũng bị xóa mềm
- **THEN** item có `category.status` là `DELETED`

#### Scenario: Section chỉ bị ẩn theo category

- **WHEN** category của một section `PUBLIC` bị xóa mềm
- **THEN** section không có trong thùng rác section

### Requirement: Xóa mềm theo lô

Hệ thống MUST chuyển các section được chọn (1–100 ID không lặp) sang `DELETED` và trả số bản ghi đã đổi. ID không tồn tại, thuộc tenant khác, đã xóa hoặc có category cha `DELETED` MUST được bỏ qua.

#### Scenario: Lô có ID không hợp lệ

- **WHEN** lô gồm hai section đang dùng và một section đã `DELETED`
- **THEN** API trả `count` là 2

#### Scenario: Lô có section của category đã xóa

- **WHEN** lô có một section `PUBLIC` có category cha `DELETED`
- **THEN** section đó không đổi và không được tính vào `count`

#### Scenario: Quá 100 ID

- **WHEN** lô có 101 ID
- **THEN** API trả 400 và không section nào đổi

### Requirement: Khôi phục theo lô

Hệ thống MUST khôi phục các section `DELETED` được chọn (1–100) về `PRIVATE`, bỏ qua ID khác, và trả số bản ghi đã khôi phục. Nếu category cha của bất kỳ section nào là `DELETED`, hoặc có section trùng tên hoặc slug, thì MUST NOT khôi phục section nào trong lô và trả 409.

#### Scenario: Khôi phục section từng công khai

- **WHEN** section `PUBLIC` bị xóa mềm rồi được khôi phục
- **THEN** section có status `PRIVATE`

#### Scenario: Category cha đang ở thùng rác

- **WHEN** lô có section mà category cha là `DELETED`
- **THEN** API trả 409 và cả lô vẫn trong thùng rác

#### Scenario: Trùng với section đang dùng

- **WHEN** một section trong lô trùng tên với section đang dùng cùng category
- **THEN** API trả 409 và cả lô vẫn trong thùng rác

#### Scenario: Hai bản trong lô trùng nhau

- **WHEN** lô có hai section `DELETED` cùng category và cùng tên
- **THEN** API trả 409 và cả hai vẫn trong thùng rác

#### Scenario: Cùng tên nhưng khác category

- **WHEN** lô có hai section `DELETED` cùng tên ở hai category khác nhau, cả hai category đều đang dùng
- **THEN** cả hai được khôi phục

### Requirement: Chuyển section sang category khác

Hệ thống MUST chuyển một section chưa xóa, có category cha hiện tại chưa xóa, sang category đích khi category đích tồn tại, thuộc tenant và khác `DELETED`, và không có section chưa xóa trùng tên hoặc slug trong category đích. Chuyển MUST giữ nguyên `status`, cập nhật `updatedBy` và `updatedAt`.

#### Scenario: Chuyển thành công

- **WHEN** user chuyển section sang category không có section trùng
- **THEN** section thuộc category đích, giữ nguyên status và đứng đầu danh sách mặc định

#### Scenario: Trùng ở category đích

- **WHEN** category đích đã có section cùng tên hoặc cùng slug
- **THEN** API trả 409 và section vẫn ở category cũ

#### Scenario: Category đích đã xóa

- **WHEN** category đích là `DELETED`
- **THEN** API trả 409

#### Scenario: Chuyển vào chính category hiện tại

- **WHEN** `categoryId` đích bằng category hiện tại của section
- **THEN** API trả 400

#### Scenario: Chuyển section đã xóa

- **WHEN** user chuyển một section `DELETED`
- **THEN** API trả 409

#### Scenario: Category hiện tại đã xóa

- **WHEN** user chuyển một section `PUBLIC` có category cha hiện tại `DELETED`
- **THEN** API trả 409 và section vẫn ở category cũ

### Requirement: Xóa vĩnh viễn theo lô

Hệ thống MUST xóa hẳn các section được chọn (1–100 ID không lặp) đang `DELETED` hoặc bị ẩn vì category `DELETED`, bỏ qua ID không tồn tại, thuộc tenant khác hoặc của section đang dùng, và trả số bản ghi đã xóa. Mọi bài viết của các section đó, bất kể `status`, cùng mọi phiên bản MUST bị xóa vĩnh viễn trong cùng thao tác; nếu một bước lỗi thì không có gì bị xóa. `count` chỉ tính section.

#### Scenario: Lô có section đang dùng

- **WHEN** lô gồm một section `DELETED` và một section `PUBLIC`
- **THEN** chỉ section `DELETED` bị xóa và `count` là 1

#### Scenario: Section bị ẩn

- **WHEN** lô có một section `PUBLIC` nằm trong category `DELETED`
- **THEN** section cùng bài viết bị xóa hẳn, còn category không đổi

#### Scenario: Quá 100 ID

- **WHEN** lô có 101 ID
- **THEN** API trả 400 và không section nào bị xóa

#### Scenario: Section còn bài viết

- **WHEN** lô có một section `DELETED` chứa một bài `PUBLISHED` và một bài `DELETED`
- **THEN** section, cả hai bài và mọi phiên bản của chúng biến mất hẳn và `count` là 1

### Requirement: Xóa vĩnh viễn section

Hệ thống MUST xóa hẳn một section của tenant đang `DELETED` hoặc bị ẩn vì category `DELETED`, cùng mọi bài viết và phiên bản bên trong. Section đang dùng hoặc không tồn tại MUST bị từ chối với 404 và không đổi gì.

#### Scenario: Xóa section trong thùng rác

- **WHEN** user xóa vĩnh viễn một section `DELETED`
- **THEN** section biến mất hẳn khỏi thùng rác

#### Scenario: Xóa section đang dùng

- **WHEN** user xóa vĩnh viễn một section `PUBLIC`
- **THEN** API trả 404 và section vẫn còn

#### Scenario: Section còn bài viết

- **WHEN** user xóa vĩnh viễn một section `DELETED` có bài viết
- **THEN** section, các bài viết và mọi phiên bản của chúng biến mất hẳn

### Requirement: Danh sách section bị ẩn bởi category

Hệ thống MUST trả danh sách section chưa bị xóa nhưng có category `DELETED` cho người có `section.trash.read`, với phân trang và bộ lọc như thùng rác. Section đang ở `DELETED` MUST chỉ có trong thùng rác.

#### Scenario: Category bị xóa mềm

- **WHEN** category chứa một section `PUBLIC` và một section `DELETED` bị xóa mềm
- **THEN** danh sách chỉ có section `PUBLIC`, giữ nguyên status, với `category.status` là `DELETED`

#### Scenario: Category được khôi phục

- **WHEN** category được khôi phục
- **THEN** section không còn trong danh sách bị ẩn và hiện lại trong danh sách chính
