# Thiết kế

## Context

Xem `proposal.md` về mục đích. `AuthorizationGuard` đã chặn tài khoản không có tenant ở mọi route có `@RequirePermissions`, và gắn identity vào request. Các bảng có bật row level security nhưng migration không có policy lọc theo tenant, nên việc cô lập phụ thuộc vào điều kiện `tenant_id` trong từng truy vấn.

## Goals / Non-Goals

**Goals:** một request đủ dữ liệu cho hàng thẻ số liệu; cách đếm khớp quy tắc đang có ở từng module.

**Non-Goals:** khung thống kê tổng quát, bảng tổng hợp sẵn, tách số liệu theo trạng thái.

## Decisions

1. **Module mới `src/modules/workspace/dashboard`.** Gồm controller, service và repository như các module workspace khác. Repository đếm trực tiếp bốn bảng qua Prisma. Không gọi `list()` của từng module để lấy `total`, vì các hàm đó áp phạm vi `.own`, ẩn ADMIN và đọc thêm dữ liệu không cần.
2. **Một endpoint trả bốn tổng.** Bốn endpoint riêng khiến client phải gọi nhiều lần cho cùng một màn hình.
3. **Chỉ kiểm tra `dashboard.read`.** Không dùng `actionScope`; mọi người có quyền thấy cùng một số. Phương án ẩn hoặc giới hạn từng tổng theo quyền bị loại, vì cùng một ô sẽ có nghĩa khác nhau tùy người xem.
4. **`tenantId` lấy từ identity.** Cả bốn câu đếm đều có `tenant_id`; route không khai báo tham số tenant.
5. **Điều kiện đếm:**

| Tổng | Điều kiện ngoài `tenant_id` | Khớp với |
|---|---|---|
| `totalUsers` | `status IN (ACTIVE, INACTIVE, RETAINED)` | Hạn mức user của gói |
| `totalArticles` | bài, section và category đều khác `DELETED` | Danh sách bài viết với quyền `.all` |
| `totalRoles` | không có | Danh sách role theo trang |
| `totalFaqs` | FAQ và danh mục FAQ đều khác `DELETED` | Danh sách FAQ với quyền `.all` |

6. **Chạy bốn câu đếm trong một `$transaction([...])`,** như các hàm danh sách hiện có. Không nâng mức cô lập; số liệu lệch nhẹ khi có thao tác ghi đồng thời là chấp nhận được.
7. **Không cache.** Các bảng đều có index bắt đầu bằng `tenant_id`. Cache Redis sẽ cần xóa ở mọi thao tác ghi của nhiều module.

## Risks / Trade-offs

- [`totalUsers` lớn hơn tổng ở danh sách user của tenant, vì danh sách ẩn ADMIN] → Ghi rõ trong Swagger và README.
- [Người chỉ có quyền `.own` thấy tổng lớn hơn danh sách của mình, và biết số user, role] → Chủ ý; API chỉ trả con số, và tenant kiểm soát qua việc cấp `dashboard.read`.
- [Điều kiện "đang dùng" của bài viết và FAQ lặp lại ở repository mới, có thể lệch khi quy tắc gốc đổi] → Test tích hợp so sánh tổng với `total` của danh sách tương ứng.
- [Đếm chậm khi tenant có rất nhiều dữ liệu] → Chỉ thêm cache khi đo được vấn đề.
