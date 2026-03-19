const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// --- Prisma Engine Path Resolution ---
// Must run BEFORE any require('@prisma/client') calls (including inside route modules).
if (process.pkg) {
    // PKG Sidecar: engine DLL sits next to the executable or is provided via ENV
    console.log('Running in PKG environment (Sidecar)');
    if (process.env.PRISMA_QUERY_ENGINE_LIBRARY && fs.existsSync(process.env.PRISMA_QUERY_ENGINE_LIBRARY)) {
        console.log('PKG: Using Prisma engine provided by Tauri ENV:', process.env.PRISMA_QUERY_ENGINE_LIBRARY);
    } else {
        const enginePath = path.join(path.dirname(process.execPath), 'query_engine-windows.dll.node');
        if (fs.existsSync(enginePath)) {
            process.env.PRISMA_QUERY_ENGINE_LIBRARY = enginePath;
            console.log('PKG: Prisma engine at', enginePath);
        } else {
            const cwdPath = path.join(process.cwd(), 'query_engine-windows.dll.node');
            if (fs.existsSync(cwdPath)) {
                process.env.PRISMA_QUERY_ENGINE_LIBRARY = cwdPath;
                console.log('PKG fallback: Prisma engine at', cwdPath);
            } else {
                console.error('CRITICAL: Could not find Prisma engine (PKG mode)');
            }
        }
    }
} else {
    // Dev / Node.js mode: search the known paths where `prisma generate` outputs the engine
    const devEnginePaths = [
        path.join(__dirname, 'node_modules', '.prisma', '.prisma', 'client', 'query_engine-windows.dll.node'),
        path.join(__dirname, 'node_modules', '.prisma', 'client', 'query_engine-windows.dll.node'),
        path.join(__dirname, 'prisma', 'query_engine-windows.dll.node'),
    ];
    for (const p of devEnginePaths) {
        if (fs.existsSync(p)) {
            process.env.PRISMA_QUERY_ENGINE_LIBRARY = p;
            console.log('Dev: Prisma engine at', p);
            break;
        }
    }
    if (!process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
        console.warn('WARNING: Could not locate Prisma query engine DLL. Run: npx prisma generate');
    }
}

const bcrypt = require('bcryptjs');

const app = express();
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.options('*', cors()); // Enable pre-flight
app.use(express.json({ limit: '50mb' })); // Parse JSON request bodies with increased limit for images

// Sanitize DATABASE_URL for Prisma (remove \\?\ prefix)
if (process.env.DATABASE_URL) {
    console.log('Raw DATABASE_URL:', process.env.DATABASE_URL);
    // Remove the long path prefix if present
    process.env.DATABASE_URL = process.env.DATABASE_URL.replace('file:\\\\?\\', 'file:');
    console.log('Sanitized DATABASE_URL:', process.env.DATABASE_URL);
}

// Setup Writable Database in AppData (Windows) to allow writing
if (process.platform === 'win32' && process.env.APPDATA) {
    try {
        const appDataDir = path.join(process.env.APPDATA, 'HorizonCashflowManager');
        if (!fs.existsSync(appDataDir)) {
            fs.mkdirSync(appDataDir, { recursive: true });
        }
        const dbPath = path.join(appDataDir, 'cashflow_new.db');

        // Only copy if destination doesn't exist
        if (!fs.existsSync(dbPath)) {
            console.log('Initializing Writable Database in AppData...');
            let sourcePath = '';

            // Try 1: From env provided by Tauri
            if (process.env.DATABASE_URL) {
                // Remove file: prefix
                const url = process.env.DATABASE_URL.replace('file:', '');
                if (fs.existsSync(url)) {
                    sourcePath = url;
                }
            }

            // Try 2: Relative to script - look for cashflow_new.db
            if (!sourcePath) {
                const local = path.join(__dirname, 'data', 'cashflow_new.db');
                if (fs.existsSync(local)) sourcePath = local;
            }

            // Try 3: Relative to binary (executable)
            if (!sourcePath) {
                const binData = path.join(process.cwd(), 'data', 'cashflow_new.db');
                if (fs.existsSync(binData)) sourcePath = binData;
            }

            if (sourcePath) {
                fs.copyFileSync(sourcePath, dbPath);
                console.log(`Copied DB from ${sourcePath} to ${dbPath}`);
            } else {
                console.warn("Could not find source DB to copy!");
            }
        }

        // Update Env to use Writable Path
        process.env.DATABASE_URL = `file:${dbPath}`;
        console.log('Using Writable Database:', process.env.DATABASE_URL);

    } catch (e) {
        console.error("Failed to setup writable DB:", e);
    }
}

// --- Orphaned Process Detection (Tauri Sidecar) ---
// Prevents this backend from surviving as a 'zombie' if the main app crashes or is updated
if (process.env.TAURI_PARENT_PID) {
    const parentPid = parseInt(process.env.TAURI_PARENT_PID, 10);
    console.log(`[Lifecycle] Bound to parent process PID: ${parentPid}`);

    // Ping the parent process every 3 seconds
    setInterval(() => {
        try {
            // Sending signal 0 checks for existence without actually killing
            process.kill(parentPid, 0);
        } catch (e) {
            if (e.code === 'ESRCH') {
                console.error(`[Lifecycle] FATAL: Parent process ${parentPid} died. Terminating sidecar...`);
                process.exit(0);
            }
        }
    }, 3000);
}

// Now initialize Prisma after environment is set
const { PrismaClient } = require('@prisma/client');

// Database connection — shared singleton used by server.js
// Route modules use require('../db') which also reads process.env.DATABASE_URL
const prisma = require('./db');

