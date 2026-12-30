BEGIN;

-- Permission codes for FAQ categories and FAQs. The FAQ tables and APIs come in a later change.
INSERT INTO "system_permissions" ("code", "name", "description", "group_code", "display_order") VALUES
  ('faq_category.read', 'Xem danh mục FAQ', 'Xem danh sách danh mục FAQ', 'faq_category', 430),
  ('faq_category.create', 'Tạo danh mục FAQ', 'Tạo danh mục FAQ mới', 'faq_category', 440),
  ('faq_category.update', 'Sửa danh mục FAQ', 'Cập nhật danh mục FAQ', 'faq_category', 450),
  ('faq_category.delete', 'Xóa mềm danh mục FAQ', 'Đưa danh mục FAQ vào thùng rác', 'faq_category', 460),
  ('faq_category.trash.read', 'Xem thùng rác danh mục FAQ', 'Xem danh sách danh mục FAQ đã xóa mềm', 'faq_category', 470),
  ('faq_category.restore', 'Khôi phục danh mục FAQ', 'Khôi phục danh mục FAQ đã xóa mềm', 'faq_category', 480),
  ('faq_category.reorder', 'Sắp xếp danh mục FAQ', 'Thay đổi thứ tự hiển thị danh mục FAQ trên Helpcenter', 'faq_category', 490),
  ('faq_category.purge', 'Xóa vĩnh viễn danh mục FAQ', 'Xóa vĩnh viễn và dọn thùng rác danh mục FAQ', 'faq_category', 500),
  ('faq_category.publish', 'Công khai hoặc ẩn danh mục FAQ', 'Chuyển danh mục FAQ giữa công khai và riêng tư', 'faq_category', 510),
  ('faq.create', 'Tạo FAQ', 'Tạo FAQ gồm câu hỏi và câu trả lời', 'faq', 520),
  ('faq.read.own', 'Xem FAQ của mình', 'Xem FAQ do mình sở hữu', 'faq', 530),
  ('faq.read.all', 'Xem mọi FAQ', 'Xem tất cả FAQ của Helpcenter', 'faq', 540),
  ('faq.update.own', 'Sửa FAQ của mình', 'Cập nhật FAQ do mình sở hữu', 'faq', 550),
  ('faq.update.all', 'Sửa mọi FAQ', 'Cập nhật tất cả FAQ của Helpcenter', 'faq', 560),
  ('faq.delete.own', 'Xóa mềm FAQ của mình', 'Đưa FAQ do mình sở hữu vào thùng rác', 'faq', 570),
  ('faq.delete.all', 'Xóa mềm mọi FAQ', 'Đưa bất kỳ FAQ nào vào thùng rác', 'faq', 580),
  ('faq.trash.read.own', 'Xem thùng rác FAQ của mình', 'Xem FAQ đã xóa mềm do mình sở hữu', 'faq', 590),
  ('faq.trash.read.all', 'Xem thùng rác mọi FAQ', 'Xem tất cả FAQ đã xóa mềm', 'faq', 600),
  ('faq.restore.own', 'Khôi phục FAQ của mình', 'Khôi phục FAQ đã xóa mềm do mình sở hữu', 'faq', 610),
  ('faq.restore.all', 'Khôi phục mọi FAQ', 'Khôi phục bất kỳ FAQ đã xóa mềm nào', 'faq', 620),
  ('faq.purge.own', 'Xóa vĩnh viễn FAQ của mình', 'Xóa vĩnh viễn FAQ trong thùng rác do mình sở hữu', 'faq', 630),
  ('faq.purge.all', 'Xóa vĩnh viễn mọi FAQ', 'Xóa vĩnh viễn và dọn thùng rác của tất cả FAQ', 'faq', 640),
  ('faq.move.own', 'Chuyển FAQ của mình sang danh mục FAQ khác', 'Chọn danh mục FAQ đích để chuyển FAQ do mình sở hữu', 'faq', 650),
  ('faq.move.all', 'Chuyển mọi FAQ sang danh mục FAQ khác', 'Chọn danh mục FAQ đích để chuyển bất kỳ FAQ nào', 'faq', 660),
  ('faq.change_owner', 'Chuyển quyền sở hữu FAQ', 'Đổi chủ sở hữu của FAQ sang người dùng được chọn', 'faq', 670),
  ('faq.publish', 'Công khai hoặc ẩn FAQ', 'Chuyển bất kỳ FAQ nào giữa công khai và riêng tư', 'faq', 680);

INSERT INTO "package_permissions" ("package_id", "permission_code")
  SELECT p."id", s."code"
  FROM "packages" p
  CROSS JOIN "system_permissions" s
  WHERE p."code" IN ('HC_FREE', 'HC_PRO')
    AND s."group_code" IN ('faq_category', 'faq');

-- Tenants already activated on these packages hold a snapshot, so add the new codes to it.
-- Custom roles are left alone; tenant admins assign the new codes themselves.
INSERT INTO "tenant_permissions" ("tenant_id", "permission_code", "name", "description", "group_code", "display_order")
  SELECT t."id", s."code", s."name", s."description", s."group_code", s."display_order"
  FROM "tenants" t
  CROSS JOIN "system_permissions" s
  WHERE s."group_code" IN ('faq_category', 'faq')
    AND EXISTS (
      SELECT 1
      FROM "tenant_registrations" r
      JOIN "packages" p ON p."id" = r."package_id"
      WHERE r."tenant_id" = t."id"
        AND r."status" = 'ACTIVE'
        AND p."code" IN ('HC_FREE', 'HC_PRO')
    )
    AND NOT EXISTS (
      SELECT 1 FROM "tenant_permissions" tp
      WHERE tp."tenant_id" = t."id" AND tp."permission_code" = s."code"
    );

COMMIT;
