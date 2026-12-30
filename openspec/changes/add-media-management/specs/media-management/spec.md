# Đặc tả thay đổi

## Purpose

Cho phép người dùng của một tenant quản lý ảnh dùng trong Helpcenter theo thư mục: tạo thư mục, tải ảnh lên, tìm, sắp xếp, đổi tên và xóa vĩnh viễn.

## ADDED Requirements

### Requirement: Cô lập tenant và phân quyền media
Mọi thao tác MUST chỉ đọc và ghi thư mục, ảnh của tenant trong identity hiện tại, và MUST yêu cầu đúng mã quyền `media.*` tương ứng, không xét người tạo.

#### Scenario: Truy cập thư mục của tenant khác
- **WHEN** user xem, đổi tên, xóa hoặc tải ảnh vào thư mục thuộc tenant khác
- **THEN** API trả 404 và dữ liệu không đổi

#### Scenario: Thiếu quyền
- **WHEN** user chỉ có `media.read` gọi API tạo thư mục hoặc tải ảnh
- **THEN** API trả 403

#### Scenario: Thao tác trên ảnh do người khác tải lên
- **WHEN** user có `media.update` và `media.delete` đổi tên hoặc xóa ảnh do người khác trong cùng tenant tải lên
- **THEN** thao tác thành công

### Requirement: Ghi nhận người thao tác media
Mỗi thư mục và mỗi ảnh MUST lưu người tạo và người cập nhật cuối, lấy từ identity hiện tại. Phản hồi MUST trả `createdBy` và `updatedBy` gồm `id` và `name`, cùng `createdAt` và `updatedAt`.

#### Scenario: Người khác đổi tên
- **WHEN** user A tạo thư mục hoặc tải ảnh, sau đó user B đổi tên
- **THEN** `createdBy` là A và `updatedBy` là B

#### Scenario: Client tự gửi người thao tác
- **WHEN** body có `created_by`, `updated_by` hoặc `tenantId`
- **THEN** API trả 400

#### Scenario: Tải ảnh vào thư mục
- **WHEN** user B tải ảnh vào thư mục do user A tạo
- **THEN** `updatedBy` và `updatedAt` của thư mục không đổi

### Requirement: Tạo thư mục media
Hệ thống MUST tạo thư mục từ `name` dài 1–150 ký tự sau khi trim và gộp khoảng trắng.

#### Scenario: Tạo thành công
- **WHEN** user có `media.folder.create` gửi `name` "Ảnh bài viết"
- **THEN** API trả 201 với thư mục mới có `imageCount` bằng 0

#### Scenario: Tên không hợp lệ
- **WHEN** `name` chỉ có khoảng trắng hoặc dài hơn 150 ký tự
- **THEN** API trả 400

### Requirement: Không trùng tên thư mục trong tenant
Khi tạo và đổi tên, hệ thống MUST trả 409 nếu `name` trùng một thư mục khác của cùng tenant, không phân biệt hoa thường và có phân biệt dấu.

#### Scenario: Trùng tên khác hoa thường
- **WHEN** tenant có thư mục "Banner" và user tạo hoặc đổi tên thư mục khác thành "banner"
- **THEN** API trả 409 và dữ liệu không đổi

#### Scenario: Trùng tên ở tenant khác
- **WHEN** chỉ tenant khác có thư mục cùng tên
- **THEN** thao tác thành công

#### Scenario: Hai request đồng thời
- **WHEN** hai request cùng tạo thư mục trùng tên cùng lúc
- **THEN** một request thành công, request còn lại nhận 409

### Requirement: Đổi tên thư mục media
Hệ thống MUST cho đổi tên thư mục theo cùng quy tắc tên khi tạo. Đổi tên MUST NOT thay đổi link của ảnh bên trong.

#### Scenario: Đổi tên thành công
- **WHEN** user có `media.folder.update` đổi tên thư mục đang có ảnh
- **THEN** API trả thư mục với tên mới, và link của các ảnh bên trong vẫn dùng được

#### Scenario: Chỉ đổi hoa thường của chính thư mục đó
- **WHEN** user đổi "banner" thành "Banner"
- **THEN** thao tác thành công

