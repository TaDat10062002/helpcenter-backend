# article-management Specification

## Purpose

Cho phép người dùng của một tenant quản lý bài viết nằm trong section: xem, tìm, tạo, sửa, chuyển section, chuyển chủ sở hữu, xuất bản, đưa vào thùng rác, khôi phục và xóa vĩnh viễn.

## Requirements

### Requirement: Cô lập tenant
Mọi thao tác bài viết MUST chỉ đọc và ghi bài viết, phiên bản, section, category và user thuộc tenant trong identity hiện tại.

#### Scenario: Truy cập bài viết của tenant khác
- **WHEN** user xem, sửa, chuyển, xuất bản hoặc đổi chủ bằng ID bài viết thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

#### Scenario: Lô có ID của tenant khác
- **WHEN** lô xóa mềm có một bài của tenant hiện tại và một bài của tenant khác
- **THEN** chỉ bài của tenant hiện tại bị xóa và `count` là 1

#### Scenario: Dùng section của tenant khác
- **WHEN** user tạo hoặc chuyển bài với `sectionId` thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

### Requirement: Phạm vi quyền own và all
Với thao tác có cặp quyền `.own` và `.all`, user có `.all` MUST tác động được mọi bài của tenant; user chỉ có `.own` MUST chỉ tác động được bài mà mình đang là chủ sở hữu. Phạm vi MUST xét riêng cho từng thao tác. Bài ngoài phạm vi được coi như không tồn tại: trả 404 với thao tác một bài, bỏ qua với thao tác theo lô.

#### Scenario: Danh sách chỉ có quyền own
- **WHEN** user chỉ có `article.read.own` gọi danh sách
- **THEN** chỉ bài do user làm chủ được trả về và được tính vào `total`

#### Scenario: Sửa bài của người khác
- **WHEN** user chỉ có `article.update.own` sửa bài do người khác làm chủ
- **THEN** API trả 404 và bài không đổi

#### Scenario: Quyền all không lan sang thao tác khác
- **WHEN** user có `article.read.all` và `article.update.own` sửa bài do người khác làm chủ
- **THEN** API trả 404 và bài không đổi

#### Scenario: Lô có bài của người khác
- **WHEN** user chỉ có `article.delete.own` xóa mềm một bài của mình và một bài của người khác
- **THEN** chỉ bài của mình bị xóa và `count` là 1

### Requirement: Quyền áp dụng cho mọi bài của tenant
Xuất bản, gỡ xuất bản (`article.publish`) và chuyển quyền sở hữu (`article.change_owner`) MUST áp dụng cho mọi bài của tenant, không xét chủ sở hữu. Phản hồi của các thao tác ghi MUST NOT chứa nội dung bài viết.

#### Scenario: Xuất bản bài của người khác
- **WHEN** user có `article.publish` xuất bản bài do người khác làm chủ
- **THEN** bài được xuất bản và phản hồi không có `content`

### Requirement: Ghi nhận người thao tác
Mỗi bài MUST lưu chủ sở hữu, người tạo, người sửa cuối và người xóa. Người tạo, sửa, xóa lấy từ identity hiện tại, không nhận từ client. Phản hồi MUST trả `owner`, `createdBy`, `updatedBy`, `deletedBy` gồm `id` và `name`; `deletedBy` là `null` khi bài chưa xóa.

#### Scenario: Tạo mới
- **WHEN** user A tạo bài
- **THEN** `owner`, `createdBy` và `updatedBy` là A, `deletedBy` là `null`

#### Scenario: Người khác sửa bài
- **WHEN** user B sửa bài do A tạo
- **THEN** `updatedBy` là B, còn `owner` và `createdBy` vẫn là A

#### Scenario: Client tự gửi chủ sở hữu
- **WHEN** body tạo hoặc sửa có `ownerId`
- **THEN** API trả 400

### Requirement: Tạo bài viết
Hệ thống MUST tạo bài từ `sectionId`, `title` (1–255 ký tự sau khi trim và gộp khoảng trắng), `slug` (chuẩn hóa như section, tối đa 255) và `content`. Bài mới MUST có status `PRIVATE` và phiên bản 1. Section đích và category của nó MUST khác `DELETED`. Client không được gửi status hoặc `categoryId`.

#### Scenario: Tạo thành công
- **WHEN** user có `article.create` gửi dữ liệu hợp lệ
- **THEN** API trả 201 với bài `PRIVATE`, `currentVersion` là 1, `publishedVersion` là `null` và category là category của section đó

