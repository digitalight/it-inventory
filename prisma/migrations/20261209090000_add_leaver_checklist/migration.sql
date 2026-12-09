-- CreateTable
CREATE TABLE "LeaverSystem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "LeaverCheck" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "staffId" TEXT NOT NULL,
    "systemId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "notes" TEXT,
    "completedBy" TEXT,
    "completedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeaverCheck_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LeaverCheck_systemId_fkey" FOREIGN KEY ("systemId") REFERENCES "LeaverSystem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "LeaverCheck_staffId_systemId_key" ON "LeaverCheck"("staffId", "systemId");


-- Starter list of systems (editable on Admin > Leaver Systems)
INSERT INTO "LeaverSystem" ("id", "name", "description", "sortOrder", "updatedAt") VALUES
  (lower(hex(randomblob(16))), 'Active Directory / Entra ID account', 'Disable the sign-in and move to the leavers OU', 1, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'Microsoft 365 licence & mailbox', 'Remove licence, convert or delete the mailbox', 2, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'Management Information System (MIS)', 'Disable the user account', 3, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'Door access / ID card', 'Deactivate the fob or card', 4, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'Printing / copier codes', 'Remove the user from print and copier systems', 5, CURRENT_TIMESTAMP),
  (lower(hex(randomblob(16))), 'VPN / remote access', 'Remove from VPN and remote access groups', 6, CURRENT_TIMESTAMP);
