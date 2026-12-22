BEGIN;

-- Hai API xem trước bài viết và khôi phục phiên bản đã bị bỏ; gỡ quyền của chúng khỏi catalog và các gói.
-- Quyền đã cấp cho tenant và vai trò chỉ gỡ ở tenant được yêu cầu.
DELETE FROM "role_permissions" WHERE "code" IN ('article.preview.own', 'article.preview.all', 'article.revision.restore.own', 'article.revision.restore.all')
  AND "role_id" IN (SELECT "id" FROM "roles" WHERE "tenant_id" = '18ba90a5-ce2f-4d2a-9b13-5c0bd109531d');
DELETE FROM "tenant_permissions" WHERE "permission_code" IN ('article.preview.own', 'article.preview.all', 'article.revision.restore.own', 'article.revision.restore.all')
  AND "tenant_id" = '18ba90a5-ce2f-4d2a-9b13-5c0bd109531d';
DELETE FROM "package_permissions" WHERE "permission_code" IN ('article.preview.own', 'article.preview.all', 'article.revision.restore.own', 'article.revision.restore.all');
DELETE FROM "system_permissions" WHERE "code" IN ('article.preview.own', 'article.preview.all', 'article.revision.restore.own', 'article.revision.restore.all');

COMMIT;
