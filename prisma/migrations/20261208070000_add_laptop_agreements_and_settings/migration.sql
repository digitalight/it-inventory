-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "isSecret" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "LaptopAgreement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "laptopId" TEXT NOT NULL,
    "staffId" TEXT,
    "staffFirstname" TEXT NOT NULL,
    "staffLastname" TEXT NOT NULL,
    "staffEmail" TEXT NOT NULL,
    "docusealSubmissionId" INTEGER,
    "signingUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "queuedForKioskAt" DATETIME,
    "requestedBy" TEXT,
    "signedAt" DATETIME,
    "documentsJson" TEXT,
    "emailSentAt" DATETIME,
    "sharepointUploadedAt" DATETIME,
    "sharepointUrl" TEXT,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LaptopAgreement_laptopId_fkey" FOREIGN KEY ("laptopId") REFERENCES "Laptop" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LaptopAgreement_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "LaptopAgreement_laptopId_idx" ON "LaptopAgreement"("laptopId");

-- CreateIndex
CREATE INDEX "LaptopAgreement_staffId_idx" ON "LaptopAgreement"("staffId");

-- CreateIndex
CREATE INDEX "LaptopAgreement_status_idx" ON "LaptopAgreement"("status");

-- CreateIndex
CREATE INDEX "LaptopAgreement_docusealSubmissionId_idx" ON "LaptopAgreement"("docusealSubmissionId");
