BEGIN;

-- Media codes no longer distinguish owners, and folders get their own codes.
-- The folder tables and APIs come in a later change.
UPDATE "system_permissions" SET "name" = 'Tải ảnh lên', "description" = 'Tải ảnh JPG, JPEG, PNG vào thư mục media' WHERE "code" = 'media.upload';
UPDATE "system_permissions" SET "name" = 'Xem thư mục và ảnh', "description" = 'Xem danh sách thư mục media và ảnh JPG, JPEG, PNG trong thư mục' WHERE "code" = 'media.read';
UPDATE "system_permissions" SET "name" = 'Đổi tên ảnh', "description" = 'Cập nhật tên của ảnh trong thư viện media' WHERE "code" = 'media.update';

INSERT INTO "system_permissions" ("code", "name", "description", "group_code", "display_order") VALUES
  ('media.delete', 'Xóa ảnh', 'Xóa bất kỳ ảnh nào trong thư viện media', 'media', 325),
  ('media.folder.create', 'Tạo thư mục media', 'Tạo thư mục mới trong thư viện media', 'media', 331),
  ('media.folder.update', 'Sửa thư mục media', 'Cập nhật tên thư mục media', 'media', 332),
  ('media.folder.purge', 'Xóa vĩnh viễn thư mục media', 'Xóa vĩnh viễn thư mục media và toàn bộ ảnh bên trong', 'media', 333);

-- Only media.delete.all becomes media.delete. Converting media.delete.own too would widen what its holders can delete.
INSERT INTO "package_permissions" ("package_id", "permission_code")
  SELECT "package_id", 'media.delete' FROM "package_permissions" WHERE "permission_code" = 'media.delete.all';

INSERT INTO "tenant_permissions" ("tenant_id", "permission_code", "name", "description", "group_code", "display_order")
  SELECT tp."tenant_id", s."code", s."name", s."description", s."group_code", s."display_order"
  FROM "tenant_permissions" tp
  JOIN "system_permissions" s ON s."code" = 'media.delete'
  WHERE tp."permission_code" = 'media.delete.all';

INSERT INTO "role_permissions" ("role_id", "code")
  SELECT "role_id", 'media.delete' FROM "role_permissions" WHERE "code" = 'media.delete.all';

DELETE FROM "role_permissions" WHERE "code" IN ('media.delete.own', 'media.delete.all');
DELETE FROM "tenant_permissions" WHERE "permission_code" IN ('media.delete.own', 'media.delete.all');
DELETE FROM "package_permissions" WHERE "permission_code" IN ('media.delete.own', 'media.delete.all');
DELETE FROM "system_permissions" WHERE "code" IN ('media.delete.own', 'media.delete.all');

INSERT INTO "package_permissions" ("package_id", "permission_code")
  SELECT p."id", s."code"
  FROM "packages" p
  CROSS JOIN "system_permissions" s
  WHERE p."code" IN ('HC_FREE', 'HC_PRO')
    AND s."group_code" = 'media'
  ON CONFLICT DO NOTHING;

-- Tenants already activated on these packages hold a snapshot, so add the missing codes to it.
-- Custom roles are left alone; tenant admins assign the folder codes themselves.
INSERT INTO "tenant_permissions" ("tenant_id", "permission_code", "name", "description", "group_code", "display_order")
  SELECT t."id", s."code", s."name", s."description", s."group_code", s."display_order"
  FROM "tenants" t
  CROSS JOIN "system_permissions" s
  WHERE s."group_code" = 'media'
    AND EXISTS (
      SELECT 1
      FROM "tenant_registrations" r
      JOIN "packages" p ON p."id" = r."package_id"
      WHERE r."tenant_id" = t."id"
        AND r."status" = 'ACTIVE'
        AND p."code" IN ('HC_FREE', 'HC_PRO')
    )
  ON CONFLICT DO NOTHING;

-- Snapshots copy the catalog text, so refresh the renamed codes everywhere.
UPDATE "tenant_permissions" tp
  SET "name" = s."name", "description" = s."description"
  FROM "system_permissions" s
  WHERE s."code" = tp."permission_code" AND s."group_code" = 'media';

COMMIT;
