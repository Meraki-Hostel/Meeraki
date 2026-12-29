-- Occupied beds on the 1st of each month, one row per organization per month (#148),
-- and two billing switches on Organization that only the team sets.

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "billingExempt" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "freeUntil" DATE;

-- CreateTable
CREATE TABLE "MonthlyBedCount" (
    "id" TEXT NOT NULL,
    "orgId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "countedOn" DATE NOT NULL,
    "occupiedBeds" INTEGER NOT NULL,
    "properties" JSONB NOT NULL,
    "pricing" JSONB NOT NULL,
    "amount" INTEGER,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonthlyBedCount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyBedCount_orgId_period_key" ON "MonthlyBedCount"("orgId", "period");

-- AddForeignKey
ALTER TABLE "MonthlyBedCount" ADD CONSTRAINT "MonthlyBedCount_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Not expressible in schema.prisma.
ALTER TABLE "MonthlyBedCount" ADD CONSTRAINT "MonthlyBedCount_period_format" CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
ALTER TABLE "MonthlyBedCount" ADD CONSTRAINT "MonthlyBedCount_counts_nonnegative" CHECK ("occupiedBeds" >= 0 AND ("amount" IS NULL OR "amount" >= 0));
ALTER TABLE "MonthlyBedCount" ADD CONSTRAINT "MonthlyBedCount_status" CHECK ("status" IN ('due', 'free', 'exempt', 'custom'));
