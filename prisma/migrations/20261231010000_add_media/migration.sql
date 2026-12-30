BEGIN;

CREATE TABLE "media_folders" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "name_search" VARCHAR(150) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  CONSTRAINT "media_folders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "media_folders_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "media_folders_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "media_folders_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
);

-- Target of the media_images foreign key below.
CREATE UNIQUE INDEX "media_folders_tenant_id_id_key" ON "media_folders"("tenant_id", "id");

CREATE UNIQUE INDEX "media_folders_tenant_name_unique"
  ON "media_folders"("tenant_id", lower("name"));

CREATE INDEX "media_folders_tenant_updated_at_idx"
  ON "media_folders"("tenant_id", "updated_at" DESC, "id");

CREATE TABLE "media_images" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "folder_id" UUID NOT NULL,
  "name" VARCHAR(255) NOT NULL,
  -- Sort key of the image cursor: "C" compares it the same way on every database.
  "name_search" VARCHAR(255) COLLATE "C" NOT NULL,
  "object_path" VARCHAR(255) NOT NULL,
  "mime_type" VARCHAR(50) NOT NULL,
  "size_bytes" INTEGER NOT NULL,
  -- Milliseconds: the cursor carries this value as a JavaScript date.
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID NOT NULL,
  "updated_by" UUID NOT NULL,
  CONSTRAINT "media_images_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "media_images_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  -- Composite key: the folder belongs to the tenant of the image. RESTRICT keeps a folder that has images.
  CONSTRAINT "media_images_folder_fkey"
    FOREIGN KEY ("tenant_id", "folder_id") REFERENCES "media_folders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "media_images_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
  CONSTRAINT "media_images_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
);

CREATE UNIQUE INDEX "media_images_object_path_key" ON "media_images"("object_path");

CREATE UNIQUE INDEX "media_images_folder_name_unique"
  ON "media_images"("tenant_id", "folder_id", lower("name"));

CREATE INDEX "media_images_folder_created_at_idx"
  ON "media_images"("tenant_id", "folder_id", "created_at", "id");
CREATE INDEX "media_images_folder_name_idx"
  ON "media_images"("tenant_id", "folder_id", "name_search", "id");

ALTER TABLE "media_folders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "media_images" ENABLE ROW LEVEL SECURITY;

COMMIT;