#### Scenario: Section đã xóa
- **WHEN** `sectionId` là section `DELETED`, hoặc section có category `DELETED`
- **THEN** API trả 409 và không tạo bài

#### Scenario: Section không tồn tại
- **WHEN** `sectionId` không tồn tại
- **THEN** API trả 404

#### Scenario: Gửi kèm status hoặc categoryId
- **WHEN** body tạo có `status` hoặc `categoryId`
- **THEN** API trả 400

### Requirement: Nội dung bài viết dạng Markdown
`content` MUST là một chuỗi Markdown, được lưu và trả lại nguyên văn; riêng ký tự xuống dòng được chuẩn hóa về LF. Hệ thống MUST NOT chuyển nội dung sang định dạng khác.

#### Scenario: Lưu và đọc lại Markdown
- **WHEN** user tạo bài với `content` có tiêu đề, danh sách, bảng và khối code Markdown
- **THEN** xem chi tiết trả lại đúng chuỗi đó, gồm cả khoảng trắng đầu dòng và cuối dòng

#### Scenario: Xuống dòng kiểu Windows
- **WHEN** `content` dùng CRLF
- **THEN** nội dung được lưu với LF

#### Scenario: Nội dung không phải chuỗi
- **WHEN** `content` là object, mảng, số hoặc `null`
- **THEN** API trả 400

### Requirement: Giới hạn nội dung bài viết
`content` MUST có dung lượng tối đa 1 MB (1.048.576 byte UTF-8) và không chứa ký tự NUL. Chuỗi rỗng được chấp nhận. Nội dung không hợp lệ MUST bị từ chối với lỗi phía client, không phải lỗi 500.

#### Scenario: Nội dung lớn nhưng hợp lệ
- **WHEN** `content` có dung lượng 900 KB
- **THEN** bài được lưu

#### Scenario: Nội dung quá 1 MB
- **WHEN** `content` vượt 1 MB nhưng request còn trong giới hạn body
- **THEN** API trả 400

#### Scenario: Request vượt giới hạn body
- **WHEN** request lớn hơn giới hạn body của server
- **THEN** API trả 413

#### Scenario: Nội dung có ký tự NUL
- **WHEN** `content` chứa ký tự NUL
- **THEN** API trả 400

#### Scenario: Bài chưa có nội dung
- **WHEN** user tạo bài với `content` là chuỗi rỗng
- **THEN** bài được tạo

### Requirement: Không trùng tiêu đề và slug trong tenant
Khi tạo, sửa và khôi phục bài, hệ thống MUST trả 409 nếu `title` (không phân biệt hoa thường, có phân biệt dấu) hoặc `slug` trùng một bài khác `DELETED` của tenant, bất kể section, category hay chủ sở hữu. Bài bị ẩn do section hoặc category cha đã xóa vẫn được tính. Bài `DELETED` không được tính.

#### Scenario: Trùng ở section khác
- **WHEN** section A có bài "Cài đặt" và user tạo bài "CÀI ĐẶT" trong section B
- **THEN** API trả 409

#### Scenario: Trùng với bài trong thùng rác
- **WHEN** user tạo bài trùng tiêu đề và slug với một bài `DELETED`
- **THEN** bài được tạo

#### Scenario: Cùng tiêu đề ở tenant khác
- **WHEN** tenant khác đã có bài cùng tiêu đề và slug
- **THEN** bài được tạo

#### Scenario: Trùng với bài đang bị ẩn
- **WHEN** user tạo bài trùng tiêu đề với bài `PRIVATE` nằm trong section `DELETED`
- **THEN** API trả 409 và thông báo nói rõ bài trùng nằm trong section hoặc category đã xóa

#### Scenario: Hai request tạo cùng lúc
- **WHEN** hai request tạo cùng tiêu đề được gửi đồng thời
- **THEN** đúng một bài được tạo, request còn lại nhận 409

### Requirement: Sửa bài viết
Hệ thống MUST cho sửa từng phần `title`, `slug` và `content`. Bài `DELETED`, hoặc có section hay category cha `DELETED`, MUST NOT sửa được (409). Status, section và chủ sở hữu MUST NOT đổi qua thao tác sửa.

#### Scenario: Sửa thành tiêu đề đã có
- **WHEN** user đổi tiêu đề thành tiêu đề của bài khác trong tenant
- **THEN** API trả 409 và bài không đổi

#### Scenario: Giữ nguyên tiêu đề của chính bài
- **WHEN** user gửi lại đúng tiêu đề hiện tại cùng nội dung mới
- **THEN** bài được cập nhật

