-- DropForeignKey
ALTER TABLE "AuditLog" DROP CONSTRAINT "AuditLog_sampleId_fkey";

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "barcode" TEXT,
ALTER COLUMN "sampleId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_sampleId_fkey" FOREIGN KEY ("sampleId") REFERENCES "Sample"("id") ON DELETE SET NULL ON UPDATE CASCADE;