// --- Auto-Migration Helper ---
async function ensureSchema() {
    try {
        // specific check for v0.1.31 security columns
        const userTable = await prisma.$queryRaw`PRAGMA table_info(User);`;
        const hasSecurityQuestion = userTable.some(col => col.name === 'securityQuestion');

        if (!hasSecurityQuestion) {
            console.log('Migrating User table to include security fields...');
            await prisma.$executeRawUnsafe(`ALTER TABLE User ADD COLUMN securityQuestion TEXT;`);
            await prisma.$executeRawUnsafe(`ALTER TABLE User ADD COLUMN securityAnswer TEXT;`);
            console.log('Migration complete.');
        }

        // Check and create Quotation tables
        const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table';`;
        const tableNames = tables.map(t => t.name);

        if (!tableNames.includes('Quotation')) {
            console.log('Creating Quotation tables...');

            try {
                await prisma.$executeRawUnsafe(`
                    CREATE TABLE "Quotation" (
                        "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                        "customerName" TEXT NOT NULL,
                        "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        "note" TEXT,
                        "gstRate" REAL NOT NULL DEFAULT 18.0,
                        "marginRate" REAL NOT NULL DEFAULT 10.0,
                        "subTotal" REAL NOT NULL,
                        "gstAmount" REAL NOT NULL,
                        "marginAmount" REAL NOT NULL,
                        "grandTotal" REAL NOT NULL,
                        "createdById" INTEGER NOT NULL,
                        "updatedById" INTEGER,
                        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        "updatedAt" DATETIME NOT NULL,
                        CONSTRAINT "Quotation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
                        CONSTRAINT "Quotation_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
                    );
                `);
                console.log('✅ Quotation table created');

                await prisma.$executeRawUnsafe(`
                    CREATE TABLE "QuotationItem" (
                        "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                        "quotationId" INTEGER NOT NULL,
                        "componentName" TEXT NOT NULL,
                        "dealerName" TEXT NOT NULL,
                        "quantity" INTEGER NOT NULL,
                        "dealerPrice" REAL NOT NULL,
                        "priceType" TEXT NOT NULL,
                        "basePrice" REAL NOT NULL,
                        "gstAmount" REAL NOT NULL,
                        "marginAmount" REAL NOT NULL,
                        "sellingPrice" REAL NOT NULL,
                        "lineTotal" REAL NOT NULL,
                        CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
                    );
                `);
                console.log('✅ QuotationItem table created');

                await prisma.$executeRawUnsafe(`
                    CREATE TABLE "SourcingOption" (
                        "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                        "quotationItemId" INTEGER NOT NULL,
                        "dealerName" TEXT NOT NULL,
                        "dealerPrice" REAL NOT NULL,
                        "priceType" TEXT NOT NULL,
                        CONSTRAINT "SourcingOption_quotationItemId_fkey" FOREIGN KEY ("quotationItemId") REFERENCES "QuotationItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
                    );
                `);
                console.log('✅ SourcingOption table created');

                console.log('✅ All Quotation tables created successfully');
            } catch (tableError) {
                console.error('❌ Error creating Quotation tables:', tableError);
                throw tableError; // Re-throw to be caught by outer catch
            }
        } else {
            console.log('✅ Quotation tables already exist');
        }

        // ═══════════════════════════════════════════════════════════════════════
        // FIRM TABLE CREATION — critical for the multi-firm feature
        // The client may have an older database that predates the Firm model.
        // We MUST create the table before Prisma tries to query it.
        // ═══════════════════════════════════════════════════════════════════════
        const tablesAfter = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table';`;
        const tableNamesAfter = tablesAfter.map(t => t.name);

        if (!tableNamesAfter.includes('Firm')) {
            console.log('⚠️  Firm table missing! Creating it now...');
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "Firm" (
                    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "name" TEXT NOT NULL,
                    "code" TEXT NOT NULL,
                    "businessName" TEXT,
                    "gstin" TEXT,
                    "pan" TEXT,
                    "phone" TEXT,
                    "email" TEXT,
                    "address" TEXT,
                    "city" TEXT,
                    "state" TEXT,
                    "pincode" TEXT,
                    "bankName" TEXT,
                    "accountNumber" TEXT,
                    "ifsc" TEXT,
                    "upiId" TEXT,
                    "invoicePrefix" TEXT NOT NULL DEFAULT 'INV-',
                    "purchaseBillPrefix" TEXT NOT NULL DEFAULT 'PB-',
                    "quotationPrefix" TEXT NOT NULL DEFAULT 'QT-',
                    "challanPrefix" TEXT NOT NULL DEFAULT 'DC-',
                    "creditNotePrefix" TEXT NOT NULL DEFAULT 'CN-',
                    "debitNotePrefix" TEXT NOT NULL DEFAULT 'DN-',
                    "invoiceTerms" TEXT,
                    "isActive" INTEGER NOT NULL DEFAULT 1,
                    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
            `);
            await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX "Firm_name_key" ON "Firm"("name");`);
            await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX "Firm_code_key" ON "Firm"("code");`);
            console.log('✅ Firm table created successfully');
        }

        // Add firmId columns to existing tables that don't have them yet
        const addFirmIdColumn = async (tableName) => {
            try {
                const cols = await prisma.$queryRaw`PRAGMA table_info(${tableName});`;
                // PRAGMA doesn't work with template literals for table names, use raw
            } catch (e) { /* table might not exist */ }
            try {
                const colsRaw = await prisma.$queryRawUnsafe(`PRAGMA table_info("${tableName}");`);
                const hasFirmId = colsRaw.some(col => col.name === 'firmId');
                if (!hasFirmId) {
                    console.log(`Adding firmId column to ${tableName}...`);
                    // IMPORTANT: SQLite does NOT allow adding a column with a REFERENCES clause if PRAGMA foreign_keys=ON.
                    // This was failing silently on the client's machine, causing the column to never be created.
                    // We must add it WITHOUT the references clause.
                    await prisma.$executeRawUnsafe(`ALTER TABLE "${tableName}" ADD COLUMN "firmId" INTEGER DEFAULT 1;`);
                    console.log(`✅ firmId added to ${tableName}`);
                }
            } catch (e) {
                // Table might not exist, but log the exact error if ALTER TABLE fails
                console.error(`❌ CRITICAL: Failed to add firmId to ${tableName}: ${e.message}`);
            }
        };

        // All tables that reference Firm in the Prisma schema
        const firmDependentTables = [
            'Transaction', 'Invoice', 'PurchaseBill', 'Payment',
            'Quotation', 'DeliveryChallan', 'CreditNote', 'DebitNote',
            'StockMovement', 'DayLedger', 'ImportLog'
        ];
        for (const table of firmDependentTables) {
            await addFirmIdColumn(table);
        }

        // ═══════════════════════════════════════════════════════════════════════
        // BACKFILL: Set firmId = 1 on ALL existing rows that have NULL firmId.
        // ALTER TABLE ADD COLUMN DEFAULT only sets default for future INSERTs,
        // it does NOT update existing rows. This UPDATE is essential.
        // ═══════════════════════════════════════════════════════════════════════
        for (const table of firmDependentTables) {
            try {
                const result = await prisma.$executeRawUnsafe(
                    `UPDATE "${table}" SET "firmId" = 1 WHERE "firmId" IS NULL;`
                );
                if (result > 0) {
                    console.log(`✅ Backfilled ${result} rows in ${table} with firmId=1`);
                }
            } catch (e) {
                // Table might not exist, that's fine
                console.log(`ℹ️  Skipping backfill for ${table}: ${e.message}`);
            }
        }

        // Check and Seed Default Firm (Firm 1)
        const firmCount = await prisma.firm.count();
        if (firmCount === 0) {
            console.log('Seeding Default Firm (ID: 1)...');

            // Try to fetch existing business profile
            let bp = null;
            try {
                bp = await prisma.businessProfile.findFirst();
            } catch (e) {
                console.log('No BusinessProfile table yet, using defaults.');
            }

            await prisma.firm.create({
                data: {
                    id: 1, // Force ID 1
                    name: bp?.businessName || 'Default Firm',
                    code: 'DFLT',
                    businessName: bp?.businessName,
                    gstin: bp?.gstin,
                    pan: bp?.pan,
                    phone: bp?.phone,
                    email: bp?.email,
                    address: bp?.address,
                    city: bp?.city,
                    state: bp?.state,
                    pincode: bp?.pincode,
                    bankName: bp?.bankName,
                    accountNumber: bp?.accountNumber,
                    ifsc: bp?.ifsc,
                    upiId: bp?.upiId,
                    invoicePrefix: bp?.invoicePrefix || 'INV-',
                    purchaseBillPrefix: bp?.purchasePrefix || 'PB-',
                    quotationPrefix: bp?.quotationPrefix || 'QT-',
                    challanPrefix: bp?.challanPrefix || 'DC-',
                    creditNotePrefix: bp?.creditNotePrefix || 'CN-',
                    debitNotePrefix: bp?.debitNotePrefix || 'DN-',
                    invoiceTerms: bp?.invoiceTerms
                }
            });
            console.log('✅ Default Firm created successfully.');
        } else {
            console.log(`✅ ${firmCount} Firm(s) already exist.`);
        }

    } catch (e) {
        console.error('Migration check failed:', e);
    }
}

// We do not call ensureSchema() here anymore. We call it before app.listen() at the bottom.



// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
});

// Health check with version (for diagnostics)
app.get('/api/health-check', (req, res) => {
    // Explicitly set CORS headers for webview
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Content-Type', 'application/json');

    res.json({ version: "0.1.137", status: "active" });
});

// Auth routes
app.get('/api/auth/status', async (req, res) => {
    try {
        const count = await prisma.user.count();
        res.json({ hasUsers: count > 0 });
    } catch (e) {
        console.error('Auth status error:', e);
        res.status(500).json({ error: 'Failed to check status' });
    }
});

app.post('/api/auth/setup', async (req, res) => {
    try {
        const count = await prisma.user.count();
        if (count > 0) return res.status(403).json({ error: 'Setup already completed' });

        const { username, password, question, answer } = req.body;
        if (!username || !password || !question || !answer) return res.status(400).json({ error: 'Missing fields' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const hashedAnswer = await bcrypt.hash(answer.toLowerCase().trim(), 10);

        const newUser = await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                role: 'ADMIN'
            }
        });

        // Use Raw SQL for update
        await prisma.$executeRawUnsafe(
            'UPDATE User SET securityQuestion = ?, securityAnswer = ? WHERE id = ?',
            question,
            hashedAnswer,
            newUser.id
        );

        // Return same structure as login for auto-login
        res.json({ id: newUser.id, username: newUser.username, role: newUser.role });
    } catch (e) {
        console.error('Setup error:', e);
        res.status(500).json({ error: 'Setup failed: ' + e.message });
    }
});

// Auth routes
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        console.log(`Login attempt for: ${username}`);

        // Find user by username only
        const user = await prisma.user.findUnique({
            where: { username },
        });

        if (!user) {
            console.log('User not found in DB');
            return res.status(401).json({ error: 'Invalid credentials (user not found)' });
        }

        console.log(`User found: ${user.username}, Role: ${user.role}, Password stored: ${user.password}`);

        let isValid = false;

        // 1. Check plaintext (legacy/dev)
        if (user.password === password) {
            console.log('Plaintext password match!');
            isValid = true;
        }
        // 2. Check bcrypt hash
        else {
            try {
                // Only attempt compare if it looks like a hash (optional, but safe)
                console.log('Checking bcrypt...');
                isValid = await bcrypt.compare(password, user.password);
                console.log(`Bcrypt result: ${isValid}`);
            } catch (e) {
                // If compare fails (e.g. invalid salt), treat as invalid
                console.log('Bcrypt error:', e.message);
                isValid = false;
            }
        }

        if (!isValid) {
            console.log('Password mismatch');
            return res.status(401).json({ error: 'Invalid credentials (password mismatch)' });
        }

        console.log('Login successful');

        // Check recovery status via Raw SQL (as field might be missing in Client)
        const recoveryCheck = await prisma.$queryRaw`SELECT securityQuestion FROM User WHERE id = ${user.id}`;
        const hasRecovery = !!(recoveryCheck[0] && recoveryCheck[0].securityQuestion);

        const userData = {
            id: user.id,
            username: user.username,
            role: user.role,
            hasRecovery
        };

        res.json(userData);
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ==================== USER MANAGEMENT ROUTES ====================

// Register API Routes — with error handling so failures surface as JSON, not HTML
console.log('[server] Registering SleekBill integration routes...');
app.use('/api/products', require('./routes/products'));
app.use('/api/clients', require('./routes/clients'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/purchase-bills', require('./routes/purchase-bills'));
app.use('/api/import', require('./routes/import'));
app.use('/api/quotes', require('./routes/quotations-new'));
app.use('/api/delivery-challans', require('./routes/delivery-challans'));
app.use('/api/credit-notes', require('./routes/credit-notes'));
app.use('/api/debit-notes', require('./routes/debit-notes'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/business-profile', require('./routes/business-profile'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/flow', require('./routes/flow'));
app.use('/api/insights', require('./routes/insights'));
app.use('/api/firms', require('./routes/firms'));
console.log('[server] Route registration complete.');

// Global Error Handler for JSON responses
app.use((err, req, res, next) => {
    console.error('SERVER ERROR:', err);
    res.status(500).json({
        error: 'Internal Server Error',
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
});


// GET all users (admin only)
app.get('/api/users', async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                username: true,
                role: true
            },
            orderBy: { username: 'asc' }
        });
        res.json(users);
    } catch (e) {
        console.error('Get users error:', e);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// POST create new user (admin only)
app.post('/api/users', async (req, res) => {
    try {
        const { username, password, role } = req.body;

        // Check if user already exists
        const existing = await prisma.user.findUnique({
            where: { username }
        });

        if (existing) {
            return res.status(400).json({ error: 'Username already exists' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                role: role || 'user'
            },
            select: {
                id: true,
                username: true,
                role: true
            }
        });

        res.json(newUser);
    } catch (e) {
        console.error('Create user error:', e);
        res.status(500).json({ error: 'Failed to create user' });
    }
});

// DELETE user (admin only)
app.delete('/api/users/:id', async (req, res) => {
    try {
        const userId = parseInt(req.params.id);

        // Prevent deleting user ID 1 (primary admin)
        if (userId === 1) {
            return res.status(403).json({ error: 'Cannot delete primary admin user' });
        }

        await prisma.user.delete({
            where: { id: userId }
        });

        res.json({ success: true });
    } catch (e) {
        console.error('Delete user error:', e);
        res.status(500).json({ error: 'Failed to delete user' });
    }
});

// ==================== QUOTATION ROUTES ====================

// GET all quotations
app.get('/api/quotations', async (req, res) => {
    try {
        const quotations = await prisma.quotation.findMany({
            include: {
                createdBy: { select: { id: true, username: true } },
                items: {
                    include: {
                        sourcingOptions: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json(quotations);
    } catch (e) {
        console.error('Get quotations error:', e);
        res.status(500).json({ error: 'Failed to fetch quotations' });
    }
});

// GET single quotation by ID
app.get('/api/quotations/:id', async (req, res) => {
    try {
        const quotation = await prisma.quotation.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                createdBy: { select: { id: true, username: true } },
                items: {
                    include: {
                        sourcingOptions: true
                    }
                }
            }
        });

        if (!quotation) {
            return res.status(404).json({ error: 'Quotation not found' });
        }

        res.json(quotation);
    } catch (e) {
        console.error('Get quotation error:', e);
        res.status(500).json({ error: 'Failed to fetch quotation' });
    }
});

// POST create new quotation
app.post('/api/quotations', async (req, res) => {
    try {
        const { customerName, note, gstRate, marginRate, userId, subTotal, gstAmount, marginAmount, grandTotal, items } = req.body;

        const quotation = await prisma.quotation.create({
            data: {
                customerName,
                note,
                gstRate,
                marginRate,
                subTotal,
                gstAmount,
                marginAmount,
                grandTotal,
                createdById: userId || 1,
                items: {
                    create: items.map(item => ({
                        componentName: item.componentName,
                        dealerName: item.dealerName,
                        quantity: item.quantity,
                        dealerPrice: item.dealerPrice,
                        priceType: item.priceType,
                        basePrice: item.basePrice,
                        gstAmount: item.gstAmount,
                        marginAmount: item.marginAmount,
                        sellingPrice: item.sellingPrice,
                        lineTotal: item.lineTotal,
                        sourcingOptions: {
                            create: (item.sourcingOptions || []).map(opt => ({
                                dealerName: opt.dealerName,
                                dealerPrice: opt.dealerPrice,
                                priceType: opt.priceType
                            }))
                        }
                    }))
                }
            },
            include: {
                items: {
                    include: {
                        sourcingOptions: true
                    }
                }
            }
        });

        res.json(quotation);
    } catch (e) {
        console.error('Create quotation error:', e);
        res.status(500).json({ error: 'Failed to create quotation' });
    }
});

// PUT update quotation
app.put('/api/quotations/:id', async (req, res) => {
    try {
        const { customerName, note, gstRate, marginRate, userId, subTotal, gstAmount, marginAmount, grandTotal, items } = req.body;
        const quotationId = parseInt(req.params.id);

        // Delete existing items and create new ones (simpler than updating)
        await prisma.quotationItem.deleteMany({
            where: { quotationId }
        });

        const quotation = await prisma.quotation.update({
            where: { id: quotationId },
            data: {
                customerName,
                note,
                gstRate,
                marginRate,
                subTotal,
                gstAmount,
                marginAmount,
                grandTotal,
                updatedById: userId || 1,
                items: {
                    create: items.map(item => ({
                        componentName: item.componentName,
                        dealerName: item.dealerName,
                        quantity: item.quantity,
                        dealerPrice: item.dealerPrice,
                        priceType: item.priceType,
                        basePrice: item.basePrice,
                        gstAmount: item.gstAmount,
                        marginAmount: item.marginAmount,
                        sellingPrice: item.sellingPrice,
                        lineTotal: item.lineTotal,
                        sourcingOptions: {
                            create: (item.sourcingOptions || []).map(opt => ({
                                dealerName: opt.dealerName,
                                dealerPrice: opt.dealerPrice,
                                priceType: opt.priceType
                            }))
                        }
                    }))
                }
            },
            include: {
                items: {
                    include: {
                        sourcingOptions: true
                    }
                }
            }
        });

        res.json(quotation);
    } catch (e) {
        console.error('Update quotation error:', e);
        res.status(500).json({ error: 'Failed to update quotation' });
    }
});

// DELETE quotation
app.delete('/api/quotations/:id', async (req, res) => {
    try {
        await prisma.quotation.delete({
            where: { id: parseInt(req.params.id) }
        });
        res.json({ success: true });
    } catch (e) {
        console.error('Delete quotation error:', e);
        res.status(500).json({ error: 'Failed to delete quotation' });
    }
});

// POST clone quotation
app.post('/api/quotations/:id/clone', async (req, res) => {
    try {
        const original = await prisma.quotation.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                items: {
                    include: {
                        sourcingOptions: true
                    }
                }
            }
        });

        if (!original) {
            return res.status(404).json({ error: 'Quotation not found' });
        }

        const cloned = await prisma.quotation.create({
            data: {
                customerName: original.customerName + ' (Copy)',
                note: original.note,
                gstRate: original.gstRate,
                marginRate: original.marginRate,
                subTotal: original.subTotal,
                gstAmount: original.gstAmount,
                marginAmount: original.marginAmount,
                grandTotal: original.grandTotal,
                createdById: original.createdById,
                items: {
                    create: original.items.map(item => ({
                        componentName: item.componentName,
                        dealerName: item.dealerName,
                        quantity: item.quantity,
                        dealerPrice: item.dealerPrice,
                        priceType: item.priceType,
                        basePrice: item.basePrice,
                        gstAmount: item.gstAmount,
                        marginAmount: item.marginAmount,
                        sellingPrice: item.sellingPrice,
                        lineTotal: item.lineTotal,
                        sourcingOptions: {
                            create: item.sourcingOptions.map(opt => ({
                                dealerName: opt.dealerName,
                                dealerPrice: opt.dealerPrice,
                                priceType: opt.priceType
                            }))
                        }
                    }))
                }
            },
            include: {
                items: {
                    include: {
                        sourcingOptions: true
                    }
                }
            }
        });

        res.json(cloned);
    } catch (e) {
        console.error('Clone quotation error:', e);
        res.status(500).json({ error: 'Failed to clone quotation' });
    }
});

// ==================== ANALYTICS ROUTES ====================

// Expense Optimization API
app.get('/api/analytics/optimization', async (req, res) => {
    try {
        // Get transactions from last 6 months
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

        const transactions = await prisma.transaction.findMany({
            where: {
                date: { gte: sixMonthsAgo }
            },
            include: {
                txType: true,
                category: true,
                person: true
            },
            orderBy: { date: 'desc' }
        });

        const suggestions = [];

        // 1. Category Spike Detection - compare current month to 3-month average
        const now = new Date();
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

        const categorySpending = {};
        const categorySpendingPrev = {};

        transactions.filter(t => t.txType.direction === 'OUT').forEach(t => {
            const catName = t.category?.name || 'Uncategorized';
            const amount = Number(t.amount);

            if (new Date(t.date) >= currentMonthStart) {
                categorySpending[catName] = (categorySpending[catName] || 0) + amount;
            } else if (new Date(t.date) >= threeMonthsAgo) {
                categorySpendingPrev[catName] = (categorySpendingPrev[catName] || 0) + amount;
            }
        });

        // Check for spikes
        Object.entries(categorySpending).forEach(([cat, currentAmount]) => {
            const prevAvg = (categorySpendingPrev[cat] || 0) / 3;
            if (prevAvg > 0 && currentAmount > prevAvg * 1.4) {
                const percentIncrease = Math.round(((currentAmount - prevAvg) / prevAvg) * 100);
                suggestions.push({
                    id: `spike-${cat.toLowerCase().replace(/\s+/g, '-')}`,
                    type: 'warning',
                    title: `${cat} Spending Spike`,
                    message: `${cat} spending is ${percentIncrease}% higher than your 3-month average.`,
                    potentialSavings: Math.round(currentAmount - prevAvg),
                    category: cat,
                    action: `Review recent ${cat.toLowerCase()} expenses`
                });
            }
        });

        // 2. Recurring Expense Detection - find similar payments to same party
        const partyPayments = {};
        transactions.filter(t => t.txType.direction === 'OUT' && t.person).forEach(t => {
            const partyName = t.person.name;
            if (!partyPayments[partyName]) partyPayments[partyName] = [];
            partyPayments[partyName].push({ amount: Number(t.amount), date: t.date });
        });

        const recurringExpenses = Object.entries(partyPayments)
            .filter(([_, payments]) => payments.length >= 3)
            .map(([party, payments]) => ({
                party,
                count: payments.length,
                totalAmount: payments.reduce((s, p) => s + p.amount, 0),
                avgAmount: payments.reduce((s, p) => s + p.amount, 0) / payments.length
            }))
            .sort((a, b) => b.totalAmount - a.totalAmount)
            .slice(0, 5);

        // 3. High-Frequency Low-Value Detection
        const smallTxns = transactions.filter(t =>
            t.txType.direction === 'OUT' && Number(t.amount) < 500
        );
        if (smallTxns.length > 20) {
            const totalSmall = smallTxns.reduce((s, t) => s + Number(t.amount), 0);
            suggestions.push({
                id: 'small-txns',
                type: 'tip',
                title: 'Many Small Transactions',
                message: `You have ${smallTxns.length} small transactions under ₹500 totaling ₹${totalSmall.toLocaleString('en-IN')}. Consider consolidating purchases.`,
                potentialSavings: null,
                action: 'Review small recurring expenses'
            });
        }

        // 4. Top Category Breakdown
        const categoryBreakdown = Object.entries(categorySpending)
            .map(([name, amount]) => ({ name, amount, type: 'expense' }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 8);

        res.json({
            suggestions,
            categoryBreakdown,
            recurringExpenses,
            summary: {
                totalAnalyzed: transactions.length,
                period: '6 months',
                suggestionsCount: suggestions.length
            }
        });
    } catch (e) {
        console.error('Optimization analytics error:', e);
        res.status(500).json({ error: 'Failed to analyze expenses' });
    }
});

// AI CFO Advisor API (with optional Gemini integration)
app.get('/api/analytics/cfo', async (req, res) => {
    try {
        // Get financial context
        const now = new Date();
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const transactions = await prisma.transaction.findMany({
            where: { date: { gte: thirtyDaysAgo } },
            include: { txType: true, category: true }
        });

        // Calculate metrics
        let totalIncome = 0, totalExpense = 0;
        const categoryTotals = {};

        transactions.forEach(t => {
            const amount = Number(t.amount);
            if (t.txType.direction === 'IN') {
                totalIncome += amount;
            } else {
                totalExpense += amount;
                const cat = t.category?.name || 'Other';
                categoryTotals[cat] = (categoryTotals[cat] || 0) + amount;
            }
        });

        const netCashFlow = totalIncome - totalExpense;
        const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome * 100) : 0;
        const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];

        // Generate rule-based advice (Gemini integration placeholder)
        const advice = [];

        // Check if Gemini API key is configured
        const geminiKey = process.env.GEMINI_API_KEY;
        if (geminiKey && geminiKey !== 'your_api_key_here') {
            try {
                // Gemini integration - dynamic advice generation
                const { GoogleGenerativeAI } = require("@google/generative-ai");
                const genAI = new GoogleGenerativeAI(geminiKey);
                const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

                const prompt = `You are a CFO advisor for a small business. Based on these 30-day metrics:
- Total Income: ₹${totalIncome.toLocaleString('en-IN')}
- Total Expenses: ₹${totalExpense.toLocaleString('en-IN')}  
- Net Cash Flow: ₹${netCashFlow.toLocaleString('en-IN')}
- Savings Rate: ${savingsRate.toFixed(1)}%
- Top Expense Category: ${topCategory ? topCategory[0] + ' (₹' + topCategory[1].toLocaleString('en-IN') + ')' : 'None'}

Provide exactly 3 short, actionable financial advice items as JSON array:
[{"priority": "high|medium|low", "title": "Brief title", "message": "1-2 sentence advice"}]`;

                const result = await model.generateContent(prompt);
                const responseText = result.response.text();

                // Parse JSON from response
                const jsonMatch = responseText.match(/\[[\s\S]*\]/);
                if (jsonMatch) {
                    const aiAdvice = JSON.parse(jsonMatch[0]);
                    advice.push(...aiAdvice.map((a, i) => ({
                        id: `ai-${i}`,
                        priority: a.priority,
                        title: a.title,
                        message: a.message,
                        source: 'ai'
                    })));
                }
            } catch (aiError) {
                console.error('Gemini AI error:', aiError);
                // Fall back to rule-based
            }
        }

        // Add rule-based advice if no AI advice
        if (advice.length === 0) {
            if (netCashFlow < 0) {
                advice.push({
                    id: 'negative-cashflow',
                    priority: 'high',
                    title: 'Negative Cash Flow Alert',
                    message: `Your expenses exceed income by ₹${Math.abs(netCashFlow).toLocaleString('en-IN')}. Review spending immediately.`,
                    source: 'rule'
                });
            } else if (savingsRate > 20) {
                advice.push({
                    id: 'healthy-savings',
                    priority: 'low',
                    title: 'Healthy Savings Rate',
                    message: `Excellent! You're saving ${savingsRate.toFixed(0)}% of income. Consider investing the surplus.`,
                    source: 'rule'
                });
            } else if (savingsRate < 10) {
                advice.push({
                    id: 'low-savings',
                    priority: 'medium',
                    title: 'Low Savings Rate',
                    message: `Savings rate of ${savingsRate.toFixed(0)}% is below recommended 20%. Look for cost-cutting opportunities.`,
                    source: 'rule'
                });
            }

            if (topCategory && topCategory[1] > totalExpense * 0.4) {
                advice.push({
                    id: 'category-concentration',
                    priority: 'medium',
                    title: 'Expense Concentration',
                    message: `${Math.round(topCategory[1] / totalExpense * 100)}% of expenses are in ${topCategory[0]}. Diversify or negotiate better rates.`,
                    source: 'rule'
                });
            }

            // Add general advice
            advice.push({
                id: 'review-recurring',
                priority: 'low',
                title: 'Review Subscriptions',
                message: 'Regularly audit recurring expenses. Cancel unused services and negotiate better terms.',
                source: 'rule'
            });
        }

        res.json({
            advice,
            metrics: {
                totalIncome,
                totalExpense,
                netCashFlow,
                savingsRate: parseFloat(savingsRate.toFixed(1)),
                transactionCount: transactions.length,
                topCategory: topCategory ? { name: topCategory[0], amount: topCategory[1] } : null
            },
            geminiEnabled: !!(geminiKey && geminiKey !== 'your_api_key_here')
        });
    } catch (e) {
        console.error('CFO analytics error:', e);
        res.status(500).json({ error: 'Failed to generate CFO advice' });
    }
});

