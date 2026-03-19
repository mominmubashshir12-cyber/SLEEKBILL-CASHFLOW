"use client";

import Tesseract from 'tesseract.js';

export interface ScanResult {
    rawText: string;
    amount: number | null;
    date: string | null;
    description: string | null;
    confidence: number;
}

/**
 * Scan a receipt/invoice image and extract financial data
 */
/**
 * Scan a receipt/invoice image and extract financial data
 */
export async function scanReceipt(
    imageFile: File,
    onProgress?: (progress: number) => void
): Promise<ScanResult> {

    // 1. Preprocess image for better OCR accuracy (contrast/binarization)
    const processedImage = await preprocessImage(imageFile);

    // 2. Run Tesseract
    const result = await Tesseract.recognize(processedImage, 'eng', {
        logger: (m) => {
            if (m.status === 'recognizing text' && onProgress) {
                onProgress(Math.round(m.progress * 100));
            }
        }
    });

    const rawText = result.data.text;
    const confidence = result.data.confidence;

    return {
        rawText,
        amount: extractAmount(rawText),
        date: extractDate(rawText),
        description: extractDescription(rawText),
        confidence
    };
}

/**
 * Preprocess image: Grayscale + Thresholding (Binarization)
 * This helps Tesseract distinguish symbols like Rs.  from numbers like 2
 */
function preprocessImage(file: File): Promise<Blob | File> {
    return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);

        img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            if (!ctx) {
                resolve(file);
                return;
            }

            // Draw original
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);

            // Get pixel data
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;

            // Binarization algorithm
            for (let i = 0; i < data.length; i += 4) {
                // Luminosity (perceived brightness)
                const brightness = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

                // Simple thresholding - increase contrast
                // 180 is a good threshold for black text on white receipt paper
                const val = brightness > 160 ? 255 : 0;

                data[i] = val;     // R
                data[i + 1] = val; // G
                data[i + 2] = val; // B
                // Alpha (data[i+3]) remains unchanged
            }

            ctx.putImageData(imageData, 0, 0);

            canvas.toBlob((blob) => {
                if (blob) resolve(blob);
                else resolve(file);
            }, 'image/png');
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(file);
        };

        img.src = url;
    });
}

/**
 * Extract monetary amount from text
 * Supports: Rs. 500, Rs.500, Rs 500, 500.00, INR 500
 */
function extractAmount(text: string): number | null {
    const patterns = [
        // 0. Total keywords (Highest priority)
        /(?:total|grand\s*total|net\s*amount|payable|paid)[:\s]*[Rs. Rs\.INR]*\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
        // 1. Rs.  symbol with number
        /Rs. \s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
        // 2. Rs. or Rs with number
        /Rs\.?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
        // 3. INR with number
        /INR\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/gi,
        // 4. Just numbers with decimal (Lowest priority fallback)
        /(\d{1,3}(?:,\d{3})*\.\d{2})/g
    ];

    const cleanNum = (str: string) => parseFloat(str.replace(/,/g, ''));

    // Try patterns in order of priority
    // If we find matches in higher priority patterns, return the best one immediately
    // rather than polluting the pool with raw number matches which might be phone numbers or dates

    // Group 1: Explicit Totals
    const totalMatches = [...text.matchAll(patterns[0])];
    if (totalMatches.length > 0) {
        const amounts = totalMatches.map(m => cleanNum(m[1])).filter(a => !isNaN(a) && a > 0);
        if (amounts.length > 0) return Math.max(...amounts);
    }

    // Group 2: Currency Symbols
    let currencyAmounts: number[] = [];
    for (let i = 1; i <= 3; i++) {
        const matches = [...text.matchAll(patterns[i])];
        if (matches.length > 0) {
            currencyAmounts.push(...matches.map(m => cleanNum(m[1])).filter(a => !isNaN(a) && a > 0));
        }
    }
    if (currencyAmounts.length > 0) return Math.max(...currencyAmounts);

    // Group 3: Raw Numbers (Fallback)
    // Only use if we found nothing else, as this is prone to errors (dates, noise)
    const rawMatches = [...text.matchAll(patterns[4])];
    const rawAmounts = rawMatches.map(m => cleanNum(m[1])).filter(a => {
        if (isNaN(a) || a <= 0) return false;
        // Filter out years like 2024, 2025
        if (a >= 2020 && a <= 2030 && a % 1 === 0) return false;
        return true;
    });

    if (rawAmounts.length > 0) {
        // Filter out suspiciously large numbers (likely phone numbers or account numbers)
        // Receipts usually aren't > 1 crore (10,000,000)
        const validRaw = rawAmounts.filter(a => a < 10000000);
        if (validRaw.length > 0) return Math.max(...validRaw);
    }

    return null;
}

