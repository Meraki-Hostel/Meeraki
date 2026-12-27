-- AlterTable
ALTER TABLE "HostelPage" ADD COLUMN     "agreementAt" TIMESTAMP(3),
ADD COLUMN     "details" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "detailsUpdatedAt" TIMESTAMP(3);