// AI Parse (Smart Diary Mode)
app.post('/api/ai/parse', async (req, res) => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ error: 'No text provided' });

        const geminiKey = process.env.GEMINI_API_KEY;
        if (!geminiKey || geminiKey === 'your_api_key_here') {
            return res.status(503).json({ error: 'Gemini API not configured' });
        }

        const { GoogleGenerativeAI } = require("@google/generative-ai");
        const genAI = new GoogleGenerativeAI(geminiKey);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

        const today = new Date().toISOString().split('T')[0];

        let promptParts = [];

        if (image) {
            promptParts = [
                {
                    inlineData: {
                        data: image.split(',')[1] || image,
                        mimeType: mimeType || "image/jpeg"
                    }
                },
                `You are an expert accounting assistant. Parse this image (handwritten receipt or diary page) into a JSON array of transactions.
                 
                 Current Date: ${today}

                 Rules:
                 1. Identify separate items or transactions.
                 2. For each, extract:
                    - "amount": number (clean number)
                    - "date": YYYY-MM-DD. (Smartly parse dates like 08/09/25 as DD/MM/YY -> 2025-09-08 unless context suggests otherwise. Default to ${today} if missing.)
                    - "description": string (the item name, e.g. "Samsung 128GB Mem", "Dahua Hero 3MP")
                    - "type": "EXPENSE" or "INCOME" (Context: "Received" header = INCOME, otherwise usually EXPENSE)
                    - "categoryGuess": string (e.g. "Electronics", "Groceries")
                 3. If the image contains a "Total" line, do NOT treat it as a separate transaction.
                 4. Respond ONLY with the raw JSON array.
                `
            ];
        } else {
            promptParts = [`
            You are an accounting assistant. Parse the following unstructured text from a diary page into a structured JSON array of financial transactions.
            
            Text to parse:
            "${text}"
    
            Rules:
            1. Identify separate transactions (each line or block might be one).
            2. For each, extract:
               - "amount": number (positive for income, negative for expense if clear, otherwise positive)
               - "date": YYYY-MM-DD (if year is missing, use ${today.split('-')[0]})
               - "description": string (keep it brief, e.g. "Paid to Rahul", "Grocery")
               - "type": "EXPENSE" or "INCOME" (guess based on context like 'paid', 'spent', 'received', 'credited')
               - "categoryGuess": string (a short 1-2 word category guess like "Food", "Rent", "Salary")
            3. Respond ONLY with the raw JSON array. No markdown blocks.
            `];
        }

        const result = await model.generateContent(promptParts);
        let responseText = result.response.text();

        // Clean up markdown if present
        responseText = responseText.replace(/```json/g, '').replace(/```/g, '').trim();

        const transactions = JSON.parse(responseText);
        res.json(transactions);

    } catch (e) {
        console.error('AI Parse error:', e);
        res.status(500).json({ error: 'Failed to parse text with AI' });
    }
});


