BEGIN;

-- Target of the articles foreign key below, which keeps articles.category_id equal to the category of the section.
CREATE UNIQUE INDEX "sections_tenant_id_category_id_id_key" ON "sections"("tenant_id", "category_id", "id");

CREATE TYPE "article_status" AS ENUM ('PRIVATE', 'PUBLISHED', 'DELETED');

CREATE TABLE "articles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "category_id" UUID NOT NULL,
  "section_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "title_search" VARCHAR(255) NOT NULL,
  "slug" VARCHAR(255) NOT NULL,
  "status" "article_status" NOT NULL DEFAULT 'PRIVATE',
  "current_version" INTEGER NOT NULL DEFAULT 1,
  "published_version" INTEGER,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  "deleted_by" UUID,
  CONSTRAINT "articles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "articles_published_status_check"
    CHECK (("status" = 'PUBLISHED') = ("published_version" IS NOT NULL)),
  CONSTRAINT "articles_versions_check"
    CHECK ("current_version" >= 1 AND ("published_version" IS NULL OR "published_version" <= "current_version")),
  CONSTRAINT "articles_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  -- Moving a section to another category updates its articles through this key.
  CONSTRAINT "articles_section_fkey"
    FOREIGN KEY ("tenant_id", "category_id", "section_id") REFERENCES "sections"("tenant_id", "category_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE,
  -- Composite key: an article can only be owned by a user of the same tenant.
  CONSTRAINT "articles_owner_fkey"
    FOREIGN KEY ("owner_id", "tenant_id") REFERENCES "users"("id", "tenant_id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "articles_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "articles_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "articles_deleted_by_fkey"
    FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
);

CREATE UNIQUE INDEX "articles_tenant_id_id_key" ON "articles"("tenant_id", "id");

-- Title and slug are unique inside one tenant; deleted articles do not reserve them.
CREATE UNIQUE INDEX "articles_tenant_title_unique"
  ON "articles"("tenant_id", lower("title")) WHERE "status" <> 'DELETED';
CREATE UNIQUE INDEX "articles_tenant_slug_unique"
  ON "articles"("tenant_id", "slug") WHERE "status" <> 'DELETED';

CREATE INDEX "articles_tenant_updated_at_idx"
  ON "articles"("tenant_id", "updated_at" DESC, "id");
CREATE INDEX "articles_tenant_owner_updated_at_idx"
  ON "articles"("tenant_id", "owner_id", "updated_at" DESC, "id");
CREATE INDEX "articles_tenant_category_section_idx"
  ON "articles"("tenant_id", "category_id", "section_id");

CREATE TABLE "article_revisions" (
  "article_id" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "tenant_id" UUID NOT NULL,
  "title" VARCHAR(255) NOT NULL,
  "content" TEXT NOT NULL,
  "restored_from" INTEGER,
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "article_revisions_pkey" PRIMARY KEY ("article_id", "version"),
  CONSTRAINT "article_revisions_article_fkey"
    FOREIGN KEY ("tenant_id", "article_id") REFERENCES "articles"("tenant_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT "article_revisions_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
);

CREATE INDEX "article_revisions_tenant_article_idx"
  ON "article_revisions"("tenant_id", "article_id");

-- The public version must be an existing revision of the same article.
ALTER TABLE "articles" ADD CONSTRAINT "articles_published_version_fkey"
  FOREIGN KEY ("id", "published_version") REFERENCES "article_revisions"("article_id", "version") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "articles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "article_revisions" ENABLE ROW LEVEL SECURITY;

COMMIT;
