-- AlterTable
ALTER TABLE "User" ADD COLUMN "email" TEXT;
ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'USER';
ALTER TABLE "User" ADD COLUMN "lastLoginAt" DATETIME;

-- RedefineTables (SQLite cannot add a column with a CURRENT_TIMESTAMP default)
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TrustedDevice" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "deviceHash" TEXT NOT NULL,
    "firstSeen" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeen" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrustedDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_TrustedDevice" ("id", "userId", "deviceHash", "firstSeen", "lastSeen")
    SELECT "id", "userId", "deviceHash", "firstSeen", "firstSeen" FROM "TrustedDevice"
    -- keep one row per (userId, deviceHash) so the new unique index can be built
    WHERE "id" IN (SELECT MIN("id") FROM "TrustedDevice" GROUP BY "userId", "deviceHash");
DROP TABLE "TrustedDevice";
ALTER TABLE "new_TrustedDevice" RENAME TO "TrustedDevice";
CREATE INDEX "TrustedDevice_userId_idx" ON "TrustedDevice"("userId");
CREATE INDEX "TrustedDevice_deviceHash_idx" ON "TrustedDevice"("deviceHash");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- AlterTable
ALTER TABLE "LoginAttempt" ADD COLUMN "usernameAttempted" TEXT;
ALTER TABLE "LoginAttempt" ADD COLUMN "signals" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "LoginAttempt" ADD COLUMN "challengeStatus" TEXT;

-- CreateTable
CREATE TABLE "Challenge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "loginAttemptId" INTEGER,
    "deviceHash" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "geoResolved" BOOLEAN NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "expiresAt" DATETIME NOT NULL,
    "verifiedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Challenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Challenge_loginAttemptId_fkey" FOREIGN KEY ("loginAttemptId") REFERENCES "LoginAttempt" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "TrustedDevice_userId_deviceHash_key" ON "TrustedDevice"("userId", "deviceHash");

-- CreateIndex
CREATE INDEX "LoginAttempt_actionTaken_idx" ON "LoginAttempt"("actionTaken");

-- CreateIndex
CREATE UNIQUE INDEX "Challenge_loginAttemptId_key" ON "Challenge"("loginAttemptId");

-- CreateIndex
CREATE INDEX "Challenge_userId_idx" ON "Challenge"("userId");
