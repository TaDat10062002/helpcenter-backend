# Spec Delta

## MODIFIED Requirements

### Requirement: Xóa vĩnh viễn theo lô
Hệ thống MUST xóa hẳn các category `DELETED` được chọn (1–100), bỏ qua ID khác, và trả số bản ghi đã xóa. Mọi section và bài viết của các category đó, bất kể `status`, cùng mọi phiên bản bài viết MUST bị xóa vĩnh viễn trong cùng thao tác; nếu một bước lỗi thì không có gì bị xóa. `count` chỉ tính category.

#### Scenario: Lô có category đang dùng
- **WHEN** lô gồm một category `DELETED` và một category `PUBLIC`
- **THEN** chỉ category `DELETED` bị xóa và `count` là 1

#### Scenario: Category còn section trong thùng rác
- **WHEN** user xóa vĩnh viễn category `DELETED` có ba section `DELETED`
- **THEN** category và cả ba section biến mất hẳn và `count` là 1

#### Scenario: Category còn section chưa xóa
- **WHEN** user xóa vĩnh viễn category `DELETED` có một section `PUBLIC` và một section `PRIVATE`
- **THEN** category và cả hai section biến mất hẳn và `count` là 1

#### Scenario: Category còn bài viết
- **WHEN** user xóa vĩnh viễn category `DELETED` có section chứa một bài `PUBLISHED` và một bài `DELETED`
- **THEN** category, section, cả hai bài và mọi phiên bản của chúng biến mất hẳn và `count` là 1
