# Spec Delta

## ADDED Requirements

### Requirement: Danh sách section bị ẩn bởi category
Hệ thống MUST trả danh sách section chưa bị xóa nhưng có category `DELETED` cho người có `section.trash.read`, với phân trang và bộ lọc như thùng rác. Section đang ở `DELETED` MUST chỉ có trong thùng rác.

#### Scenario: Category bị xóa mềm
- **WHEN** category chứa một section `PUBLIC` và một section `DELETED` bị xóa mềm
- **THEN** danh sách chỉ có section `PUBLIC`, giữ nguyên status, với `category.status` là `DELETED`

#### Scenario: Category được khôi phục
- **WHEN** category được khôi phục
- **THEN** section không còn trong danh sách bị ẩn và hiện lại trong danh sách chính

## MODIFIED Requirements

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
