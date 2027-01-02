-- DropTable if previously created in local dev
DROP TABLE IF EXISTS "BookCover";

-- AlterTable
ALTER TABLE "Book" DROP COLUMN IF EXISTS "cover_image";
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "cover_key" TEXT;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "cover_url" TEXT;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "cover_mime_type" TEXT;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "cover_size_bytes" INTEGER;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "review_count" INTEGER NOT NULL DEFAULT 0;