/**
 * Extract date from text
 * ... (existing implementation) ...
 */
function extractDate(text: string): string | null {
    const patterns = [
        // DD/MM/YYYY or DD-MM-YYYY
        /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/,
        // DD MMM YYYY (e.g., 15 Jan 2024)
        /(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{2,4})/i,
        // Month name DD, YYYY
        /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})[,.]?\s+(\d{2,4})/i,
        // YYYY-MM-DD (ISO format)
        /(\d{4})-(\d{2})-(\d{2})/
    ];

    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match) {
            try {
                // If regex starts with Month name (3rd pattern)
                if (match[1].match(/^[a-zA-Z]+$/)) {
                    const months: Record<string, string> = {
                        jan: '01', feb: '02', mar: '03', apr: '04',
                        may: '05', jun: '06', jul: '07', aug: '08',
                        sep: '09', oct: '10', nov: '11', dec: '12'
                    };
                    const month = months[match[1].toLowerCase().substring(0, 3)];
                    const day = match[2].padStart(2, '0');
                    let year = match[3];
                    if (year.length === 2) year = '20' + year;
                    return `${year}-${month}-${day}`;
                }

                // ... other formats handled below
                // Try to parse and return as YYYY-MM-DD
                const dateStr = match[0];
                const parsed = new Date(dateStr);
                if (!isNaN(parsed.getTime())) {
                    return parsed.toISOString().split('T')[0];
                }

                // Manual fallback for DD MMM YYYY
                if (pattern.source.includes('Jan|Feb') && !match[1].match(/^[a-zA-Z]+$/)) {
                    const months: Record<string, string> = {
                        jan: '01', feb: '02', mar: '03', apr: '04',
                        may: '05', jun: '06', jul: '07', aug: '08',
                        sep: '09', oct: '10', nov: '11', dec: '12'
                    };
                    const day = match[1].padStart(2, '0');
                    const month = months[match[2].toLowerCase().substring(0, 3)];
                    let year = match[3];
                    if (year.length === 2) year = '20' + year;
                    return `${year}-${month}-${day}`;
                }

                // DD/MM/YYYY fallback
                const day = match[1].padStart(2, '0');
                const month = match[2].padStart(2, '0');
                let year = match[3];
                if (year.length === 2) year = '20' + year;
                return `${year}-${month}-${day}`;
            } catch {
                continue;
            }
        }
    }

    return null;
}

/**
 * Extract description/merchant name from text
 * Looks for common patterns in receipts
 */
function extractDescription(text: string): string | null {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

    // Common noise words to ignore in description
    const ignorePatterns = [
        /^\d+$/, // Just numbers
        /^\d+[.,]\d+$/, // Just amounts
        /^total$/i,
        /^amount$/i,
        /^date$/i,
        /^time$/i,
        /^payment successful$/i,
        /^successful$/i
    ];

    const isGarbage = (line: string) => {
        if (line.length < 3) return true;
        // Check if just amount/currency
        if (/^[Rs. $€£\d,.\s]+$/.test(line)) return true; // Just symbols and numbers
        if (ignorePatterns.some(p => p.test(line))) return true;
        return false;
    };

    // 1. Check for specific "Paid to" labels which indicate the next line is the name
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.match(/^(paid to|paid to:|sent to|sent to:)$/i)) {
            // The name is likely on the next line
            if (i + 1 < lines.length && !isGarbage(lines[i + 1])) {
                return lines[i + 1].substring(0, 50).trim();
            }
        }
    }

    // 2. Look for patterns like "Store: Name" in a single line
    for (const line of lines) {
        const storeMatch = line.match(/(?:store|shop|from|merchant|vendor|paid to)[:\s]+(.+)/i);
        if (storeMatch) {
            const potentialName = storeMatch[1].trim();
            if (!isGarbage(potentialName)) {
                return potentialName.substring(0, 50).trim();
            }
        }
    }

    // 3. Fallback: First non-garbage line
    for (const line of lines) {
        if (isGarbage(line)) continue;
        return line.substring(0, 50).trim();
    }

    return null;
}
