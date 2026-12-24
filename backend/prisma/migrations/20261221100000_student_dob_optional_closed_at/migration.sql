-- A closed resident's account (student.close.js) removes the date of birth instead of
-- replacing it with a made-up date, and records when it was closed.
-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "closedAt" TIMESTAMP(3),
ALTER COLUMN "dob" DROP NOT NULL;
