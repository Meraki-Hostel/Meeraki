-- CreateEnum
CREATE TYPE "EnquirySource" AS ENUM ('page', 'qr', 'referral', 'walk_in', 'phone');

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('new', 'contacted', 'visited', 'moved_in', 'not_interested');

-- CreateEnum
CREATE TYPE "EnquiryBy" AS ENUM ('adult', 'parent');

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "filledBy" "EnquiryBy" NOT NULL DEFAULT 'adult',
    "moveInMonth" TEXT,
    "budget" INTEGER,
    "source" "EnquirySource" NOT NULL,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'new',
    "receivedOn" DATE NOT NULL,
    "firstReplyAt" TIMESTAMP(3),
    "visitedAt" TIMESTAMP(3),
    "studentId" TEXT,
    "addedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_studentId_key" ON "Enquiry"("studentId");

-- CreateIndex
CREATE INDEX "Enquiry_propertyId_receivedOn_idx" ON "Enquiry"("propertyId", "receivedOn");

-- CreateIndex
CREATE INDEX "Enquiry_propertyId_phone_idx" ON "Enquiry"("propertyId", "phone");

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

