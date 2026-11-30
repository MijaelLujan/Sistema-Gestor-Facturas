ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_valid_readings" CHECK ("previousReadingM3" >= 0 AND "currentReadingM3" >= "previousReadingM3");
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_valid_period" CHECK ("month" BETWEEN 1 AND 12 AND "year" BETWEEN 2000 AND 2200);
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_valid_amount" CHECK ("rateMinorPerM3" >= 0 AND "totalMinor" = ("currentReadingM3" - "previousReadingM3") * "rateMinorPerM3");
ALTER TABLE "HistoricalConsumption" ADD CONSTRAINT "HistoricalConsumption_valid" CHECK ("month" BETWEEN 1 AND 12 AND "volumeM3" >= 0);
ALTER TABLE "ConsumptionReport" ADD CONSTRAINT "ConsumptionReport_received" CHECK ("status" = 'received' AND length(trim("description")) BETWEEN 1 AND 300);
