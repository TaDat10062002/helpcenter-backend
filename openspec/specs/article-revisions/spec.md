# article-revisions Specification

## Purpose

Lưu lịch sử thay đổi tiêu đề và nội dung của bài viết, ngăn người dùng ghi đè thay đổi của nhau, và cho phép xem, xóa vĩnh viễn phiên bản cũ.

## Requirements

### Requirement: Ghi phiên bản khi thay đổi
Mỗi lần tiêu đề hoặc nội dung thực sự thay đổi, hệ thống MUST tạo một phiên bản mới có số tăng thêm 1, lưu tiêu đề, nội dung, người tạo và thời điểm tạo. Phiên bản đã tạo MUST NOT bị sửa, trừ khi client chọn lưu vào phiên bản hiện tại.

#### Scenario: Sửa nội dung
- **WHEN** user sửa nội dung bài đang ở phiên bản 1
- **THEN** bài có phiên bản hiện tại là 2 và phiên bản 1 giữ nguyên nội dung cũ

#### Scenario: Lưu mà không thay đổi
- **WHEN** user gửi tiêu đề và nội dung giống hệt phiên bản hiện tại
- **THEN** API trả 200 và không có phiên bản mới

### Requirement: Lưu vào phiên bản hiện tại
Khi sửa bài với `saveMode` là `CURRENT_VERSION`, hệ thống MUST thay tiêu đề và nội dung của phiên bản hiện tại, giữ nguyên số phiên bản, và ghi lại người lưu cùng thời điểm lưu. Phiên bản đang xuất bản MUST NOT bị ghi đè (409). Không gửi `saveMode` thì hệ thống MUST tạo phiên bản mới.

#### Scenario: Ghi đè phiên bản nháp
- **WHEN** bài ở phiên bản 3 chưa xuất bản và user lưu với `saveMode` là `CURRENT_VERSION`
- **THEN** phiên bản 3 có nội dung mới, `currentVersion` vẫn là 3 và `currentVersionSavedAt` đổi

#### Scenario: Phiên bản đang công khai
- **WHEN** phiên bản hiện tại đang xuất bản và user lưu với `CURRENT_VERSION`
- **THEN** API trả 409 `ARTICLE_REVISION_IN_USE` và nội dung công khai không đổi

### Requirement: Xóa vĩnh viễn phiên bản
Theo quyền `article.purge.*`, hệ thống MUST xóa hẳn các phiên bản được chọn (1–100 số không lặp) của một bài, bỏ qua số không tồn tại và trả số phiên bản đã xóa cùng số phiên bản hiện tại. Nếu có phiên bản đang xuất bản, hoặc danh sách gồm mọi phiên bản của bài, thì MUST trả 409 và không xóa gì. Khi bài chỉ còn một phiên bản, hệ thống MUST đánh số lại phiên bản đó thành 1, kể cả khi đang xuất bản, và MUST NOT đổi nội dung hay thời điểm cập nhật.

#### Scenario: Xóa phiên bản cũ
- **WHEN** bài ở phiên bản 5 và user xóa phiên bản 1 và 3
- **THEN** `count` là 2, lịch sử còn phiên bản 2, 4, 5

#### Scenario: Chỉ còn một phiên bản
- **WHEN** bài ở phiên bản 5 và user xóa mọi phiên bản khác
- **THEN** phiên bản còn lại là phiên bản 1, `currentVersion` là 1 và lần lưu mới tiếp theo tạo phiên bản 2

#### Scenario: Chọn cả phiên bản đang xuất bản
- **WHEN** user xóa phiên bản 1 cùng phiên bản đang xuất bản, hoặc xóa mọi phiên bản của bài
- **THEN** API trả 409 `ARTICLE_REVISION_IN_USE` và không phiên bản nào bị xóa

### Requirement: Xóa phiên bản hiện tại
Khi phiên bản hiện tại bị xóa, phiên bản mới nhất còn lại MUST thành phiên bản hiện tại; tiêu đề, nội dung, người và thời điểm cập nhật của bài đổi theo. Phiên bản đang xuất bản và status MUST giữ nguyên. Nếu tiêu đề của phiên bản đó đang được bài khác dùng thì MUST trả 409 và không xóa gì.