// Start Server
const PORT = process.env.PORT || 3456;

function startServer(retryCount = 0) {
    const server = app.listen(PORT, '0.0.0.0', () => {
        const logMessage = `
===========================================
🚀 API SERVER STARTED SUCCESSFULLY
===========================================
Time: ${new Date().toISOString()}
Port: ${PORT}
Host: 0.0.0.0
URL: http://0.0.0.0:${PORT}
Health Check: http://localhost:${PORT}/api/health-check
Process ID: ${process.pid}
===========================================
`;
        console.log(logMessage);

        // Write diagnostic file to confirm server is running
        try {
            const diagnosticPath = path.join(process.env.APPDATA || '.', 'HorizonCashflowManager', 'server_running.txt');
            fs.writeFileSync(diagnosticPath, `Server started at ${new Date().toISOString()}\nPort: ${PORT}\nPID: ${process.pid}\n`);
            console.log(`✅ Diagnostic file written to: ${diagnosticPath}`);
        } catch (e) {
            console.error('❌ Failed to write diagnostic file:', e);
        }
    });

    // Handle port-in-use errors with auto-recovery
    server.on('error', (err) => {
        console.error('❌ SERVER ERROR:', err);
        if (err.code === 'EADDRINUSE' && retryCount < 2) {
            console.log(`⚠️  Port ${PORT} is already in use! Attempting to kill the old process...`);

            // On Windows, find and kill the process occupying the port
            const { exec } = require('child_process');
            exec(`netstat -ano | findstr :${PORT} | findstr LISTENING`, (error, stdout) => {
                if (error || !stdout.trim()) {
                    console.error('Could not find process on port. Retrying anyway...');
                    setTimeout(() => startServer(retryCount + 1), 2000);
                    return;
                }

                // Parse PID from netstat output (last column)
                const lines = stdout.trim().split('\n');
                const pids = new Set();
                lines.forEach(line => {
                    const parts = line.trim().split(/\s+/);
                    const pid = parts[parts.length - 1];
                    if (pid && pid !== '0' && pid !== String(process.pid)) {
                        pids.add(pid);
                    }
                });

                if (pids.size === 0) {
                    console.log('No foreign PID found. Retrying in 2s...');
                    setTimeout(() => startServer(retryCount + 1), 2000);
                    return;
                }

                let killed = 0;
                pids.forEach(pid => {
                    console.log(`Killing old process PID: ${pid}`);
                    exec(`taskkill /F /PID ${pid}`, (killErr) => {
                        killed++;
                        if (killErr) {
                            console.error(`Failed to kill PID ${pid}:`, killErr.message);
                        } else {
                            console.log(`✅ Killed PID ${pid}`);
                        }
                        // After attempting to kill all PIDs, retry starting the server
                        if (killed === pids.size) {
                            console.log('Retrying server start in 1.5s...');
                            setTimeout(() => startServer(retryCount + 1), 1500);
                        }
                    });
                });
            });
        } else if (err.code === 'EADDRINUSE') {
            console.error(`⚠️  Port ${PORT} still in use after retries. Server cannot start.`);
        }
    });
}

startServer();

// Graceful shutdown
process.on('SIGTERM', async () => {
    await prisma.$disconnect();
    process.exit(0);
});

// --- Auth & Recovery Routes ---

// Change Password
app.put('/api/profile/password', async (req, res) => {
    try {
        const { userId, newPassword } = req.body;
        if (!userId || !newPassword) return res.status(400).json({ error: 'Missing fields' });

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await prisma.user.update({
            where: { id: parseInt(userId) },
            data: { password: hashedPassword }
        });
        res.json({ success: true });
    } catch (e) {
        console.error('Password change error:', e);
        res.status(500).json({ error: 'Failed to update password' });
    }
});

// Set Security Question
app.post('/api/auth/set-recovery', async (req, res) => {
    try {
        const { userId, question, answer } = req.body;
        if (!userId || !question || !answer) return res.status(400).json({ error: 'Missing fields' });

        const hashedAnswer = await bcrypt.hash(answer.toLowerCase().trim(), 10);

        // Use Raw SQL for update
        await prisma.$executeRawUnsafe(
            'UPDATE User SET securityQuestion = ?, securityAnswer = ? WHERE id = ?',
            question,
            hashedAnswer,
            parseInt(userId)
        );

        res.json({ success: true });
    } catch (e) {
        console.error('Set recovery error:', e);
        res.status(500).json({ error: 'Failed to set recovery: ' + e.message });
    }
});

// Recover Password
app.post('/api/auth/recover', async (req, res) => {
    try {
        const { username, answer, newPassword } = req.body;
        if (!username || !answer || !newPassword) return res.status(400).json({ error: 'Missing fields' });

        // Use Raw SQL to find user with security fields
        const users = await prisma.$queryRaw`SELECT * FROM User WHERE username = ${username} LIMIT 1`;
        const user = users[0];

        if (!user || !user.securityAnswer) return res.status(400).json({ error: 'Invalid user or recovery not set' });

        const isValid = await bcrypt.compare(answer.toLowerCase().trim(), user.securityAnswer);
        if (!isValid) return res.status(400).json({ error: 'Incorrect security answer' });

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedPassword }
        });

        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Recovery failed: ' + e.message });
    }
});

// Get Security Question (for UI)
app.get('/api/auth/question/:username', async (req, res) => {
    try {
        const users = await prisma.$queryRaw`SELECT securityQuestion FROM User WHERE username = ${req.params.username} LIMIT 1`;
        const user = users[0];

        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json({ question: user.securityQuestion }); // Return null if not set
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch question' });
    }
});

// --- API Routes ---

// --- Ledger Routes ---

// Get active ledger period with running totals
app.get('/api/ledger/active', async (req, res) => {
    try {
        const activeLedger = await prisma.dayLedger.findFirst({
            where: { isClosed: false },
            orderBy: { date: 'desc' }
        });

        if (!activeLedger) {
            return res.json(null);
        }

        // Calculate totals for today
        const startOfDay = new Date(activeLedger.date);
        const endOfDay = new Date(activeLedger.date);
        endOfDay.setHours(23, 59, 59, 999);

        const txns = await prisma.transaction.findMany({
            where: {
                date: {
                    gte: startOfDay,
                    lte: endOfDay,
                }
            },
            include: { txType: true }
        });

        let totalIn = 0;
        let totalOut = 0;
        let netChange = 0;

        for (const tx of txns) {
            if (tx.signedAmount > 0) {
                totalIn += tx.signedAmount;
            } else {
                totalOut += Math.abs(tx.signedAmount);
            }
            netChange += tx.signedAmount;
        }

        const currentBalance = activeLedger.opening + netChange;

        res.json({
            ...activeLedger,
            totalIn,
            totalOut,
            currentBalance
        });
    } catch (error) {
        console.error('Error fetching active ledger:', error);
        res.status(500).json({ error: 'Failed to fetch active ledger' });
    }
});

// Open a new ledger period (start day)
app.post('/api/ledger/open', async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Check if already exists
        const existing = await prisma.dayLedger.findUnique({
            where: { date: today }
        });

        if (existing) {
            if (existing.isClosed) {
                // Allow reopening the ledger for today
                const reopened = await prisma.dayLedger.update({
                    where: { id: existing.id },
                    data: { isClosed: false }
                });
                return res.json(reopened);
            }
            return res.json(existing); // Already open
        }

        // Find last ledger to get opening balance
        const lastLedger = await prisma.dayLedger.findFirst({
            orderBy: { date: 'desc' },
        });

        const openingBalance = lastLedger ? (lastLedger.closing ?? lastLedger.opening) : 0;
        // Logic: if last ledger was closed, use its closing. If not closed (weird?), use opening? 
        // Actually, if last ledger is NOT closed, we generally shouldn't open a new one?
        // But let's assume strict daily ledgers.

        const newLedger = await prisma.dayLedger.create({
            data: {
                date: today,
                opening: openingBalance,
                isClosed: false,
            }
        });

        res.json(newLedger);
    } catch (error) {
        console.error('Error opening ledger:', error);
        res.status(500).json({ error: 'Failed to open ledger' });
    }
});

// Close active ledger period
app.post('/api/ledger/close', async (req, res) => {
    try {
        // Find the active ledger (should be today or the latest open one)
        const activeLedger = await prisma.dayLedger.findFirst({
            where: { isClosed: false },
            orderBy: { date: 'desc' }
        });

        if (!activeLedger) {
            return res.status(400).json({ error: 'No active ledger to close' });
        }

        // Calculate totals from transactions linked to this day?
        // In schema, transactions have `date`.
        // We need to sum up `signedAmount` for all transactions on this ledger date.

        // Define time range for that day
        const startOfDay = new Date(activeLedger.date);
        const endOfDay = new Date(activeLedger.date);
        endOfDay.setHours(23, 59, 59, 999);

        const aggregations = await prisma.transaction.aggregate({
            _sum: {
                signedAmount: true,
            },
            where: {
                date: {
                    gte: startOfDay,
                    lte: endOfDay,
                }
            }
        });

        const totalTransactionAmount = aggregations._sum.signedAmount || 0;
        const closingBalance = activeLedger.opening + totalTransactionAmount;

        const closedLedger = await prisma.dayLedger.update({
            where: { id: activeLedger.id },
            data: {
                closing: closingBalance,
                isClosed: true,
            }
        });

        res.json(closedLedger);
    } catch (error) {
        console.error('Error closing ledger:', error);
        res.status(500).json({ error: 'Failed to close ledger' });
    }
});

// --- Transaction Routes ---

// --- User Management Routes ---

app.get('/api/users', async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            select: { id: true, username: true, role: true }
        });
        res.json(users);
    } catch (e) { res.status(500).json({ error: 'Failed to fetch users' }); }
});

app.post('/api/users', async (req, res) => {
    try {
        const { username, password, role } = req.body;
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                role: role || 'USER'
            }
        });
        res.json({ id: newUser.id, username: newUser.username, role: newUser.role });
    } catch (e) {
        console.error('Create user error:', e);
        res.status(500).json({ error: 'Failed to create user (username might be taken)' });
    }
});

