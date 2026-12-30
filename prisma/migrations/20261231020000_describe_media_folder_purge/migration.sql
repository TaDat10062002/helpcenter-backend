BEGIN;

-- A folder that still has images can no longer be deleted.
UPDATE "system_permissions"
  SET "description" = 'Xóa vĩnh viễn thư mục media không còn ảnh'
  WHERE "code" = 'media.folder.purge';

-- Snapshots copy the catalog text.
UPDATE "tenant_permissions" tp
  SET "description" = s."description"
  FROM "system_permissions" s
  WHERE s."code" = tp."permission_code" AND s."code" = 'media.folder.purge';

COMMIT;