#### Scenario: Xóa phiên bản hiện tại
- **WHEN** bài `PRIVATE` ở phiên bản 5 và user xóa phiên bản 5 và 4
- **THEN** `currentVersion` là 3, bài có tiêu đề và nội dung của phiên bản 3

#### Scenario: Tiêu đề đã có bài khác dùng
- **WHEN** phiên bản sẽ thành hiện tại có tiêu đề đang được bài khác dùng
- **THEN** API trả 409 `ARTICLE_TITLE_ALREADY_EXISTS` và không phiên bản nào bị xóa

### Requirement: Dữ liệu nằm ngoài phiên bản
Đổi slug, section, chủ sở hữu hoặc status MUST NOT tạo phiên bản mới.

#### Scenario: Chỉ đổi slug
- **WHEN** user chỉ đổi slug của bài `PRIVATE`
- **THEN** slug đổi và `currentVersion` không đổi

### Requirement: Chống ghi đè khi sửa đồng thời
Sửa bài MUST yêu cầu `baseVersion` là phiên bản mà client đang dựa vào. Nếu `baseVersion` khác phiên bản hiện tại, hệ thống MUST trả 409 và không đổi gì. Vì phiên bản hiện tại có thể được lưu lại dưới cùng một số, client gửi thêm `baseSavedAt` (hoặc `savedAt` khi xuất bản); nếu khác `currentVersionSavedAt` hiện tại thì hệ thống MUST trả 409. `baseSavedAt` là bắt buộc khi `saveMode` là `CURRENT_VERSION`.

#### Scenario: Phiên bản đã được lưu lại dưới cùng số
- **WHEN** A và B cùng mở phiên bản 3, A lưu vào phiên bản hiện tại, rồi B lưu với `baseVersion` 3 và `baseSavedAt` cũ
- **THEN** B nhận 409 và nội dung của A được giữ nguyên

#### Scenario: Hai người cùng sửa
- **WHEN** A và B cùng mở phiên bản 3, A lưu trước thành phiên bản 4, rồi B lưu với `baseVersion` 3
- **THEN** B nhận 409 và nội dung của A được giữ nguyên

#### Scenario: Thiếu baseVersion
- **WHEN** body sửa không có `baseVersion`
- **THEN** API trả 400

### Requirement: Xem lịch sử phiên bản
Hệ thống MUST trả danh sách phiên bản có phân trang, mới nhất trước, theo quyền `article.revision.read.*`. Mỗi item gồm `version`, `title`, `createdBy`, `createdAt`, `restoredFrom`, `isCurrent`, `isPublished` và MUST NOT có nội dung. Bài `DELETED` hoặc có section hay category cha `DELETED` MUST trả 404.

#### Scenario: Bài có nhiều phiên bản
- **WHEN** bài có phiên bản hiện tại là 3 và đang công khai phiên bản 2
- **THEN** danh sách xếp 3, 2, 1; chỉ 3 có `isCurrent` và chỉ 2 có `isPublished`

#### Scenario: Xem lịch sử bài của người khác
- **WHEN** user chỉ có `article.revision.read.own` xem lịch sử bài do người khác làm chủ
- **THEN** API trả 404

### Requirement: Xem nội dung một phiên bản
Hệ thống MUST trả tiêu đề và nội dung đầy đủ của một phiên bản theo số phiên bản, với cùng quyền và điều kiện như xem lịch sử.

#### Scenario: Xem phiên bản cũ
- **WHEN** user có quyền xem phiên bản 1 của bài đang ở phiên bản 3
- **THEN** API trả tiêu đề và nội dung của phiên bản 1

#### Scenario: Phiên bản không tồn tại
- **WHEN** user xem phiên bản 99 của bài chỉ có 3 phiên bản
- **THEN** API trả 404

#### Scenario: Số phiên bản không hợp lệ
- **WHEN** số phiên bản không phải số nguyên dương
- **THEN** API trả 400