#### Scenario: Gửi status hoặc sectionId
- **WHEN** body sửa có `status` hoặc `sectionId`
- **THEN** API trả 400

#### Scenario: Category cha đã xóa
- **WHEN** user sửa bài có category cha `DELETED`
- **THEN** API trả 409 và bài không đổi

### Requirement: Khóa slug khi đang xuất bản
Slug của bài `PUBLISHED` MUST NOT đổi được; muốn đổi phải gỡ xuất bản trước.

#### Scenario: Đổi slug bài đang xuất bản
- **WHEN** user sửa slug của bài `PUBLISHED` thành giá trị khác
- **THEN** API trả 409 và không trường nào của bài đổi

#### Scenario: Gửi lại slug cũ
- **WHEN** user sửa bài `PUBLISHED` với slug giống hiện tại và nội dung mới
- **THEN** nội dung mới được lưu

### Requirement: Danh sách bài viết
Danh sách MUST chỉ gồm bài khác `DELETED` có cả section và category đều khác `DELETED`. Danh sách phân trang bằng `page` (mặc định 1) và `items_per_page` (mặc định 10, từ 1 đến 100), xếp theo lần cập nhật mới nhất. Mỗi item MUST có `section` và `category` gồm `id`, `name`, `status`, và MUST NOT có `content`.

#### Scenario: Section đã xóa
- **WHEN** section của một bài `PUBLISHED` bị xóa mềm
- **THEN** bài không có trong `items` và không được tính vào `total`

#### Scenario: Category đã xóa
- **WHEN** category của một bài bị xóa mềm còn section vẫn đang dùng
- **THEN** bài không có trong `items`, kể cả khi lọc theo `categoryId` đó

#### Scenario: Yêu cầu status DELETED
- **WHEN** user gọi danh sách thường với `status=DELETED`
- **THEN** API trả 400

#### Scenario: Phân trang sai
- **WHEN** `items_per_page=101`
- **THEN** API trả 400

### Requirement: Lọc và tìm kiếm bài viết
Danh sách MUST lọc được theo `status`, `categoryId`, `sectionId`, `ownerId` và tìm theo `search` là chuỗi con của tiêu đề, không phân biệt hoa thường và dấu. Các điều kiện kết hợp được với nhau và không mở rộng phạm vi quyền.

#### Scenario: Gõ không dấu
- **WHEN** user gọi `search=cai dat`
- **THEN** bài "Cài đặt ứng dụng" có trong kết quả

#### Scenario: Lọc chủ sở hữu ngoài phạm vi
- **WHEN** user chỉ có `article.read.own` gọi với `ownerId` của người khác
- **THEN** `items` rỗng

### Requirement: Xem chi tiết bài viết
Hệ thống MUST trả chi tiết bài gồm nội dung của phiên bản hiện tại, `currentVersion`, `publishedVersion` và `hasUnpublishedChanges`. Bài `DELETED` hoặc có section hay category cha `DELETED` MUST trả 404.

#### Scenario: Bài có thay đổi chưa xuất bản
- **WHEN** bài xuất bản ở phiên bản 2 rồi được sửa thành phiên bản 3
- **THEN** chi tiết trả nội dung phiên bản 3, `publishedVersion` là 2 và `hasUnpublishedChanges` là `true`

#### Scenario: Xem bài trong thùng rác bằng ID
- **WHEN** user xem chi tiết bài `DELETED`
- **THEN** API trả 404

### Requirement: Xuất bản bài viết
Hệ thống MUST xuất bản đúng phiên bản hiện tại khi `version` client gửi khớp với nó; nếu không khớp MUST trả 409. Bài `DELETED` hoặc có section hay category cha `DELETED` MUST NOT xuất bản được (409). Xuất bản lại phiên bản đang công khai MUST thành công mà không đổi dữ liệu.

#### Scenario: Xuất bản lần đầu
- **WHEN** user xuất bản bài `PRIVATE` với `version` là phiên bản hiện tại
- **THEN** bài có status `PUBLISHED` và `publishedVersion` là phiên bản đó

#### Scenario: Bài vừa bị sửa
- **WHEN** user gửi `version` 3 nhưng phiên bản hiện tại đã là 4
- **THEN** API trả 409 và bản công khai không đổi

### Requirement: Sửa không đổi bản công khai
Sửa bài `PUBLISHED` MUST giữ nguyên status và phiên bản công khai cho tới khi bài được xuất bản lại.

