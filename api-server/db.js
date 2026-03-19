/**
 * Shared PrismaClient singleton for the entire API server.
 * 
 * This module MUST be required AFTER process.env.DATABASE_URL
 * has been set to the correct writable path by server.js.
 * 
 * All route modules should use:
 *   const prisma = require('../db');
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: process.env.DATABASE_URL || 'file:./prisma/cashflow_new.db'
        }
    }
});

console.log('[db] Shared PrismaClient initialized with:', process.env.DATABASE_URL);

module.exports = prisma;