### Requirement: Danh sách thư mục media
API MUST trả thư mục theo trang với `page` (mặc định 1) và `items_per_page` (mặc định 10, tối đa 100), cập nhật gần nhất trước. Mỗi thư mục MUST có `imageCount`. Phản hồi MUST gồm `items` và `pagination` có `page`, `limit`, `total`, `totalPages`, `hasPrevious`, `hasNext`.

#### Scenario: Xem trang tiếp theo
- **WHEN** tenant có 12 thư mục và user gọi `page=2&items_per_page=10`
- **THEN** API trả 2 thư mục, `total` là 12, `hasPrevious` là true và `hasNext` là false

#### Scenario: Tham số phân trang sai
- **WHEN** `page` là 0 hoặc `items_per_page` là 101
- **THEN** API trả 400

### Requirement: Tìm thư mục theo tên
Danh sách thư mục MUST nhận `search` tùy chọn, khớp một phần tên, không phân biệt hoa thường và dấu tiếng Việt. Ký tự `%` và `_` MUST được hiểu là ký tự thường.

#### Scenario: Tìm không dấu
- **WHEN** tenant có thư mục "Ảnh bài viết" và user tìm "anh bai"
- **THEN** kết quả có thư mục đó và `total` chỉ đếm thư mục khớp

#### Scenario: Không có kết quả
- **WHEN** không thư mục nào khớp
- **THEN** API trả 200 với `items` rỗng và `total` bằng 0

### Requirement: Chi tiết thư mục media
API MUST trả một thư mục theo ID với cùng các trường như trong danh sách, gồm `imageCount`.

#### Scenario: Xem thư mục
- **WHEN** user có `media.read` xem thư mục có 5 ảnh
- **THEN** API trả thư mục với `imageCount` bằng 5

#### Scenario: Thư mục không tồn tại
- **WHEN** ID không thuộc thư mục nào của tenant
- **THEN** API trả 404

### Requirement: Xóa vĩnh viễn thư mục media
Hệ thống MUST xóa vĩnh viễn từng thư mục và MUST trả 409 nếu thư mục còn ảnh. Thao tác này MUST NOT xóa ảnh nào.

#### Scenario: Thư mục rỗng
- **WHEN** user có `media.folder.purge` xóa thư mục không có ảnh
- **THEN** API trả 200, thư mục không còn và tên đó dùng lại được

#### Scenario: Thư mục còn ảnh
- **WHEN** user xóa thư mục còn ít nhất một ảnh
- **THEN** API trả 409, thư mục và ảnh giữ nguyên

#### Scenario: Xóa trong lúc có người tải ảnh lên
- **WHEN** xóa thư mục rỗng và tải ảnh vào thư mục đó diễn ra đồng thời
- **THEN** chỉ một thao tác thành công, và không có ảnh nào thuộc thư mục không tồn tại

### Requirement: Tải ảnh vào thư mục
Hệ thống MUST nhận đúng một tệp mỗi request dạng `multipart/form-data`, trường `file`. Tên ảnh MUST lấy từ tên tệp sau khi trim và gộp khoảng trắng. Phản hồi MUST gồm `id`, `folderId`, `name`, `url`, `mimeType`, `size` tính bằng byte, thời gian và người thao tác.

#### Scenario: Tải lên thành công
- **WHEN** user có `media.upload` tải tệp "Ảnh bìa.png" hợp lệ
- **THEN** API trả 201, `name` đúng là "Ảnh bìa.png", và mở `url` thấy ảnh mà không cần đăng nhập

#### Scenario: Không có tệp hoặc nhiều hơn một tệp
- **WHEN** request không có `file` hoặc có hai tệp
- **THEN** API trả 400 và không lưu ảnh nào

#### Scenario: Tên tệp quá dài
- **WHEN** tên tệp dài hơn 255 ký tự
- **THEN** API trả 400

### Requirement: Định dạng và dung lượng ảnh
Hệ thống MUST chỉ nhận ảnh có đuôi `.jpg`, `.jpeg` hoặc `.png`, không phân biệt hoa thường, và nội dung tệp MUST khớp với đuôi. Dung lượng tối đa MUST là 1 MB (1.048.576 byte).

#### Scenario: Giả đuôi tệp
- **WHEN** user tải tệp PDF đổi tên thành `a.png`, hoặc ảnh PNG đổi tên thành `a.jpg`
- **THEN** API trả 400 và không lưu ảnh