app.delete('/api/users/:id', async (req, res) => {
    try {
        await prisma.user.delete({ where: { id: parseInt(req.params.id) } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Failed to delete user' }); }
});


// --- Transaction Routes ---

// Get recent transactions (with filters for Reports)
app.get('/api/transactions', async (req, res) => {
    try {
        const { limit, startDate, endDate, categoryId, personId, firmId } = req.query;

        const where = {};
        if (firmId === 'ALL') {
            // Fetch for all firms — no filter
        } else {
            const fid = firmId ? parseInt(firmId) : parseInt(req.headers['x-firm-id'] || '1');
            // Include legacy rows where firmId is NULL alongside the target firm
            where.OR = [{ firmId: fid }, { firmId: null }];
        }

        if (startDate && endDate) {
            where.date = {
                gte: new Date(startDate),
                lte: new Date(endDate),
            };
        }
        if (categoryId) where.categoryId = parseInt(categoryId);
        if (personId) where.personId = parseInt(personId);

        const txns = await prisma.transaction.findMany({
            take: limit ? Number(limit) : undefined,
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: {
                txType: true,
                category: true,
                person: true,
                user: { select: { username: true } }, // Include creator name
                firm: { select: { id: true, name: true, code: true } },
            }
        });
        res.json(txns);
    } catch (error) {
        console.error('Error fetching transactions:', error);
        res.status(500).json({ error: 'Failed to fetch transactions' });
    }
});

// --- CSV Export Route ---
app.get('/api/export-csv', async (req, res) => {
    try {
        const { startDate, endDate, categoryId, personId, firmId } = req.query;

        const where = {};
        if (firmId === 'ALL') {
            // Fetch for all firms
        } else {
            const fid = firmId ? parseInt(firmId) : parseInt(req.headers['x-firm-id'] || '1');
            where.OR = [{ firmId: fid }, { firmId: null }];
        }

        if (startDate && endDate) {
            where.date = {
                gte: new Date(startDate),
                lte: new Date(endDate),
            };
        }
        if (categoryId) where.categoryId = parseInt(categoryId);
        if (personId) where.personId = parseInt(personId);

        const txns = await prisma.transaction.findMany({
            where,
            orderBy: { date: 'desc' },
            include: {
                txType: true,
                category: true,
                person: true,
                firm: { select: { id: true, name: true, code: true } },
            }
        });

        // Generate CSV
        const headers = ["Date", "Party", "Category", "Note", "Type", "Amount"];
        const rows = txns.map(tx => [
            new Date(tx.date).toLocaleDateString(),
            tx.person?.name || "",
            tx.category?.name || "",
            tx.note ? tx.note.replace(/,/g, " ") : "",
            tx.txType.name,
            tx.signedAmount
        ]);
        const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");

        // Set headers for file download
        const filename = `report_${startDate || 'all'}_to_${endDate || 'all'}.csv`;
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(csvContent);
    } catch (error) {
        console.error('Error exporting CSV:', error);
        res.status(500).json({ error: 'Failed to export CSV' });
    }
});
// ═══════════════════════════════════════════════════════════════════════════
// DIAGNOSTIC: /api/debug-data — Shows raw database state for debugging
// ═══════════════════════════════════════════════════════════════════════════
app.get('/api/debug-data', async (req, res) => {
    try {
        const counts = {};
        const tables = ['Transaction', 'Invoice', 'PurchaseBill', 'Payment', 'Person', 'Firm'];
        for (const table of tables) {
            try {
                const total = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as cnt FROM "${table}";`);
                const nullFirm = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as cnt FROM "${table}" WHERE "firmId" IS NULL;`).catch(() => [{ cnt: 'N/A' }]);
                const firm1 = await prisma.$queryRawUnsafe(`SELECT COUNT(*) as cnt FROM "${table}" WHERE "firmId" = 1;`).catch(() => [{ cnt: 'N/A' }]);
                counts[table] = {
                    total: Number(total[0]?.cnt || 0),
                    firmIdNull: nullFirm[0]?.cnt,
                    firmId1: firm1[0]?.cnt
                };
            } catch (e) {
                counts[table] = { error: e.message };
            }
        }

        // Sample a few transactions to see actual firmId values
        let sampleTxns = [];
        try {
            sampleTxns = await prisma.$queryRawUnsafe(`SELECT id, firmId, amount, date FROM "Transaction" ORDER BY id DESC LIMIT 5;`);
        } catch (e) {
            sampleTxns = [{ error: e.message }];
        }

        res.json({
            databaseUrl: process.env.DATABASE_URL,
            tableCounts: counts,
            sampleTransactions: sampleTxns,
            timestamp: new Date().toISOString()
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// --- Summary Route — uses RAW SQL to avoid Prisma ORM issues ---
app.get('/api/summary', async (req, res) => {
    try {
        const firmId = req.query.firmId ? parseInt(req.query.firmId) : null;

        // Build firmId filter for raw SQL — include NULL firmId for legacy data
        const firmFilter = firmId
            ? `AND ("firmId" = ${firmId} OR "firmId" IS NULL)`
            : '';

        // 1. Global Balance (all time)
        const balanceResult = await prisma.$queryRawUnsafe(`
            SELECT COALESCE(SUM("signedAmount"), 0) as total
            FROM "Transaction"
            WHERE 1=1 ${firmFilter};
        `);
        const currentBalance = Number(balanceResult[0]?.total || 0);

        // 2. Today's stats
        const todayStr = new Date().toISOString().split('T')[0];

        const todayInResult = await prisma.$queryRawUnsafe(`
            SELECT COALESCE(SUM(t."amount"), 0) as total
            FROM "Transaction" t
            JOIN "TxType" tt ON t."txTypeId" = tt."id"
            WHERE tt."direction" = 'IN'
              AND date(t."date") = '${todayStr}'
              ${firmFilter.replace(/"/g, '"').replace(/"firmId"/g, 't."firmId"')};
        `);
        const todayIn = Number(todayInResult[0]?.total || 0);

        const todayOutResult = await prisma.$queryRawUnsafe(`
            SELECT COALESCE(SUM(t."amount"), 0) as total
            FROM "Transaction" t
            JOIN "TxType" tt ON t."txTypeId" = tt."id"
            WHERE tt."direction" = 'OUT'
              AND date(t."date") = '${todayStr}'
              ${firmFilter.replace(/"/g, '"').replace(/"firmId"/g, 't."firmId"')};
        `);
        const todayOut = Number(todayOutResult[0]?.total || 0);

        // 3. UPI vs Cash split
        const upiResult = await prisma.$queryRawUnsafe(`
            SELECT COALESCE(SUM(t."signedAmount"), 0) as total
            FROM "Transaction" t
            JOIN "TxType" tt ON t."txTypeId" = tt."id"
            WHERE tt."name" LIKE '%UPI%'
              ${firmFilter.replace(/"/g, '"').replace(/"firmId"/g, 't."firmId"')};
        `);
        const upiBalance = Number(upiResult[0]?.total || 0);
        const cashBalance = currentBalance - upiBalance;

        console.log(`[summary] firmId=${firmId}, balance=${currentBalance}, todayIn=${todayIn}, todayOut=${todayOut}`);

        res.json({
            currentBalance,
            cashBalance,
            upiBalance,
            todayIn,
            todayOut
        });
    } catch (e) {
        console.error("Summary error", e);
        res.status(500).json({ error: "Failed to fetch summary: " + e.message });
    }
});

// Create new transaction
app.post('/api/transactions', async (req, res) => {
    try {
        const { date, amount, txTypeId, categoryId, personId, note, userId, force } = req.body;

        // ✅ VALIDATION: Check mandatory fields
        if (!date || date.trim() === '') {
            return res.status(400).json({ error: 'Date is required' });
        }

        if (!amount || amount === '' || isNaN(parseFloat(amount))) {
            return res.status(400).json({ error: 'Valid amount is required' });
        }

        if (!txTypeId || txTypeId === '') {
            return res.status(400).json({ error: 'Transaction Type is required' });
        }

        const finalAmount = parseFloat(amount);
        if (finalAmount <= 0) {
            return res.status(400).json({ error: 'Amount must be greater than 0' });
        }

        const txType = await prisma.txType.findUnique({ where: { id: parseInt(txTypeId) } });
        if (!txType) return res.status(400).json({ error: 'Invalid Transaction Type' });

        const signedAmount = txType.direction === 'OUT' ? -finalAmount : finalAmount;

        // --- Duplicate Detection (skip if force=true) ---
        if (!force) {
            const existingDuplicate = await prisma.transaction.findFirst({
                where: {
                    date: new Date(date),
                    amount: finalAmount,
                    txTypeId: parseInt(txTypeId),
                    categoryId: categoryId ? parseInt(categoryId) : null,
                    personId: personId ? parseInt(personId) : null,
                },
                include: {
                    txType: true,
                    category: true,
                    person: true,
                    user: { select: { username: true } }
                },
                orderBy: { createdAt: 'desc' }
            });

            if (existingDuplicate) {
                return res.status(409).json({
                    error: 'DUPLICATE_TRANSACTION',
                    message: `An identical transaction already exists (created by "${existingDuplicate.user?.username || 'Unknown'}").`,
                    existingTransaction: {
                        id: existingDuplicate.id,
                        date: existingDuplicate.date,
                        amount: existingDuplicate.amount,
                        type: existingDuplicate.txType?.name,
                        direction: existingDuplicate.txType?.direction,
                        category: existingDuplicate.category?.name || null,
                        person: existingDuplicate.person?.name || null,
                        note: existingDuplicate.note,
                        createdBy: existingDuplicate.user?.username || 'Unknown',
                        createdAt: existingDuplicate.createdAt,
                    }
                });
            }
        }

        // Valid User ID Logic
        let ownerId = userId ? parseInt(userId) : null;
        if (ownerId) {
            const userExists = await prisma.user.findUnique({ where: { id: ownerId } });
            if (!userExists) ownerId = null;
        }

        if (!ownerId) {
            const anyUser = await prisma.user.findFirst();
            if (anyUser) {
                ownerId = anyUser.id;
            } else {
                // Create default user if missing
                const hashedPassword = await bcrypt.hash('admin123', 10);
                const newUser = await prisma.user.create({
                    data: { username: 'admin', password: hashedPassword, role: 'ADMIN' }
                });
                ownerId = newUser.id;
            }
        }

        const newTx = await prisma.transaction.create({
            data: {
                date: new Date(date),
                amount: finalAmount,
                signedAmount,
                txTypeId: parseInt(txTypeId), // Ensure Int
                categoryId: categoryId ? parseInt(categoryId) : null,
                personId: personId ? parseInt(personId) : null,
                note,
                userId: ownerId,
            },
            include: {
                txType: true,
                category: true,
                person: true,
                user: { select: { username: true } }
            }
        });
        res.json(newTx);
    } catch (error) {
        console.error('Error creating transaction:', error);
        res.status(500).json({ error: 'Failed to create transaction: ' + error.message });
    }
});

// Update transaction
app.put('/api/transactions/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { date, amount, txTypeId, categoryId, personId, note } = req.body;



        const existingTx = await prisma.transaction.findUnique({ where: { id: parseInt(id) } });
        if (!existingTx) return res.status(404).json({ error: 'Transaction not found' });



        let signedAmount = existingTx.signedAmount;
        let finalAmount = parseFloat(amount);

        // Fetch type direction
        const typeId = txTypeId ? parseInt(txTypeId) : existingTx.txTypeId;
        const txType = await prisma.txType.findUnique({ where: { id: typeId } });

        if (txType) {
            signedAmount = txType.direction === 'OUT' ? -finalAmount : finalAmount;
        }

        const updatedTx = await prisma.transaction.update({
            where: { id: parseInt(id) },
            data: {
                date: new Date(date),
                amount: finalAmount,
                signedAmount,
                txTypeId: parseInt(typeId),
                categoryId: categoryId ? parseInt(categoryId) : null,
                personId: personId ? parseInt(personId) : null,
                note,
            },
            include: { txType: true, category: true, person: true, user: { select: { username: true } } }
        });
        res.json(updatedTx);
    } catch (error) {
        console.error('Error updating transaction:', error);
        res.status(500).json({ error: 'Failed to update transaction: ' + error.message });
    }
});

// Delete transaction
app.delete('/api/transactions/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const tx = await prisma.transaction.findUnique({ where: { id: parseInt(id) } });
        if (!tx) return res.status(404).json({ error: 'Transaction not found' });



        await prisma.transaction.delete({ where: { id: parseInt(id) } });
        res.json({ success: true });
    } catch (error) {
        console.error('Error deleting transaction:', error);
        res.status(500).json({ error: 'Failed to delete transaction: ' + error.message });
    }
});

// --- Reference Data Routes ---

// Auto-seed defaults if empty
async function seedDefaults() {
    try {
        const typeCount = await prisma.txType.count();
        if (typeCount === 0) {
            console.log('Seeding default TxTypes...');
            await prisma.txType.createMany({
                data: [
                    { name: 'Income', direction: 'IN' },
                    { name: 'Expense', direction: 'OUT' },
                    { name: 'Transfer', direction: 'OUT' },
                ]
            });
        }

        const catCount = await prisma.category.count();
        if (catCount === 0) {
            console.log('Seeding default Categories...');
            await prisma.category.createMany({
                data: [
                    { name: 'General' },
                    { name: 'Sales' },
                    { name: 'Purchases' },
                    { name: 'Salary' },
                    { name: 'Rent' },
                    { name: 'Utilities' },
                ]
            });
        }

        // User seeding removed to allow manual First Run Setup
        // const userCount = await prisma.user.count();
        // if (userCount === 0) { ... }
    } catch (e) {
        console.error('Seeding error:', e);
    }
}

// Run seed on startup
seedDefaults();

// Transaction Types
app.get('/api/tx-types', async (req, res) => {
    try {
        const data = await prisma.txType.findMany();
        res.json(data);
    } catch (e) { res.status(500).json({ error: 'Failed to fetch tx types' }); }
});

app.post('/api/tx-types', async (req, res) => {
    try {
        const { name, direction } = req.body;
        const newItem = await prisma.txType.create({ data: { name, direction } });
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: 'Failed to create tx type' }); }
});

app.delete('/api/tx-types/:id', async (req, res) => {
    try {
        await prisma.txType.delete({ where: { id: parseInt(req.params.id) } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Failed to delete tx type' }); }
});

// Categories
app.get('/api/categories', async (req, res) => {
    try {
        const data = await prisma.category.findMany();
        res.json(data);
    } catch (e) { res.status(500).json({ error: 'Failed to fetch categories' }); }
});

app.post('/api/categories', async (req, res) => {
    try {
        const { name } = req.body;
        const newItem = await prisma.category.create({ data: { name } });
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: 'Failed to create category' }); }
});

app.put('/api/categories/:id', async (req, res) => {
    try {
        const { name } = req.body;
        const updated = await prisma.category.update({
            where: { id: parseInt(req.params.id) },
            data: { name }
        });
        res.json(updated);
    } catch (e) { res.status(500).json({ error: 'Failed to update category: ' + e.message }); }
});

app.post('/api/categories/:id/merge', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { targetId } = req.body;

        if (!targetId || id === parseInt(targetId)) {
            return res.status(400).json({ error: 'Invalid target category' });
        }

        const txCount = await prisma.transaction.updateMany({
            where: { categoryId: id },
            data: { categoryId: parseInt(targetId) }
        });

        await prisma.category.delete({ where: { id } });
        res.json({ success: true, moved: txCount.count });
    } catch (e) {
        res.status(500).json({ error: 'Failed to merge category: ' + e.message });
    }
});

