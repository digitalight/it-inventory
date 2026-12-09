-- AlterTable
ALTER TABLE "Laptop" ADD COLUMN "purchaseDate" DATETIME;
ALTER TABLE "Laptop" ADD COLUMN "purchasePrice" REAL;
ALTER TABLE "Laptop" ADD COLUMN "warrantyExpiry" DATETIME;

-- CreateTable
CREATE TABLE "LaptopChecklist" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "laptopId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "staffName" TEXT,
    "chargerIncluded" BOOLEAN NOT NULL DEFAULT false,
    "caseIncluded" BOOLEAN NOT NULL DEFAULT false,
    "hasDamage" BOOLEAN NOT NULL DEFAULT false,
    "damageNotes" TEXT,
    "notes" TEXT,
    "completedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LaptopChecklist_laptopId_fkey" FOREIGN KEY ("laptopId") REFERENCES "Laptop" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
