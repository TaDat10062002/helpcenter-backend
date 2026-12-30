# Đặc tả thay đổi

## MODIFIED Requirements

### Requirement: Quyền media không tách theo chủ sở hữu
Danh mục MUST có nhóm `media` gồm đúng 7 mã: `media.read`, `media.upload`, `media.update`, `media.delete`, `media.folder.create`, `media.folder.update` và `media.folder.purge`. Các mã này MUST áp dụng cho mọi thư mục và ảnh của tenant, MUST NOT có biến thể `.own` hoặc `.all`.

#### Scenario: Hiển thị nhóm media
- **WHEN** SUPERADMIN lấy danh mục quyền
- **THEN** `data` có đúng 7 phần tử `groupCode` là `media`, và không có `media.delete.own` hay `media.delete.all`

#### Scenario: Quyền xem gồm thư mục và ảnh
- **WHEN** SUPERADMIN xem mô tả của `media.read`
- **THEN** mô tả nêu quyền xem danh sách thư mục và ảnh JPG, JPEG, PNG trong thư mục; không có mã riêng để xem thư mục

#### Scenario: Cảnh báo khi cấp quyền xóa thư mục
- **WHEN** SUPERADMIN hoặc ADMIN xem mô tả của `media.folder.purge`, trong danh mục hoặc trong snapshot quyền của tenant
- **THEN** mô tả nêu rõ thư mục bị xóa vĩnh viễn và chỉ xóa được thư mục không còn ảnh