#### Scenario: Sửa bài đang xuất bản
- **WHEN** user chỉ có `article.update.own` sửa nội dung bài `PUBLISHED` của mình
- **THEN** `currentVersion` tăng, còn `publishedVersion` và status không đổi

### Requirement: Gỡ xuất bản bài viết
Hệ thống MUST chuyển bài `PUBLISHED` về `PRIVATE` và bỏ phiên bản công khai, giữ nguyên phiên bản hiện tại và lịch sử.

#### Scenario: Gỡ xuất bản
- **WHEN** user có `article.publish` gỡ xuất bản bài `PUBLISHED`
- **THEN** status là `PRIVATE`, `publishedVersion` là `null` và `currentVersion` không đổi

#### Scenario: Bài chưa xuất bản
- **WHEN** user gỡ xuất bản bài `PRIVATE`
- **THEN** API trả 409

### Requirement: Chuyển bài sang section khác
Hệ thống MUST chuyển bài sang section đích thuộc tenant khi section đích, category của nó và section, category hiện tại đều khác `DELETED`. Category của bài MUST đổi theo section đích. Chuyển MUST giữ nguyên status và phiên bản.

#### Scenario: Chuyển sang section thuộc category khác
- **WHEN** user chuyển bài sang section của category B
- **THEN** bài có `section` là section đích, `category` là B, status và phiên bản không đổi

#### Scenario: Chuyển vào section hiện tại
- **WHEN** `sectionId` đích là section hiện tại của bài
- **THEN** API trả 400

#### Scenario: Section đích đã xóa
- **WHEN** section đích hoặc category của nó là `DELETED`
- **THEN** API trả 409 và bài vẫn ở section cũ

#### Scenario: Chuyển bài trong thùng rác
- **WHEN** user chuyển bài `DELETED`
- **THEN** API trả 409

### Requirement: Category của bài theo section
Khi một section được chuyển sang category khác, category của mọi bài trong section, bất kể status, MUST đổi theo trong cùng thao tác. Thời điểm và người cập nhật của bài MUST NOT đổi.

#### Scenario: Chuyển section có bài viết
- **WHEN** section có hai bài được chuyển từ category A sang B
- **THEN** cả hai bài có category B và `updatedAt` không đổi

### Requirement: Chuyển quyền sở hữu
Hệ thống MUST đổi chủ sở hữu bài sang một user `ACTIVE` cùng tenant. Bài `DELETED` hoặc có section hay category cha `DELETED` MUST NOT đổi chủ được (409).

#### Scenario: Chuyển thành công
- **WHEN** user có `article.change_owner` chuyển bài từ A sang B
- **THEN** `owner` là B, `createdBy` không đổi, và A nếu chỉ có quyền `.own` thì không còn truy cập được bài

#### Scenario: Chủ mới không hợp lệ
- **WHEN** chủ mới không tồn tại hoặc thuộc tenant khác
- **THEN** API trả 404 và chủ sở hữu không đổi

#### Scenario: Chủ mới không hoạt động
- **WHEN** chủ mới thuộc tenant nhưng không ở trạng thái `ACTIVE`
- **THEN** API trả 409 và chủ sở hữu không đổi

#### Scenario: Chuyển cho chủ hiện tại
- **WHEN** chủ mới chính là chủ hiện tại
- **THEN** API trả 400

### Requirement: Thùng rác bài viết
Thùng rác MUST chỉ gồm bài bị xóa riêng (`DELETED`), kể cả khi section hoặc category cha cũng `DELETED`. Thùng rác hỗ trợ phân trang, `search`, `categoryId`, `sectionId`, `ownerId` như danh sách thường, xếp theo thời điểm xóa mới nhất, và trả status của section và category.

#### Scenario: Section cha cũng bị xóa
- **WHEN** bài đã bị xóa riêng và section của nó cũng bị xóa mềm
- **THEN** bài có trong thùng rác với `section.status` là `DELETED`

#### Scenario: Bài chỉ bị ẩn theo cha
- **WHEN** section hoặc category của bài `PRIVATE` bị xóa mềm
- **THEN** bài không có trong thùng rác

#### Scenario: Chỉ có quyền thùng rác của mình
- **WHEN** user chỉ có `article.trash.read.own` gọi thùng rác
- **THEN** chỉ bài do user làm chủ được trả về

