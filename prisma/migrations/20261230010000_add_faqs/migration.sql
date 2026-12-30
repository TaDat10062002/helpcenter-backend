BEGIN;

CREATE TYPE "faq_category_status" AS ENUM ('PUBLIC', 'PRIVATE', 'DELETED');
CREATE TYPE "faq_status" AS ENUM ('PUBLIC', 'PRIVATE', 'DELETED');

CREATE TABLE "faq_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "name_search" VARCHAR(150) NOT NULL,
  "slug" VARCHAR(180) NOT NULL,
  "description" VARCHAR(1000),
  "icon" VARCHAR(64),
  "status" "faq_category_status" NOT NULL DEFAULT 'PRIVATE',
  "position" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  "deleted_by" UUID,
  CONSTRAINT "faq_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "faq_categories_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "faq_categories_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "faq_categories_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "faq_categories_deleted_by_fkey"
    FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
);

-- Target of the faqs foreign key below.
CREATE UNIQUE INDEX "faq_categories_tenant_id_id_key" ON "faq_categories"("tenant_id", "id");

-- Deleted FAQ categories do not reserve their name or slug.
CREATE UNIQUE INDEX "faq_categories_tenant_name_unique"
  ON "faq_categories"("tenant_id", lower("name")) WHERE "status" <> 'DELETED';
CREATE UNIQUE INDEX "faq_categories_tenant_slug_unique"
  ON "faq_categories"("tenant_id", "slug") WHERE "status" <> 'DELETED';

CREATE INDEX "faq_categories_tenant_updated_at_idx"
  ON "faq_categories"("tenant_id", "updated_at" DESC, "position", "id");
CREATE INDEX "faq_categories_tenant_id_position_idx" ON "faq_categories"("tenant_id", "position");

CREATE TABLE "faqs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "faq_category_id" UUID NOT NULL,
  "owner_id" UUID NOT NULL,
  "question" VARCHAR(500) NOT NULL,
  "question_search" VARCHAR(500) NOT NULL,
  "answer" TEXT NOT NULL,
  "status" "faq_status" NOT NULL DEFAULT 'PRIVATE',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  "deleted_by" UUID,
  CONSTRAINT "faqs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "faqs_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  -- Composite keys: the FAQ category and the owner belong to the tenant of the FAQ.
  CONSTRAINT "faqs_faq_category_fkey"
    FOREIGN KEY ("tenant_id", "faq_category_id") REFERENCES "faq_categories"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "faqs_owner_fkey"
    FOREIGN KEY ("owner_id", "tenant_id") REFERENCES "users"("id", "tenant_id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "faqs_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "faqs_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "faqs_deleted_by_fkey"
    FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
);

-- A question is unique inside one FAQ category; deleted FAQs do not reserve it.
CREATE UNIQUE INDEX "faqs_category_question_unique"
  ON "faqs"("tenant_id", "faq_category_id", lower("question")) WHERE "status" <> 'DELETED';

CREATE INDEX "faqs_tenant_updated_at_idx"
  ON "faqs"("tenant_id", "updated_at" DESC, "id");
CREATE INDEX "faqs_tenant_owner_updated_at_idx"
  ON "faqs"("tenant_id", "owner_id", "updated_at" DESC, "id");
CREATE INDEX "faqs_tenant_category_idx" ON "faqs"("tenant_id", "faq_category_id");

ALTER TABLE "faq_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "faqs" ENABLE ROW LEVEL SECURITY;

COMMIT;
