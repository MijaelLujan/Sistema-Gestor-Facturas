-- CreateSchema
-- Prisma Migrate creates the schema selected by DIRECT_URL.
-- Keep statements unqualified so this migration also works in codesoft_test.

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'paid');

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "serviceNumber" TEXT NOT NULL,
    "phone" TEXT NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "previousReadingM3" INTEGER NOT NULL,
    "currentReadingM3" INTEGER NOT NULL,
    "rateMinorPerM3" INTEGER NOT NULL,
    "totalMinor" INTEGER NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL,
    "dueDate" DATE NOT NULL,
    "isAtypical" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricalConsumption" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "volumeM3" INTEGER NOT NULL,

    CONSTRAINT "HistoricalConsumption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessChallenge" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "codeDigest" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "tokenDigest" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsumptionReport" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "description" VARCHAR(300) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'received',
    "submissionKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsumptionReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvaluationControl" (
    "sessionId" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "delayMs" INTEGER NOT NULL DEFAULT 0,
    "failure" TEXT,

    CONSTRAINT "EvaluationControl_pkey" PRIMARY KEY ("sessionId","operation")
);

-- CreateIndex
CREATE UNIQUE INDEX "Account_serviceNumber_key" ON "Account"("serviceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Account_phone_key" ON "Account"("phone");

-- CreateIndex
CREATE INDEX "Invoice_accountId_paymentStatus_idx" ON "Invoice"("accountId", "paymentStatus");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_accountId_year_month_key" ON "Invoice"("accountId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_id_accountId_key" ON "Invoice"("id", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "HistoricalConsumption_accountId_year_month_key" ON "HistoricalConsumption"("accountId", "year", "month");

-- CreateIndex
CREATE INDEX "AccessChallenge_accountId_createdAt_idx" ON "AccessChallenge"("accountId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenDigest_key" ON "Session"("tokenDigest");

-- CreateIndex
CREATE INDEX "Session_accountId_idx" ON "Session"("accountId");

-- CreateIndex
CREATE INDEX "ConsumptionReport_accountId_invoiceId_idx" ON "ConsumptionReport"("accountId", "invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "ConsumptionReport_accountId_submissionKey_key" ON "ConsumptionReport"("accountId", "submissionKey");

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricalConsumption" ADD CONSTRAINT "HistoricalConsumption_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessChallenge" ADD CONSTRAINT "AccessChallenge_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsumptionReport" ADD CONSTRAINT "ConsumptionReport_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsumptionReport" ADD CONSTRAINT "ConsumptionReport_invoiceId_accountId_fkey" FOREIGN KEY ("invoiceId", "accountId") REFERENCES "Invoice"("id", "accountId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationControl" ADD CONSTRAINT "EvaluationControl_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
