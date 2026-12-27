-- AlterTable
ALTER TABLE "Enquiry" ADD COLUMN     "referrerId" TEXT,
ADD COLUMN     "rewardAmount" INTEGER;

-- AlterTable
ALTER TABLE "HostelPage" ADD COLUMN     "referralReward" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "RentCharge" ADD COLUMN     "credit" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "referralCode" TEXT;

-- CreateTable
CREATE TABLE "ReferralReward" (
    "id" TEXT NOT NULL,
    "enquiryId" TEXT NOT NULL,
    "referrerId" TEXT NOT NULL,
    "friendId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "left" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferralReward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChargeCredit" (
    "id" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "rewardId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChargeCredit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReferralReward_enquiryId_key" ON "ReferralReward"("enquiryId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferralReward_friendId_key" ON "ReferralReward"("friendId");

-- CreateIndex
CREATE INDEX "ReferralReward_referrerId_idx" ON "ReferralReward"("referrerId");

-- CreateIndex
CREATE INDEX "ReferralReward_propertyId_idx" ON "ReferralReward"("propertyId");

-- CreateIndex
CREATE INDEX "ChargeCredit_chargeId_idx" ON "ChargeCredit"("chargeId");

-- CreateIndex
CREATE INDEX "ChargeCredit_studentId_idx" ON "ChargeCredit"("studentId");

-- CreateIndex
CREATE INDEX "Enquiry_referrerId_idx" ON "Enquiry"("referrerId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_referralCode_key" ON "StudentProfile"("referralCode");

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "StudentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralReward" ADD CONSTRAINT "ReferralReward_enquiryId_fkey" FOREIGN KEY ("enquiryId") REFERENCES "Enquiry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralReward" ADD CONSTRAINT "ReferralReward_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralReward" ADD CONSTRAINT "ReferralReward_friendId_fkey" FOREIGN KEY ("friendId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralReward" ADD CONSTRAINT "ReferralReward_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChargeCredit" ADD CONSTRAINT "ChargeCredit_chargeId_fkey" FOREIGN KEY ("chargeId") REFERENCES "RentCharge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChargeCredit" ADD CONSTRAINT "ChargeCredit_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChargeCredit" ADD CONSTRAINT "ChargeCredit_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "ReferralReward"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Amounts (Prisma cannot express checks)
ALTER TABLE "ReferralReward" ADD CONSTRAINT "ReferralReward_amounts" CHECK ("amount" > 0 AND "left" >= 0 AND "left" <= "amount");
ALTER TABLE "ChargeCredit" ADD CONSTRAINT "ChargeCredit_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "RentCharge" ADD CONSTRAINT "RentCharge_credit_nonnegative" CHECK ("credit" >= 0);