### Requirement: Danh sách bài viết bị ẩn theo cha
Hệ thống MUST trả danh sách bài chưa bị xóa nhưng có category `DELETED` (`hiddenBy=CATEGORY`) hoặc section `DELETED` (`hiddenBy=SECTION`), theo quyền `article.trash.read.*`, với phân trang và bộ lọc như thùng rác. `hiddenBy` thiếu hoặc sai MUST trả 400. Bài có cả hai cha `DELETED` có trong cả hai danh sách.

#### Scenario: Bài bị ẩn bởi category
- **WHEN** category của một bài `PUBLISHED` bị xóa mềm và user gọi `hiddenBy=CATEGORY`
- **THEN** bài có trong danh sách với status `PUBLISHED` và `category.status` là `DELETED`

#### Scenario: Bài đã bị xóa riêng
- **WHEN** bài `DELETED` nằm trong section `DELETED`
- **THEN** bài chỉ có trong thùng rác, không có trong danh sách bài bị ẩn

### Requirement: Xóa mềm cha không đổi bài viết
Xóa mềm hoặc khôi phục category hay section MUST NOT đổi status, phiên bản, người cập nhật hay thời điểm cập nhật của bài viết.

#### Scenario: Xóa rồi khôi phục section
- **WHEN** section có một bài `PUBLISHED` và một bài `PRIVATE` bị xóa mềm rồi được khôi phục
- **THEN** hai bài hiện lại trong danh sách với status cũ

### Requirement: Xóa mềm bài viết theo lô
Hệ thống MUST chuyển các bài được chọn (1–100 ID không lặp) sang `DELETED`, bỏ phiên bản công khai và trả số bài đã đổi. ID không tồn tại, ngoài phạm vi, đã xóa hoặc có section hay category cha `DELETED` MUST được bỏ qua.

#### Scenario: Xóa bài đang xuất bản
- **WHEN** user xóa mềm bài `PUBLISHED`
- **THEN** bài có status `DELETED`, `publishedVersion` là `null` và mọi phiên bản vẫn còn

#### Scenario: Quá 100 ID
- **WHEN** lô có 101 ID
- **THEN** API trả 400 và không bài nào đổi

#### Scenario: Bài bị ẩn theo cha
- **WHEN** lô có bài thuộc section `DELETED`
- **THEN** bài đó không đổi và không được tính vào `count`

### Requirement: Khôi phục bài viết theo lô
Hệ thống MUST khôi phục các bài `DELETED` được chọn (1–100 ID không lặp) về `PRIVATE`, bỏ qua ID không hợp lệ hoặc ngoài phạm vi, và trả số bài đã khôi phục. Nếu bất kỳ bài nào có section hay category cha `DELETED`, hoặc gây trùng tiêu đề hay slug trong tenant, thì MUST trả 409 và không khôi phục bài nào.

#### Scenario: Khôi phục bài từng xuất bản
- **WHEN** bài từng `PUBLISHED` bị xóa mềm rồi được khôi phục
- **THEN** bài có status `PRIVATE`, `deletedBy` là `null` và giữ nguyên lịch sử phiên bản

#### Scenario: Trùng với bài ở section khác
- **WHEN** một bài trong lô trùng tiêu đề với bài đang dùng ở section khác
- **THEN** API trả 409 và cả lô vẫn trong thùng rác

#### Scenario: Hai bài trong lô trùng nhau
- **WHEN** lô có hai bài `DELETED` cùng slug ở hai section khác nhau
- **THEN** API trả 409 và cả hai vẫn trong thùng rác

#### Scenario: Category cha đang ở thùng rác
- **WHEN** lô có bài mà category cha là `DELETED`
- **THEN** API trả 409 và cả lô vẫn trong thùng rác

### Requirement: Xóa vĩnh viễn bài viết theo lô
Hệ thống MUST xóa hẳn các bài được chọn (1–100 ID không lặp) đang `DELETED` hoặc bị ẩn vì section hay category cha `DELETED`, cùng mọi phiên bản; bỏ qua ID không tồn tại, ngoài phạm vi hoặc của bài đang dùng, và trả số bài đã xóa.

#### Scenario: Cha được khôi phục trước khi xóa
- **WHEN** user chọn bài bị ẩn bởi section nhưng section vừa được khôi phục
- **THEN** bài không bị xóa và không được tính vào `count`

#### Scenario: Lô có bài đang dùng
- **WHEN** lô gồm một bài `DELETED` và một bài `PRIVATE`
- **THEN** chỉ bài `DELETED` cùng các phiên bản của nó bị xóa và `count` là 1

#### Scenario: Quá 100 ID
- **WHEN** lô có 101 ID
- **THEN** API trả 400 và không bài nào bị xóa