#### Scenario: Định dạng không hỗ trợ
- **WHEN** user tải ảnh GIF, WebP hoặc SVG
- **THEN** API trả 400

#### Scenario: Ranh giới dung lượng
- **WHEN** user tải ảnh đúng 1.048.576 byte, rồi ảnh 1.048.577 byte
- **THEN** ảnh đầu được lưu, ảnh sau nhận 413

### Requirement: Không trùng tên ảnh trong thư mục
Khi tải lên và đổi tên, hệ thống MUST trả 409 nếu tên trùng một ảnh khác trong cùng thư mục, không phân biệt hoa thường và có phân biệt dấu. Đuôi tệp là một phần của tên. Hệ thống MUST NOT tự đổi tên ảnh.

#### Scenario: Tải ảnh trùng tên
- **WHEN** thư mục có "banner.png" và user tải "Banner.png"
- **THEN** API trả 409 và ảnh cũ không đổi

#### Scenario: Cùng tên khác đuôi hoặc khác thư mục
- **WHEN** user tải "banner.jpg" vào thư mục đó, hoặc "banner.png" vào thư mục khác
- **THEN** ảnh được lưu

#### Scenario: Hai request đồng thời
- **WHEN** hai request cùng tải ảnh trùng tên vào một thư mục cùng lúc
- **THEN** một request thành công, request còn lại nhận 409

### Requirement: Nơi lưu tệp ảnh
Tệp ảnh MUST được lưu trong bucket public `helpcenter-media`, dưới đường dẫn `{tenantId}/{folderId}/`. Mỗi ảnh MUST có tệp riêng, không ghi đè tệp khác.

#### Scenario: Đường dẫn lưu tệp
- **WHEN** ảnh được tải vào thư mục F của tenant T
- **THEN** tệp nằm trong bucket `helpcenter-media` dưới `T/F/`

### Requirement: Nhất quán giữa bản ghi và tệp ảnh
Hệ thống MUST NOT trả về ảnh có tệp chưa từng được lưu thành công. Khi lưu tệp thất bại, API MUST trả 503 và không tạo ảnh.

#### Scenario: Storage lỗi khi tải lên
- **WHEN** storage không lưu được tệp
- **THEN** API trả 503 và danh sách ảnh không đổi

#### Scenario: Không ghi được bản ghi sau khi lưu tệp
- **WHEN** tệp đã lưu nhưng tên bị trùng do request đồng thời
- **THEN** API trả 409 và hệ thống xóa tệp vừa lưu

### Requirement: Danh sách ảnh bằng cursor
API MUST trả ảnh của một thư mục bằng cursor, với `cursor` tùy chọn và `items_per_page` (mặc định 20, tối đa 100). Phản hồi MUST gồm `items`, `nextCursor` và `hasMore`, không có tổng số. `nextCursor` MUST là `null` khi hết dữ liệu.

#### Scenario: Tải tiếp
- **WHEN** thư mục có 25 ảnh, user gọi không có cursor rồi gọi tiếp bằng `nextCursor`
- **THEN** lần đầu trả 20 ảnh với `hasMore` là true, lần sau trả 5 ảnh còn lại không lặp, `hasMore` là false và `nextCursor` là `null`

#### Scenario: Ảnh mốc bị xóa
- **WHEN** ảnh cuối của trang trước bị xóa trước lần tải tiếp
- **THEN** cursor vẫn dùng được và không bỏ sót ảnh còn lại

#### Scenario: Thư mục rỗng hoặc không tồn tại
- **WHEN** user xem ảnh của thư mục rỗng, rồi của thư mục không tồn tại
- **THEN** lần đầu trả 200 với `items` rỗng, lần sau trả 404

### Requirement: Sắp xếp danh sách ảnh
Danh sách ảnh MUST nhận `sort` là `date-desc` (mặc định), `date-asc`, `name-asc` hoặc `name-desc`. Ngày là thời điểm tải lên. Sắp theo tên MUST không phân biệt hoa thường và dấu tiếng Việt, so sánh từng ký tự. Ảnh có giá trị bằng nhau MUST có thứ tự ổn định.

#### Scenario: Sắp theo ngày
- **WHEN** user gọi với `date-desc`, rồi `date-asc`
- **THEN** lần đầu ảnh tải lên mới nhất đứng đầu, lần sau thứ tự đảo ngược hoàn toàn

