-- CreateTable
CREATE TABLE "ComplianceRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "priority" INTEGER NOT NULL,
    "fieldName" TEXT NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "validationPattern" TEXT,
    "legalReference" TEXT,
    "errorMessage" TEXT,
    "warningMessage" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" TEXT NOT NULL DEFAULT '1.0',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RuleViolation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleId" TEXT NOT NULL,
    "resultId" TEXT NOT NULL,
    "fieldValue" TEXT,
    "violationType" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "suggestion" TEXT,
    "severity" INTEGER NOT NULL,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RuleViolation_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "ComplianceRule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RuleViolation_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "ComplianceResult" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RuleEvaluation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleId" TEXT NOT NULL,
    "resultId" TEXT NOT NULL,
    "fieldValue" TEXT,
    "isCompliant" BOOLEAN NOT NULL,
    "confidenceScore" REAL,
    "executionTime" INTEGER,
    "evaluatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RuleEvaluation_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "ComplianceRule" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RuleEvaluation_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "ComplianceResult" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ComplianceCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ComplianceReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "resultId" TEXT NOT NULL,
    "overallScore" REAL NOT NULL,
    "isCompliant" BOOLEAN NOT NULL,
    "isCriticallyCompliant" BOOLEAN NOT NULL,
    "totalRules" INTEGER NOT NULL,
    "passedRules" INTEGER NOT NULL,
    "failedRules" INTEGER NOT NULL,
    "warningRules" INTEGER NOT NULL,
    "criticalErrors" INTEGER NOT NULL,
    "processingTime" INTEGER,
    "recommendations" TEXT,
    "nextSteps" TEXT,
    "applicableRegulations" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ComplianceReport_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "ComplianceResult" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ComplianceField" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fieldName" TEXT NOT NULL,
    "fieldValue" TEXT,
    "isCompliant" BOOLEAN NOT NULL,
    "violationDetails" TEXT,
    "ruleId" TEXT,
    "confidenceScore" REAL,
    "resultId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ComplianceField_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "ComplianceResult" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ComplianceField" ("fieldName", "fieldValue", "id", "isCompliant", "resultId", "violationDetails") SELECT "fieldName", "fieldValue", "id", "isCompliant", "resultId", "violationDetails" FROM "ComplianceField";
DROP TABLE "ComplianceField";
ALTER TABLE "new_ComplianceField" RENAME TO "ComplianceField";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ComplianceRule_ruleCode_key" ON "ComplianceRule"("ruleCode");

-- CreateIndex
CREATE UNIQUE INDEX "ComplianceCategory_code_key" ON "ComplianceCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ComplianceReport_resultId_key" ON "ComplianceReport"("resultId");
