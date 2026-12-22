# active-tenant-cursor-list Specification

## Purpose

Cung cấp danh sách tenant đang hoạt động có thể tải tiếp bằng cursor qua API cho SUPERADMIN truy vấn tenant trong module quản lý user, kể cả tenant ngoài 100 bản ghi đầu tiên.

## Requirements

### Requirement: Truy cập danh sách tenant đang hoạt động
GET /api/v1/tenants/active MUST yêu cầu session hợp lệ của tài khoản ACTIVE có role SUPERADMIN lấy từ dữ liệu hiện tại. Kết quả MUST chỉ gồm tenant ACTIVE và EXCEEDED, không cho client ghi đè điều kiện trạng thái. API danh sách tenant phân trang theo page hiện có MUST giữ nguyên hợp đồng.

#### Scenario: Truy cập hợp lệ
- **WHEN** SUPERADMIN ACTIVE gọi API
- **THEN** chỉ trả tenant ACTIVE và EXCEEDED, không có INACTIVE hoặc DELETED

#### Scenario: Truy cập không được phép
- **WHEN** thiếu session hoặc tài khoản không ACTIVE, hoặc tài khoản ACTIVE không phải SUPERADMIN
- **THEN** trả 401 cho session/tài khoản không hợp lệ, 403 cho thiếu quyền

### Requirement: Phân trang bằng cursor
API MUST nhận items_per_page và cursor tùy chọn; mặc định items_per_page=100, tối đa 100. Thứ tự MUST là created_at DESC rồi id DESC. Trang đầu MUST không cần cursor; trang sau MUST tiếp tục sau cặp giá trị của bản ghi cuối trang trước, không phụ thuộc bản ghi mốc còn ACTIVE hoặc EXCEEDED.

#### Scenario: Trang đầu và trang sau
- **WHEN** gọi không cursor, rồi gọi tiếp với nextCursor nhận được
- **THEN** trang sau tiếp tục theo thứ tự đã định, không lặp bản ghi mốc và không dùng offset

#### Scenario: Trùng thời điểm tạo
- **WHEN** nhiều tenant có cùng created_at, kể cả thời gian có độ chính xác dưới mili giây
- **THEN** thứ tự id giảm dần phân định các tenant trùng thời điểm và việc phân trang không bỏ sót do làm tròn thời gian

#### Scenario: Tenant mốc đổi trạng thái
- **WHEN** tenant cuối trang trước bị xóa hoặc chuyển INACTIVE trước lần tải tiếp
- **THEN** cursor vẫn dùng được và trang sau chỉ trả tenant hiện đang ACTIVE hoặc EXCEEDED

### Requirement: Hợp đồng kết quả cursor
Response MUST dùng envelope hiện có; data MUST gồm items, nextCursor và hasMore. Mỗi item MUST có id, name, email, slug, status, createdAt và updatedAt. nextCursor MUST là chuỗi mờ khi còn dữ liệu, null khi hết; hasMore MUST phản ánh còn trang kế tiếp. API MUST không yêu cầu tổng số bản ghi hoặc tổng số trang.

#### Scenario: Còn và hết dữ liệu
- **WHEN** kết quả còn tenant sau trang hiện tại
- **THEN** hasMore=true và nextCursor trỏ sau item cuối; khi không còn thì hasMore=false và nextCursor=null

#### Scenario: Không có tenant phù hợp
- **WHEN** không có tenant phù hợp sau cursor
- **THEN** items rỗng, hasMore=false và nextCursor=null

### Requirement: Kiểm tra tham số cursor
items_per_page MUST là số nguyên từ 1 đến 100. Cursor MUST được kiểm tra cấu trúc, phiên bản, UUID và thời gian trước truy vấn; cursor sai, items_per_page sai hoặc tham số không hỗ trợ MUST trả 400, không tự quay lại trang đầu.

#### Scenario: Cursor không hợp lệ
- **WHEN** cursor không giải mã được hoặc chứa giá trị sai
- **THEN** API trả 400 với thông báo tham số không hợp lệ

### Requirement: Danh sách không bảo đảm điều kiện gói
API MUST chỉ lọc trạng thái tenant, không loại tenant vì thiếu đăng ký, đăng ký PENDING hoặc vượt hạn mức. Tenant được trả về trong danh sách MUST vẫn chịu kiểm tra đăng ký gói và hạn mức tại API tạo hoặc khôi phục user.

#### Scenario: Tenant ACTIVE chưa có gói ACTIVE
- **WHEN** API danh sách trả tenant ACTIVE có đăng ký PENDING và API tạo user nhận tenant_id đó
- **THEN** danh sách vẫn hợp lệ nhưng API tạo user từ chối theo quy tắc điều kiện tiếp nhận

#### Scenario: Tenant EXCEEDED
- **WHEN** API danh sách trả tenant EXCEEDED và API tạo user nhận tenant_id đó
- **THEN** API tạo user trả 409