#### Scenario: Sắp theo tên
- **WHEN** thư mục có "Ảnh.png", "banner.png", "Cây.png" và user gọi với `name-asc`
- **THEN** thứ tự là "Ảnh.png", "banner.png", "Cây.png"; `name-desc` trả thứ tự ngược lại

#### Scenario: Trùng giá trị sắp xếp ở ranh giới trang
- **WHEN** nhiều ảnh có cùng thời điểm tải lên, hoặc có tên chỉ khác dấu, nằm ở hai trang liền nhau
- **THEN** không ảnh nào bị lặp hoặc bỏ sót

#### Scenario: Giá trị sort không hỗ trợ
- **WHEN** `sort` là giá trị khác
- **THEN** API trả 400

### Requirement: Kiểm tra cursor của danh sách ảnh
Cursor sai cấu trúc, hoặc được tạo cho thư mục hay cách sắp xếp khác, MUST trả 400. API MUST NOT tự quay lại trang đầu.

#### Scenario: Đổi cách sắp xếp nhưng giữ cursor cũ
- **WHEN** user dùng cursor nhận từ `date-desc` để gọi với `name-asc`
- **THEN** API trả 400

#### Scenario: Cursor không giải mã được
- **WHEN** `cursor` là chuỗi bất kỳ không do API tạo
- **THEN** API trả 400

### Requirement: Đổi tên ảnh
Hệ thống MUST cho đổi tên ảnh thuộc thư mục trong đường dẫn, dài 1–255 ký tự gồm cả đuôi sau khi trim và gộp khoảng trắng. Tên mới MUST giữ đuôi hiện tại, không phân biệt hoa thường, và có phần tên trước đuôi. Đổi tên MUST NOT thay đổi `url`.

#### Scenario: Đổi tên thành công
- **WHEN** user có `media.update` đổi "banner.png" thành "bìa.png"
- **THEN** API trả ảnh với tên mới và `url` không đổi

#### Scenario: Ảnh không thuộc thư mục
- **WHEN** ảnh tồn tại nhưng nằm trong thư mục khác với thư mục trong đường dẫn
- **THEN** API trả 404 và tên không đổi

#### Scenario: Đổi hoặc bỏ đuôi
- **WHEN** user đổi "banner.png" thành "banner.jpg", "banner" hoặc ".png"
- **THEN** API trả 400

### Requirement: Xóa vĩnh viễn ảnh theo lô
Hệ thống MUST xóa vĩnh viễn 1–100 ảnh mỗi lần trong một thư mục, gồm bản ghi và tệp, qua `selectedIds` là các UUID không trùng. ID không thuộc thư mục đó MUST được bỏ qua. Phản hồi MUST trả `count` là số ảnh đã xóa.

#### Scenario: Xóa nhiều ảnh
- **WHEN** user có `media.delete` gửi 3 ID, trong đó 1 ID thuộc thư mục khác
- **THEN** API trả `count` bằng 2 và ảnh ở thư mục khác giữ nguyên

#### Scenario: Số lượng không hợp lệ
- **WHEN** `selectedIds` rỗng, có 101 ID hoặc có ID trùng
- **THEN** API trả 400 và không xóa ảnh nào

#### Scenario: Thư mục không tồn tại
- **WHEN** thư mục trong đường dẫn không thuộc tenant
- **THEN** API trả 404

### Requirement: Thứ tự xóa tệp và bản ghi ảnh
Khi xóa ảnh, hệ thống MUST xác định tệp từ bản ghi của ảnh, xóa tệp trên storage trước, và chỉ xóa bản ghi sau khi storage xóa thành công. Khi storage lỗi, API MUST trả 503 và giữ mọi bản ghi trong lô.

#### Scenario: Xóa thành công
- **WHEN** user xóa ảnh và storage xóa được tệp
- **THEN** tệp không còn trong bucket, ảnh không còn trong danh sách

#### Scenario: Storage lỗi khi xóa tệp
- **WHEN** storage không xóa được tệp
- **THEN** API trả 503 và mọi ảnh trong lô vẫn còn trong danh sách

#### Scenario: Gọi lại khi tệp đã bị xóa trước đó
- **WHEN** tệp không còn trên storage nhưng bản ghi vẫn còn, và user xóa lại ảnh đó
- **THEN** API trả thành công và ảnh không còn trong danh sách
