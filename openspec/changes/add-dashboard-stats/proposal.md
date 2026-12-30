# Đề xuất

## Why

Quyền `dashboard.read` đã có trong danh mục quyền và các gói, nhưng chưa có API nào dùng. Trang tổng quan của tenant đang hiển thị số liệu mẫu vì backend chưa cung cấp số liệu thật.

## What Changes

- Thêm một API chỉ đọc trả bốn tổng của tenant đang đăng nhập: user, bài viết, role và câu hỏi thường gặp (FAQ).
- Mọi user của tenant có `dashboard.read` thấy đủ bốn tổng của cả tenant, không xét quyền `.own` hoặc `.all`.

Ngoài phạm vi: nối API vào giao diện `workspace`, số liệu theo thời gian, lượt xem, đánh giá, và API để SUPERADMIN xem số liệu của một tenant bất kỳ.

## Capabilities

### New Capabilities

- `dashboard-stats`: Cung cấp số liệu tổng quan của một tenant cho trang dashboard.

### Modified Capabilities

Không có.

## Impact

- **API:** thêm `GET /api/v1/workspace/dashboard/stats`; không đổi route hiện có.
- **Backend:** một module mới trong `src/modules/workspace` và README. Không thêm thư viện.
- **Database:** chỉ đọc; không có migration.
- **Quyền:** dùng mã `dashboard.read` hiện có, không thêm mã mới.
