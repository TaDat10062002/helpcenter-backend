# Spec Delta

## Purpose

Cung cấp các tổng số liệu của một tenant (user, bài viết, role và FAQ) cho trang tổng quan, chỉ dành cho người có quyền xem dashboard của tenant đó.

## ADDED Requirements

### Requirement: Lấy số liệu tổng quan
`GET /api/v1/workspace/dashboard/stats` MUST trả 200 với `data` gồm `totalUsers`, `totalArticles`, `totalRoles` và `totalFaqs`, đều là số nguyên không âm. Tổng không có bản ghi nào MUST là `0`, không phải `null` hoặc bị bỏ qua. Phản hồi MUST NOT chứa dữ liệu chi tiết của từng bản ghi.

#### Scenario: Tenant có dữ liệu
- **WHEN** user có `dashboard.read` gọi API
- **THEN** API trả 200 với đủ bốn tổng của tenant

#### Scenario: Tenant chưa có nội dung
- **WHEN** tenant chưa có bài viết, role riêng và FAQ
- **THEN** `totalArticles`, `totalRoles` và `totalFaqs` đều là `0`

### Requirement: Quyền xem số liệu
API MUST yêu cầu session hợp lệ, tài khoản thuộc một tenant và quyền `dashboard.read`. User có quyền này MUST nhận đủ bốn tổng của cả tenant, không phụ thuộc role hoặc các quyền đọc user, role, bài viết và FAQ.

#### Scenario: Chưa đăng nhập
- **WHEN** gọi API không có session hợp lệ
- **THEN** API trả 401

#### Scenario: Thiếu quyền
- **WHEN** user của tenant không có `dashboard.read` gọi API
- **THEN** API trả 403

#### Scenario: Tài khoản không thuộc tenant
- **WHEN** SUPERADMIN không có tenant gọi API
- **THEN** API trả 403

#### Scenario: User chỉ đọc được nội dung của mình
- **WHEN** user không phải ADMIN có `dashboard.read`, `article.read.own` và `faq.read.own` gọi API
- **THEN** API trả đủ bốn tổng, và `totalArticles`, `totalFaqs` tính cả nội dung của người khác trong tenant

### Requirement: Cô lập tenant
Mọi tổng MUST chỉ tính dữ liệu thuộc tenant trong identity hiện tại. Tenant MUST NOT nhận từ client.

#### Scenario: Có dữ liệu của tenant khác
- **WHEN** hai tenant đều có dữ liệu và user của tenant A gọi API
- **THEN** không tổng nào tính dữ liệu của tenant B

#### Scenario: Client gửi ID tenant khác
- **WHEN** user của tenant A gọi API kèm `tenant_id` của tenant B trong query
- **THEN** API không trả số liệu của tenant B

### Requirement: Cách tính tổng user
`totalUsers` MUST đếm user `ACTIVE`, `INACTIVE` và `RETAINED` của tenant, kể cả ADMIN, giống cách tính hạn mức user của gói. User `DELETED` MUST NOT được tính.

#### Scenario: Tenant có user ở mọi trạng thái
- **WHEN** tenant có một ADMIN `ACTIVE` và ba user khác lần lượt `INACTIVE`, `RETAINED`, `DELETED`
- **THEN** `totalUsers` là 3

### Requirement: Cách tính tổng bài viết
`totalArticles` MUST đếm bài `PRIVATE` và `PUBLISHED` của tenant có section và category đều chưa `DELETED`. Bài `DELETED` và bài bị ẩn do section hoặc category đã xóa MUST NOT được tính.

#### Scenario: Bài nháp và bài đã xuất bản
- **WHEN** tenant có một bài `PRIVATE`, một bài `PUBLISHED` và một bài `DELETED`, với section và category đang dùng
- **THEN** `totalArticles` là 2

#### Scenario: Section hoặc category bị xóa mềm
- **WHEN** section hoặc category của một bài chưa xóa chuyển sang `DELETED`
- **THEN** bài đó không còn được tính, và được tính lại khi section và category đều chưa `DELETED`

### Requirement: Cách tính tổng role
`totalRoles` MUST chỉ đếm role riêng của tenant. Role hệ thống dùng chung, gồm ADMIN, MUST NOT được tính.

#### Scenario: Tenant có role riêng
- **WHEN** tenant có hai role riêng và một user mang role hệ thống ADMIN
- **THEN** `totalRoles` là 2

### Requirement: Cách tính tổng FAQ
`totalFaqs` MUST đếm FAQ `PRIVATE` và `PUBLIC` của tenant có danh mục FAQ chưa `DELETED`. FAQ `DELETED` và FAQ bị ẩn do danh mục đã xóa MUST NOT được tính.

#### Scenario: FAQ ở nhiều trạng thái
- **WHEN** tenant có một FAQ `PRIVATE`, một FAQ `PUBLIC` và một FAQ `DELETED` trong danh mục đang dùng
- **THEN** `totalFaqs` là 2

#### Scenario: Danh mục FAQ bị xóa mềm
- **WHEN** danh mục của một FAQ chưa xóa chuyển sang `DELETED`
- **THEN** FAQ đó không còn được tính, và được tính lại khi danh mục được khôi phục
