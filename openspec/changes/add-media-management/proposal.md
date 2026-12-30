# Đề xuất

## Why

Nhóm quyền `media` đã có 7 mã cho thư mục và ảnh (change `update-media-permissions`), nhưng các API media vẫn là stub, chưa lưu dữ liệu. Tenant cần tải ảnh lên và quản lý ảnh theo thư mục để dùng trong nội dung Helpcenter.

## What Changes

- Thêm bảng thư mục media và ảnh, tách theo tenant, lưu người tạo và người cập nhật cuối.
- Thêm API thư mục: tạo, xem, tìm theo tên có phân trang, đổi tên, xóa vĩnh viễn. Tên không trùng trong tenant.
- Thêm API ảnh trong thư mục: tải lên, danh sách phân trang bằng cursor với 4 cách sắp xếp, đổi tên, xóa vĩnh viễn 1–100 ảnh mỗi lần. Tên không trùng trong thư mục.
- Lưu tệp trên Supabase Storage, bucket public `helpcenter-media`, đường dẫn `tenantId/folderId/<tệp>`. Mỗi request tải một ảnh JPG, JPEG hoặc PNG, tối đa 1 MB.
- Chỉ xóa được thư mục không còn ảnh; thư mục còn ảnh trả 409. Mô tả quyền `media.folder.purge` đổi theo, vì mô tả hiện tại nói ảnh bên trong cũng bị xóa.
- **BREAKING** Gỡ 4 route stub `/api/v1/workspace/media` và `/api/v1/workspace/media/:id`.

Ngoài phạm vi: nối giao diện Media với backend, tải nhiều ảnh trong một request, bucket riêng tư hoặc link có thời hạn, chuyển ảnh giữa các thư mục, xóa nhiều thư mục một lần, kiểm tra ảnh có đang dùng trong bài viết hay không, tạo ảnh thu nhỏ.

## Capabilities

### New Capabilities

- `media-management`: Quản lý thư mục và ảnh của một tenant, gồm tải lên, tìm, sắp xếp, đổi tên và xóa vĩnh viễn.

### Modified Capabilities

- `api-authorization`: Nhóm media không còn endpoint stub.
- `system-permission-catalog`: Mô tả `media.folder.purge` nêu chỉ xóa được thư mục không còn ảnh.

## Impact

- **Phụ thuộc:** archive `update-media-permissions` trước khi archive change này, vì hai delta spec sửa trên kết quả của change đó.
- **Database:** hai bảng mới và một migration sửa mô tả quyền. Migration `update_media_permissions` đã chạy trên database Supabase nên không được sửa lại.
- **Backend:** module `media`, `StorageService`, cache key danh mục quyền, script tạo bucket, `.env.example`, README và test. Không thêm thư viện.
- **Vận hành:** phải tạo bucket trước khi triển khai backend.
- **Frontend:** `workspace` cần sinh lại catalog quyền. Mockup Media đang báo xóa thư mục sẽ xóa cả ảnh; phải sửa khi nối API.
