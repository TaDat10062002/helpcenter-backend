-- Cho frontend admin theo dõi trạng thái tenant qua Supabase Realtime bằng publishable (anon) key.
-- Chỉ mở cột id và status của bảng tenants cho role anon; các cột khác (name, slug, email...) vẫn bị chặn.
-- anon không có danh tính nên policy không giới hạn theo tenant được: ai có publishable key đều đọc được
-- id và status của mọi tenant.
-- Role anon và publication supabase_realtime chỉ có trên Supabase; trên Postgres thường thì bỏ qua.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT USAGE ON SCHEMA "public" TO anon;
    REVOKE ALL ON TABLE "public"."tenants" FROM anon;
    GRANT SELECT ("id", "status") ON TABLE "public"."tenants" TO anon;

    DROP POLICY IF EXISTS "anon_read_tenant_status" ON "public"."tenants";
    CREATE POLICY "anon_read_tenant_status" ON "public"."tenants"
      FOR SELECT TO anon
      USING (true);
  END IF;

  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tenants'
    ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE "public"."tenants";
  END IF;
END
$$;