app.delete('/api/categories/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const txCount = await prisma.transaction.count({ where: { categoryId: id } });
        if (txCount > 0) {
            return res.status(400).json({ error: `Cannot delete category. It is used in ${txCount} transactions.` });
        }
        await prisma.category.delete({ where: { id } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Failed to delete category' }); }
});

// Persons (Parties)
app.get('/api/persons', async (req, res) => {
    try {
        const persons = await prisma.person.findMany({
            include: {
                transactions: {
                    select: {
                        amount: true,
                        signedAmount: true,
                        txType: { select: { direction: true } }
                    }
                }
            }
        });

        const data = persons.map(p => {
            let totalIn = 0;
            let totalOut = 0;

            p.transactions.forEach(tx => {
                if (tx.txType.direction === 'IN') {
                    totalIn += tx.amount;
                } else {
                    totalOut += tx.amount;
                }
            });

            return {
                ...p,
                totalIn,
                totalOut,
                balance: totalIn - totalOut,
                txCount: p.transactions.length
            };
        });

        res.json(data);
    } catch (e) { res.status(500).json({ error: 'Failed to fetch persons' }); }
});

app.post('/api/persons', async (req, res) => {
    try {
        const { name } = req.body;
        const newItem = await prisma.person.create({ data: { name } });
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: 'Failed to create person' }); }
});

app.put('/api/persons/:id', async (req, res) => {
    try {
        const { name } = req.body;
        const updated = await prisma.person.update({
            where: { id: parseInt(req.params.id) },
            data: { name }
        });
        res.json(updated);
    } catch (e) { res.status(500).json({ error: 'Failed to update person: ' + e.message }); }
});
app.get('/api/persons', async (req, res) => {
    try {
        const data = await prisma.person.findMany();
        res.json(data);
    } catch (e) { res.status(500).json({ error: 'Failed to fetch persons' }); }
});

app.post('/api/persons', async (req, res) => {
    try {
        const { name } = req.body;
        const newItem = await prisma.person.create({ data: { name } });
        res.json(newItem);
    } catch (e) { res.status(500).json({ error: 'Failed to create person' }); }
});

app.delete('/api/persons/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const txCount = await prisma.transaction.count({ where: { personId: id } });
        if (txCount > 0) {
            return res.status(400).json({ error: `Cannot delete party. It is used in ${txCount} transactions.` });
        }
        await prisma.person.delete({ where: { id } });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Failed to delete person' }); }
});



app.post('/api/persons/:id/merge', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { targetId } = req.body;

        if (!targetId || id === parseInt(targetId)) {
            return res.status(400).json({ error: 'Invalid target party' });
        }

        const txCount = await prisma.transaction.updateMany({
            where: { personId: id },
            data: { personId: parseInt(targetId) }
        });

        await prisma.person.delete({ where: { id } });
        res.json({ success: true, moved: txCount.count });
    } catch (e) {
        res.status(500).json({ error: 'Failed to merge party: ' + e.message });
    }
});

// --- Analytics Routes ---
app.get('/api/analytics/trend', async (req, res) => {
    try {
        // Get transactions for last 12 months
        const endDate = new Date();
        const startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 11);
        startDate.setDate(1); // Start of that month

        const txs = await prisma.transaction.findMany({
            where: {
                date: {
                    gte: startDate,
                    lte: endDate
                }
            },
            include: { txType: true }
        });

        // Group by Month (YYYY-MM)
        const monthlyData = {};

        // Initialize last 12 months with 0
        for (let i = 0; i < 12; i++) {
            const d = new Date(startDate);
            d.setMonth(d.getMonth() + i);
            const key = d.toISOString().slice(0, 7); // YYYY-MM
            monthlyData[key] = { name: d.toLocaleString('default', { month: 'short' }), income: 0, expense: 0 };
        }

        txs.forEach(tx => {
            const key = tx.date.toISOString().slice(0, 7);
            if (monthlyData[key]) {
                if (tx.txType.direction === 'IN') {
                    monthlyData[key].income += tx.amount;
                } else {
                    monthlyData[key].expense += tx.amount;
                }
            }
        });

        res.json(Object.values(monthlyData));
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch trend data' });
    }
});

app.get('/api/analytics/spending', async (req, res) => {
    try {
        // Get all expense transactions
        const txs = await prisma.transaction.findMany({
            where: {
                txType: { direction: 'OUT' },
                categoryId: { not: null }
            },
            include: { category: true }
        });

        // Group by Category
        const categoryData = {};
        let totalExpense = 0;

        txs.forEach(tx => {
            const catName = tx.category.name;
            if (!categoryData[catName]) categoryData[catName] = 0;
            categoryData[catName] += tx.amount;
            totalExpense += tx.amount;
        });

        // Format for chart
        let data = Object.entries(categoryData)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        // Top 5 + Others
        if (data.length > 5) {
            const top5 = data.slice(0, 5);
            const othersValue = data.slice(5).reduce((sum, item) => sum + item.value, 0);
            top5.push({ name: 'Others', value: othersValue });
            data = top5;
        }

        res.json(data);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch spending data' });
    }
});

// --- Strategic Insights API ---
app.get('/api/analytics/insights', async (req, res) => {
    try {
        // Fetch all transactions with their types
        const txs = await prisma.transaction.findMany({
            include: { txType: true }
        });

        if (txs.length === 0) {
            return res.json({
                avgMonthlyTurnover: 0,
                avgMonthlyProfit: 0,
                highestMonth: null,
                monthsAnalyzed: 0,
                totalTurnover: 0,
                totalProfit: 0,
            });
        }

        // Group by Month (YYYY-MM)
        const monthlyData = {};

        txs.forEach(tx => {
            const key = tx.date.toISOString().slice(0, 7); // YYYY-MM
            if (!monthlyData[key]) {
                monthlyData[key] = { turnover: 0, expenses: 0, profit: 0 };
            }
            if (tx.txType.direction === 'IN') {
                monthlyData[key].turnover += tx.amount;
            } else {
                monthlyData[key].expenses += tx.amount;
            }
        });

        // Calculate profit for each month
        Object.keys(monthlyData).forEach(key => {
            monthlyData[key].profit = monthlyData[key].turnover - monthlyData[key].expenses;
        });

        const months = Object.keys(monthlyData);
        const monthsCount = months.length;

        // Calculate totals
        let totalTurnover = 0;
        let totalProfit = 0;
        let highestMonthKey = null;
        let highestProfit = -Infinity;

        months.forEach(key => {
            totalTurnover += monthlyData[key].turnover;
            totalProfit += monthlyData[key].profit;
            if (monthlyData[key].profit > highestProfit) {
                highestProfit = monthlyData[key].profit;
                highestMonthKey = key;
            }
        });

        // Calculate averages
        const avgMonthlyTurnover = monthsCount > 0 ? totalTurnover / monthsCount : 0;
        const avgMonthlyProfit = monthsCount > 0 ? totalProfit / monthsCount : 0;

        // Format highest month for display
        let highestMonth = null;
        if (highestMonthKey) {
            const [year, month] = highestMonthKey.split('-');
            const date = new Date(parseInt(year), parseInt(month) - 1, 1);
            highestMonth = {
                label: date.toLocaleString('default', { month: 'long', year: 'numeric' }),
                profit: highestProfit,
                turnover: monthlyData[highestMonthKey].turnover,
            };
        }

        res.json({
            avgMonthlyTurnover: Math.round(avgMonthlyTurnover),
            avgMonthlyProfit: Math.round(avgMonthlyProfit),
            highestMonth,
            monthsAnalyzed: monthsCount,
            totalTurnover: Math.round(totalTurnover),
            totalProfit: Math.round(totalProfit),
        });
    } catch (e) {
        console.error('Insights error:', e);
        res.status(500).json({ error: 'Failed to fetch insights' });
    }
});

// --- Predictive Flux (30-Day Forecast) ---
app.get('/api/analytics/forecast', async (req, res) => {
    try {
        // 1. Get current balance
        const balanceAgg = await prisma.transaction.aggregate({
            _sum: { signedAmount: true }
        });
        let currentBalance = balanceAgg._sum.signedAmount || 0;

        // 2. Get recurring transactions
        const recurring = await prisma.recurringTransaction.findMany({
            where: { isActive: true },
            include: { txType: true }
        });

        // 3. Calculate average daily burn rate (non-recurring expenses over last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const recentExpenses = await prisma.transaction.aggregate({
            _sum: { amount: true },
            where: {
                date: { gte: thirtyDaysAgo },
                txType: { direction: 'OUT' }
            }
        });
        const totalRecentExpense = recentExpenses._sum.amount || 0;
        const dailyBurnRate = totalRecentExpense / 30;

        // 4. Generate 30-day forecast
        const forecast = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let i = 0; i <= 30; i++) {
            const forecastDate = new Date(today);
            forecastDate.setDate(today.getDate() + i);

            let dayChange = 0;
            const events = [];

            // Check for recurring transactions hitting this day
            for (const rec of recurring) {
                const nextRun = new Date(rec.nextRun);
                nextRun.setHours(0, 0, 0, 0);

                let hits = false;
                if (rec.frequency === 'DAILY') {
                    hits = true;
                } else if (rec.frequency === 'WEEKLY') {
                    const diffDays = Math.floor((forecastDate - nextRun) / (1000 * 60 * 60 * 24));
                    hits = diffDays >= 0 && diffDays % 7 === 0;
                } else if (rec.frequency === 'MONTHLY') {
                    hits = forecastDate.getDate() === nextRun.getDate();
                }

                if (hits) {
                    const amount = rec.txType.direction === 'IN' ? rec.amount : -rec.amount;
                    dayChange += amount;
                    events.push({
                        name: rec.note || (rec.txType.direction === 'IN' ? 'Recurring Income' : 'Recurring Expense'),
                        amount: amount
                    });
                }
            }

            // Apply daily burn rate (only for future days, excluding today)
            if (i > 0) {
                dayChange -= dailyBurnRate * 0.3; // Apply 30% of burn rate as baseline (rest is covered by recurring)
            }

            currentBalance += dayChange;

            forecast.push({
                date: forecastDate.toISOString().split('T')[0],
                day: forecastDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
                balance: Math.round(currentBalance),
                events: events.length > 0 ? events : undefined
            });
        }

        // Find danger zones (balance < 0)
        const dangerDays = forecast.filter(f => f.balance < 0).map(f => f.day);

        res.json({
            forecast,
            projectedClose: forecast[forecast.length - 1]?.balance || 0,
            dailyBurnRate: Math.round(dailyBurnRate),
            dangerDays,
            hasDanger: dangerDays.length > 0
        });
    } catch (e) {
        console.error('Forecast error:', e);
        res.status(500).json({ error: 'Failed to generate forecast' });
    }
});

