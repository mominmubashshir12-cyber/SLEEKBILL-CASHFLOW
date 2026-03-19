$cleanDb = "./restore_clean_backup.db"
$appDataDb = "C:\Users\USER\AppData\Roaming\HorizonCashflowManager\cashflow_new.db"

Write-Host "`n`n=== Adding Client Table to Database ===" -ForegroundColor Cyan

# Create SQL migration file
$sql = @"
CREATE TABLE IF NOT EXISTS "Client" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "personId" INTEGER UNIQUE,
  "companyName" TEXT,
  "gstin" TEXT,
  "pan" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "address" TEXT,
  "city" TEXT,
  "state" TEXT,
  "pincode" TEXT,
  "billingType" TEXT NOT NULL DEFAULT 'GST',
  "type" TEXT NOT NULL DEFAULT 'CUSTOMER',
  "isActive" BOOLEAN NOT NULL DEFAULT 1,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

INSERT OR IGNORE INTO Client (personId, companyName, type, billingType, isActive, updatedAt)
SELECT id, name, 'CUSTOMER', 'GST', 1, CURRENT_TIMESTAMP FROM Person;
"@

$sql | Out-File -FilePath "./migration.sql" -Encoding ASCII -Force

Write-Host "Running SQL migration..." -ForegroundColor Gray
sqlite3.exe "$cleanDb" ".read ./migration.sql" 2>&1 | Out-Null

if ($LASTEXITCODE -eq 0) {
    Write-Host "OK: Tables created" -ForegroundColor Green
} else {
    Write-Host "FAILED" -ForegroundColor Red
    exit 1
}

# Verify counts
$verify = @"
.separator "|"
SELECT 'Persons' as table_name, COUNT(*) as count FROM Person
UNION ALL
SELECT 'Clients', COUNT(*) FROM Client
UNION ALL
SELECT 'Transactions', COUNT(*) FROM Transaction;
"@

$verify | Out-File -FilePath "./verify.sql" -Encoding ASCII -Force
Write-Host "`nDatabase Summary:" -ForegroundColor Cyan
sqlite3.exe "$cleanDb" ".read ./verify.sql"

# Copy to AppData
Write-Host "`nCopying to AppData..." -ForegroundColor Gray
Copy-Item -Path "$cleanDb" -Destination "$appDataDb" -Force -ErrorAction Stop
Write-Host "OK: Database updated" -ForegroundColor Green

Write-Host "`nRESTART APP NOW!`n" -ForegroundColor Green
