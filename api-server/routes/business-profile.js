/**
 * Business Profile API
 * Registered as: /api/business-profile
 * Auto-migrates BusinessProfile table.
 */

const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

let tablesReady = false;
async function ensureTables() {
    if (tablesReady) return;
    try {
        const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table';`;
        const names = tables.map(t => t.name);

        if (!names.includes('BusinessProfile')) {
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "BusinessProfile" (
                    "id"               INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "businessName"     TEXT,
                    "gstin"            TEXT,
                    "pan"              TEXT,
                    
                    "phone"            TEXT,
                    "email"            TEXT,
                    "website"          TEXT,
                    
                    "address"          TEXT,
                    "city"             TEXT,
                    "state"            TEXT,
                    "pincode"          TEXT,
                    
                    "bankName"         TEXT,
                    "accountNumber"    TEXT,
                    "ifscCode"         TEXT,
                    "upiId"            TEXT,
                    
                    "invoicePrefix"    TEXT DEFAULT 'INV-',
                    "purchasePrefix"   TEXT DEFAULT 'PB-',
                    "quotationPrefix"  TEXT DEFAULT 'QT-',
                    "challanPrefix"    TEXT DEFAULT 'DC-',
                    "creditNotePrefix" TEXT DEFAULT 'CN-',
                    "debitNotePrefix"  TEXT DEFAULT 'DN-',
                    
                    "defaultTerms"     TEXT,
                    
                    "updatedAt"        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
            `);
            // Insert single default row
            await prisma.$executeRawUnsafe(`
                INSERT INTO "BusinessProfile" (id, businessName, updatedAt) 
                VALUES (1, 'My Business', CURRENT_TIMESTAMP)
            `);
            console.log('✅ BusinessProfile table created');
        }
        tablesReady = true;
    } catch (e) {
        console.error('BusinessProfile migration error:', e);
    }
}

// ── GET / ─────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        await ensureTables();
        const rows = await prisma.$queryRaw`SELECT * FROM "BusinessProfile" WHERE id = 1`;
        if (!rows.length) {
            // Should not happen, but just in case
            await prisma.$executeRawUnsafe(`INSERT INTO "BusinessProfile" (id, updatedAt) VALUES (1, CURRENT_TIMESTAMP)`);
            const newRows = await prisma.$queryRaw`SELECT * FROM "BusinessProfile" WHERE id = 1`;
            return res.json(newRows[0]);
        }
        res.json(rows[0]);
    } catch (e) {
        console.error('GET /api/business-profile error:', e);
        res.status(500).json({ error: 'Failed to fetch business profile' });
    }
});

// ── PUT / ─────────────────────────────────────────────────────────────────────
router.put('/', async (req, res) => {
    try {
        await ensureTables();
        const data = req.body;

        await prisma.$executeRawUnsafe(`
            UPDATE "BusinessProfile" SET
                businessName = ?, gstin = ?, pan = ?,
                phone = ?, email = ?, website = ?,
                address = ?, city = ?, state = ?, pincode = ?,
                bankName = ?, accountNumber = ?, ifscCode = ?, upiId = ?,
                invoicePrefix = ?, purchasePrefix = ?, quotationPrefix = ?, 
                challanPrefix = ?, creditNotePrefix = ?, debitNotePrefix = ?,
                defaultTerms = ?, updatedAt = CURRENT_TIMESTAMP
            WHERE id = 1
        `,
            data.businessName || null, data.gstin || null, data.pan || null,
            data.phone || null, data.email || null, data.website || null,
            data.address || null, data.city || null, data.state || null, data.pincode || null,
            data.bankName || null, data.accountNumber || null, data.ifscCode || null, data.upiId || null,
            data.invoicePrefix || 'INV-', data.purchasePrefix || 'PB-', data.quotationPrefix || 'QT-',
            data.challanPrefix || 'DC-', data.creditNotePrefix || 'CN-', data.debitNotePrefix || 'DN-',
            data.defaultTerms || null
        );

        const rows = await prisma.$queryRaw`SELECT * FROM "BusinessProfile" WHERE id = 1`;
        res.json(rows[0]);
    } catch (e) {
        console.error('PUT /api/business-profile error:', e);
        res.status(500).json({ error: 'Failed to update business profile' });
    }
});

module.exports = router;