// --- The Architect (CFO Advice Engine) ---
app.get('/api/analytics/cfo', async (req, res) => {
    try {
        const advice = [];

        // 1. Fetch key metrics
        const allTx = await prisma.transaction.findMany({
            include: { txType: true, category: true }
        });

        let totalIncome = 0;
        let totalExpense = 0;
        const categoryExpenses = {};

        allTx.forEach(tx => {
            if (tx.txType.direction === 'IN') {
                totalIncome += tx.amount;
            } else {
                totalExpense += tx.amount;
                const catName = tx.category?.name || 'Uncategorized';
                categoryExpenses[catName] = (categoryExpenses[catName] || 0) + tx.amount;
            }
        });

        const netProfit = totalIncome - totalExpense;
        const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

        // 2. Profit Margin Analysis
        if (profitMargin >= 30) {
            advice.push({
                id: 'margin-excellent',
                title: 'Excellent Profit Margin',
                message: `Your profit margin is ${profitMargin.toFixed(1)}%. This is above the 30% target. Consider reinvesting surplus into growth or emergency reserves.`,
                severity: 'success',
                icon: 'trophy'
            });
        } else if (profitMargin >= 15) {
            advice.push({
                id: 'margin-healthy',
                title: 'Healthy Profit Margin',
                message: `Your profit margin is ${profitMargin.toFixed(1)}%. Aim to push it above 30% by optimizing your top expense categories.`,
                severity: 'info',
                icon: 'trending-up'
            });
        } else if (profitMargin >= 0) {
            advice.push({
                id: 'margin-warning',
                title: 'Low Profit Margin Warning',
                message: `Your profit margin is only ${profitMargin.toFixed(1)}%. This leaves little room for unexpected expenses. Immediate cost review recommended.`,
                severity: 'warning',
                icon: 'alert-triangle'
            });
        } else {
            advice.push({
                id: 'margin-critical',
                title: 'CRITICAL: Operating at a Loss',
                message: `You are currently losing ₹${Math.abs(netProfit).toLocaleString()}. Immediate action required: cut expenses or increase revenue streams.`,
                severity: 'critical',
                icon: 'alert-octagon'
            });
        }

        // 3. Expense Category Analysis
        const sortedCategories = Object.entries(categoryExpenses)
            .sort((a, b) => b[1] - a[1]);

        if (sortedCategories.length > 0) {
            const [topCategory, topAmount] = sortedCategories[0];
            const topPercent = totalExpense > 0 ? (topAmount / totalExpense) * 100 : 0;

            if (topPercent > 40) {
                advice.push({
                    id: 'category-concentration',
                    title: `High Concentration: ${topCategory}`,
                    message: `${topCategory} accounts for ${topPercent.toFixed(1)}% of all expenses. High dependency on one category creates risk. Diversify or negotiate better rates.`,
                    severity: 'warning',
                    icon: 'pie-chart'
                });
            }
        }

        // 4. Savings Rate
        const savingsRate = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;
        if (savingsRate < 10 && savingsRate >= 0) {
            advice.push({
                id: 'savings-low',
                title: 'Savings Rate Below Target',
                message: `You're saving only ${savingsRate.toFixed(1)}% of income. Financial experts recommend at least 20%. Identify non-essential expenses to cut.`,
                severity: 'info',
                icon: 'piggy-bank'
            });
        } else if (savingsRate >= 20) {
            advice.push({
                id: 'savings-good',
                title: 'Strong Savings Discipline',
                message: `You're saving ${savingsRate.toFixed(1)}% of income. Excellent financial discipline! Consider directing surplus to investments.`,
                severity: 'success',
                icon: 'shield-check'
            });
        }

        // 5. Transaction Volume Insight
        if (allTx.length > 500) {
            advice.push({
                id: 'volume-high',
                title: 'High Transaction Volume',
                message: `You have processed ${allTx.length} transactions. Consider using batch categorization tools or setting up more recurring transactions to save time.`,
                severity: 'info',
                icon: 'activity'
            });
        }

        res.json({
            advice,
            metrics: {
                totalIncome: Math.round(totalIncome),
                totalExpense: Math.round(totalExpense),
                netProfit: Math.round(netProfit),
                profitMargin: parseFloat(profitMargin.toFixed(1)),
                savingsRate: parseFloat(savingsRate.toFixed(1)),
                topCategories: sortedCategories.slice(0, 5).map(([name, value]) => ({ name, value: Math.round(value) }))
            }
        });
    } catch (e) {
        console.error('CFO advice error:', e);
        res.status(500).json({ error: 'Failed to generate advice' });
    }
});

// --- Backup & Restore ---
const multer = require('multer');
const os = require('os');
const upload = multer({ dest: os.tmpdir() });

app.get('/api/backup', async (req, res) => {
    try {
        let dbPath = process.env.DATABASE_URL.replace('file:', '');
        // Fix potential path issues on Windows
        if (process.platform === 'win32' && dbPath.startsWith('///')) {
            dbPath = dbPath.substring(3); // file:///C:/... -> C:/...
        } else if (process.platform === 'win32' && dbPath.startsWith('/')) {
            dbPath = dbPath.substring(1); // file:/C:/... -> C:/...
        }

        if (!fs.existsSync(dbPath)) {
            // Fallback for dev/local
            dbPath = path.join(__dirname, '../prisma/cashflow.db');
        }

        if (!fs.existsSync(dbPath)) {
            return res.status(500).json({ error: 'Database file not found at: ' + dbPath });
        }

        // Force SQLite to flush WAL into main DB file before sending it to the user.
        // Otherwise, the downloaded backup file will be missing recent transactions.
        try {
            await prisma.$queryRawUnsafe('PRAGMA wal_checkpoint(TRUNCATE);');
        } catch (e) {
            console.error('WAL flush failed, backup might be slightly out of date', e);
        }

        const date = new Date().toISOString().split('T')[0];
        res.download(dbPath, `cashflow_backup_${date}.sqlite`);
    } catch (e) {
        console.error('Backup error:', e);
        res.status(500).json({ error: 'Backup failed: ' + e.message });
    }
});

app.post('/api/restore', upload.single('backup'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        let dbPath = process.env.DATABASE_URL.replace('file:', '');
        if (process.platform === 'win32' && dbPath.startsWith('///')) {
            dbPath = dbPath.substring(3);
        } else if (process.platform === 'win32' && dbPath.startsWith('/')) {
            dbPath = dbPath.substring(1);
        }

        // Safety: Disconnect
        await prisma.$disconnect();

        // Create an automatic safety backup of current DB before overwriting
        if (fs.existsSync(dbPath)) {
            fs.copyFileSync(dbPath, dbPath + '.bak');
        }

        // Copy (overwrite)
        fs.copyFileSync(req.file.path, dbPath);

        // SQLite WAL Mode Safety: Delete orphaned journal files to prevent instant corruption
        if (fs.existsSync(dbPath + '-wal')) {
            fs.unlinkSync(dbPath + '-wal');
        }
        if (fs.existsSync(dbPath + '-shm')) {
            fs.unlinkSync(dbPath + '-shm');
        }

        // Cleanup temp
        fs.unlinkSync(req.file.path);

        try {
            // Reconnect and validate SQLite integrity
            await prisma.$connect();
            await prisma.$queryRawUnsafe('SELECT name FROM sqlite_master LIMIT 1;');
            res.json({ success: true });
        } catch (dbError) {
            console.error("Restore corrupted, rolling back to safety backup...", dbError);
            if (fs.existsSync(dbPath + '.bak')) {
                fs.copyFileSync(dbPath + '.bak', dbPath);

                // Also clean up any new invalid WAL files generated by the bad DB
                if (fs.existsSync(dbPath + '-wal')) fs.unlinkSync(dbPath + '-wal');
                if (fs.existsSync(dbPath + '-shm')) fs.unlinkSync(dbPath + '-shm');
            }
            // Need to disconnect the bad connection attempt before reconnecting
            await prisma.$disconnect();
            await prisma.$connect(); // Restore old connection
            return res.status(500).json({ error: 'Uploaded file is invalid or corrupt. Rolled back your original data securely.' });
        }
    } catch (e) {
        console.error('Restore error:', e);
        res.status(500).json({ error: 'Restore failed: ' + e.message });
    }
});

// --- Recurring Transactions ---
const cron = require('node-cron');

// Scheduler: Runs every hour (at minute 0)
cron.schedule('0 * * * *', async () => {
    console.log('Running Recurring Transaction Scheduler...');
    try {
        const now = new Date();
        const dueItems = await prisma.recurringTransaction.findMany({
            where: {
                isActive: true,
                nextRun: { lte: now }
            },
            include: { txType: true }
        });

        for (const item of dueItems) {
            console.log(`Processing Recurring Tx ID: ${item.id}`);

            // 1. Create Transaction
            let signedAmount = item.amount;
            if (item.txType.direction === 'OUT') signedAmount = -item.amount;

            // Get default user
            const owner = await prisma.user.findFirst();
            const userId = owner ? owner.id : 1;

            await prisma.transaction.create({
                data: {
                    date: new Date(), // Execute TODAY
                    amount: item.amount,
                    signedAmount,
                    txTypeId: item.txTypeId,
                    categoryId: item.categoryId,
                    personId: item.personId,
                    note: (item.note || '') + ' (Recurring)',
                    userId
                }
            });

            // 2. Update Next Run
            const nextDate = new Date(item.nextRun); // Start from previous scheduled run to keep cadence
            // But if it missed many, we might want to jump to now? 
            // For now, let's just increment from 'nextRun' to catch up one by one or keep schedule clean.
            // If nextRun was yesterday, +1 day = today. 
            // Ideally we set it to future. 
            // Simple logic: increment once. If still in past, next hour will catch it again (if logic allows).
            // But we update the DB immediately.

            if (item.frequency === 'DAILY') nextDate.setDate(nextDate.getDate() + 1);
            if (item.frequency === 'WEEKLY') nextDate.setDate(nextDate.getDate() + 7);
            if (item.frequency === 'MONTHLY') nextDate.setMonth(nextDate.getMonth() + 1);

            await prisma.recurringTransaction.update({
                where: { id: item.id },
                data: { nextRun: nextDate }
            });
        }
    } catch (e) {
        console.error('Scheduler Error:', e);
    }
});

app.post('/api/recurring', async (req, res) => {
    try {
        const { amount, txTypeId, categoryId, personId, note, frequency, nextRun } = req.body;

        const newItem = await prisma.recurringTransaction.create({
            data: {
                amount: parseFloat(amount),
                txTypeId: parseInt(txTypeId),
                categoryId: categoryId ? parseInt(categoryId) : null,
                personId: personId ? parseInt(personId) : null,
                note,
                frequency,
                nextRun: new Date(nextRun)
            }
        });
        res.json(newItem);
    } catch (e) {
        console.error('Failed to create recurring:', e);
        res.status(500).json({ error: 'Failed to create schedule' });
    }
});

app.post('/api/transactions/bulk', async (req, res) => {
    try {
        const { transactions } = req.body;
        if (!transactions || !Array.isArray(transactions)) {
            return res.status(400).json({ error: 'Invalid transactions array' });
        }

        console.log(`Processing bulk import of ${transactions.length} items...`);

        const owner = await prisma.user.findFirst();
        const userId = owner ? owner.id : 1;

        // Cache types
        const inType = await prisma.txType.findFirst({ where: { direction: 'IN' } });
        const outType = await prisma.txType.findFirst({ where: { direction: 'OUT' } });

        let count = 0;
        let skipped = 0;

        // Process sequentially
        for (const t of transactions) {
            let catId = null;
            if (t.categoryName && t.categoryName.trim() !== '') {
                const cName = t.categoryName.trim();
                let cat = await prisma.category.findFirst({ where: { name: cName } });
                if (!cat) {
                    cat = await prisma.category.create({ data: { name: cName } });
                }
                catId = cat.id;
            }

            let personId = null;
            if (t.partyName && t.partyName.trim() !== '') {
                const pName = t.partyName.trim();
                let p = await prisma.person.findFirst({ where: { name: pName } });
                if (!p) {
                    p = await prisma.person.create({ data: { name: pName } });
                }
                personId = p.id;
            }

            const amountVal = parseFloat(t.amount);
            if (isNaN(amountVal)) continue;

            const isExpense = amountVal < 0;
            const typeId = isExpense ? (outType ? outType.id : 2) : (inType ? inType.id : 1);

            // --- Duplicate Detection: skip if identical transaction exists ---
            const existingDuplicate = await prisma.transaction.findFirst({
                where: {
                    date: new Date(t.date),
                    amount: Math.abs(amountVal),
                    signedAmount: amountVal,
                    categoryId: catId,
                    personId: personId
                }
            });

            if (existingDuplicate) {
                skipped++;
                continue; // Skip duplicate
            }

            await prisma.transaction.create({
                data: {
                    date: new Date(t.date),
                    amount: Math.abs(amountVal),
                    signedAmount: amountVal,
                    note: t.note || '',
                    categoryId: catId,
                    personId: personId,
                    txTypeId: typeId,
                    userId
                }
            });
            count++;
        }

        res.json({ success: true, count, skipped });
    } catch (e) {
        console.error('Bulk import error:', e);
        res.status(500).json({ error: 'Bulk import failed: ' + e.message });
    }
});

// --- Health Check ---
app.get('/api/health-check', (req, res) => {
    res.json({ version: "0.1.72", status: "active" });
});

// --- Quotation Routes ---

// List Quotations
app.get('/api/quotations', async (req, res) => {
    try {
        const quotes = await prisma.quotation.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                items: { include: { sourcingOptions: true } },
                createdBy: { select: { username: true } }
            }
        });
        res.json(quotes);
    } catch (e) {
        console.error('Fetch quotes error:', e);
        res.status(500).json({ error: 'Failed to fetch quotations' });
    }
});

// Get Single Quotation
app.get('/api/quotations/:id', async (req, res) => {
    try {
        const quote = await prisma.quotation.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                items: { include: { sourcingOptions: true } },
                createdBy: { select: { username: true } },
                updatedBy: { select: { username: true } }
            }
        });
        if (!quote) return res.status(404).json({ error: 'Quotation not found' });
        res.json(quote);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch quotation' });
    }
});

// Create Quotation
app.post('/api/quotations', async (req, res) => {
    try {
        const { customerName, note, gstRate, marginRate, subTotal, gstAmount, marginAmount, grandTotal, userId, items } = req.body;

        // Smart User ID Resolution (Fix for stale localStorage)
        let ownerId = userId ? parseInt(userId) : null;
        if (ownerId) {
            const userExists = await prisma.user.findUnique({ where: { id: ownerId } });
            if (!userExists) ownerId = null;
        }

        if (!ownerId) {
            console.log('Provided User ID invalid or missing, falling back to default admin...');
            const anyUser = await prisma.user.findFirst();
            if (anyUser) {
                ownerId = anyUser.id;
            } else {
                // Create default user if missing
                const hashedPassword = await bcrypt.hash('admin123', 10);
                const newUser = await prisma.user.create({
                    data: { username: 'admin', password: hashedPassword, role: 'ADMIN' }
                });
                ownerId = newUser.id;
            }
        }

        const newQuote = await prisma.quotation.create({
            data: {
                customerName,
                note,
                gstRate: parseFloat(gstRate),
                marginRate: parseFloat(marginRate),
                subTotal: parseFloat(subTotal),
                gstAmount: parseFloat(gstAmount),
                marginAmount: parseFloat(marginAmount),
                grandTotal: parseFloat(grandTotal),
                grandTotal: parseFloat(grandTotal),
                createdBy: {
                    connect: { id: ownerId }
                },
                // createdById: parseInt(userId),
                items: {
                    create: items.map(item => ({
                        componentName: item.componentName,
                        dealerName: item.dealerName,
                        quantity: parseInt(item.quantity),
                        dealerPrice: parseFloat(item.dealerPrice),
                        priceType: item.priceType,
                        basePrice: parseFloat(item.basePrice),
                        gstAmount: parseFloat(item.gstAmount),
                        marginAmount: parseFloat(item.marginAmount),
                        sellingPrice: parseFloat(item.sellingPrice),
                        lineTotal: parseFloat(item.lineTotal),
                        sourcingOptions: {
                            create: (item.sourcingOptions || []).map(opt => ({
                                dealerName: opt.dealerName,
                                dealerPrice: parseFloat(opt.dealerPrice),
                                priceType: opt.priceType
                            }))
                        }
                    }))
                }
            },
            include: { items: { include: { sourcingOptions: true } } }
        });
        res.json(newQuote);
    } catch (e) {
        console.error('Create quote error:', e);
        res.status(500).json({ error: 'Failed to create quotation: ' + e.message });
    }
});

// Update Quotation
app.put('/api/quotations/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { customerName, note, gstRate, marginRate, subTotal, gstAmount, marginAmount, grandTotal, userId, items } = req.body;

        // Smart User ID Resolution
        let ownerId = userId ? parseInt(userId) : null;
        if (ownerId) {
            const userExists = await prisma.user.findUnique({ where: { id: ownerId } });
            if (!userExists) ownerId = null;
        }
        if (!ownerId) ownerId = 1; // Fallback to 1 for update if checks fail, though risky. Better to leave unchanged? 
        // For update, we update 'updatedById'.

        if (!ownerId) {
            const anyUser = await prisma.user.findFirst();
            ownerId = anyUser ? anyUser.id : 1;
        }

        const updatedQuote = await prisma.quotation.update({
            where: { id: parseInt(id) },
            data: {
                customerName,
                note,
                gstRate: parseFloat(gstRate),
                marginRate: parseFloat(marginRate),
                subTotal: parseFloat(subTotal),
                gstAmount: parseFloat(gstAmount),
                marginAmount: parseFloat(marginAmount),
                grandTotal: parseFloat(grandTotal),
                grandTotal: parseFloat(grandTotal),
                updatedBy: {
                    connect: { id: ownerId }
                },
                // updatedById: parseInt(userId),
                items: {
                    deleteMany: {}, // Wipe existing items
                    create: items.map(item => ({
                        componentName: item.componentName,
                        dealerName: item.dealerName,
                        quantity: parseInt(item.quantity),
                        dealerPrice: parseFloat(item.dealerPrice),
                        priceType: item.priceType,
                        basePrice: parseFloat(item.basePrice),
                        gstAmount: parseFloat(item.gstAmount),
                        marginAmount: parseFloat(item.marginAmount),
                        sellingPrice: parseFloat(item.sellingPrice),
                        lineTotal: parseFloat(item.lineTotal),
                        sourcingOptions: {
                            create: (item.sourcingOptions || []).map(opt => ({
                                dealerName: opt.dealerName,
                                dealerPrice: parseFloat(opt.dealerPrice),
                                priceType: opt.priceType
                            }))
                        }
                    }))
                }
            },
            include: { items: { include: { sourcingOptions: true } } }
        });
        res.json(updatedQuote);
    } catch (e) {
        console.error('Update quote error:', e);
        res.status(500).json({ error: 'Failed to update quotation' });
    }
});

// Delete Quotation
app.delete('/api/quotations/:id', async (req, res) => {
    try {
        await prisma.quotation.delete({ where: { id: parseInt(req.params.id) } });
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Failed to delete quotation' });
    }
});

// Clone Quotation
app.post('/api/quotations/:id/clone', async (req, res) => {
    try {
        const { userId } = req.body; // Who is cloning it?
        const originalId = parseInt(req.params.id);

        const original = await prisma.quotation.findUnique({
            where: { id: originalId },
            include: { items: true }
        });

        if (!original) return res.status(404).json({ error: 'Original not found' });

        const cloned = await prisma.quotation.create({
            data: {
                customerName: original.customerName + ' (Copy)',
                note: original.note,
                gstRate: original.gstRate,
                marginRate: original.marginRate,
                subTotal: original.subTotal,
                gstAmount: original.gstAmount,
                marginAmount: original.marginAmount,
                grandTotal: original.grandTotal,
                createdById: parseInt(userId),
                items: {
                    create: original.items.map(item => ({
                        componentName: item.componentName,
                        dealerName: item.dealerName,
                        quantity: item.quantity,
                        dealerPrice: item.dealerPrice,
                        priceType: item.priceType,
                        basePrice: item.basePrice,
                        gstAmount: item.gstAmount,
                        marginAmount: item.marginAmount,
                        sellingPrice: item.sellingPrice,
                        lineTotal: item.lineTotal
                    }))
                }
            }
        });

        res.json(cloned);
    } catch (e) {
        console.error('Clone quote error:', e);
        res.status(500).json({ error: 'Failed to clone quotation' });
    }
});


// ============================================
// EXTERNAL ROUTE MODULES
// These routers live in routes/*.js and must be explicitly registered
// so that PKG bundles them into the sidecar executable.
// ============================================
app.use('/api/insights', require('./routes/insights'));
app.use('/api/flow', require('./routes/flow'));
app.use('/api/quotes', require('./routes/quotations-new'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/import', require('./routes/import'));
app.use('/api/business-profile', require('./routes/business-profile'));
app.use('/api/firms', require('./routes/firms'));
// Routes below may overlap with inline routes in server.js.
// They are registered for completeness; Express uses first-match.
// app.use('/api/invoices',     require('./routes/invoices'));
// app.use('/api/products',     require('./routes/products'));
// app.use('/api/clients',      require('./routes/clients'));
// app.use('/api/purchase-bills',require('./routes/purchase-bills'));
// app.use('/api/delivery-challans', require('./routes/delivery-challans'));
// app.use('/api/credit-notes', require('./routes/credit-notes'));
// app.use('/api/debit-notes',  require('./routes/debit-notes'));

console.log('✅ External route modules registered');

// ============================================
// STATIC FRONTEND SERVING (for mobile access)
// Must be AFTER all API routes so they take priority
// ============================================
const frontendPath = path.join(__dirname, '..', 'out');
if (fs.existsSync(frontendPath)) {
    console.log('📱 Serving frontend from:', frontendPath);
    app.use(express.static(frontendPath));
    // Catch-all for client-side routing (must be last)
    app.get('*', (req, res) => {
        if (req.path.startsWith('/api')) {
            return res.status(404).json({ error: 'Not found' });
        }
        // Try route-specific HTML file first (e.g., /transactions → out/transactions.html)
        const cleanPath = req.path.replace(/\/$/, '') || '/index';
        const routeHtml = path.join(frontendPath, cleanPath + '.html');
        if (fs.existsSync(routeHtml)) {
            return res.sendFile(routeHtml);
        }
        // Try directory index (e.g., /transactions → out/transactions/index.html)
        const dirIndex = path.join(frontendPath, cleanPath, 'index.html');
        if (fs.existsSync(dirIndex)) {
            return res.sendFile(dirIndex);
        }
        // Fallback to root index.html
        res.sendFile(path.join(frontendPath, 'index.html'));
    });
} else {
    console.log('ℹ️  No frontend build found at', frontendPath, '(run "npm run build" for mobile access)');
}

// Ensure schema migrations complete before accepting incoming connections
// This prevents SQLite deadlocks from concurrent DML reads and DDL writes on app launch.
ensureSchema()
    .then(() => {
        app.listen(3456, '127.0.0.1', () => {
            console.log(`✅ Server is running on http://127.0.0.1:3456`);
        });
    })
    .catch(err => {
        console.error('❌ FATAL ERROR: Database schema migration failed.', err);
        // We still start the server, but log heavily, to allow fallback modes if possible
        app.listen(3456, '127.0.0.1', () => {
            console.log(`⚠️ Server running with potential DB state issues on http://127.0.0.1:3456`);
        });
    });
