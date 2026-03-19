const http = require('http');

const data = JSON.stringify({
    name: "TEST",
    sku: "TEST 1",
    description: "Optional details",
    unit: "Piece",
    purchasePrice: 100,
    sellingPrice: 150,
    hsnCode: "Tax classification code",
    gstRate: 18,
    openingStock: 100,
    lowStockAlert: 10,
    firmId: 1
});

const req = http.request({
    hostname: 'localhost',
    port: 3456,
    path: '/api/products',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
}, (res) => {
    let body = '';
    res.on('data', d => body += d);
    res.on('end', () => console.log('Response:', res.statusCode, body));
});

req.on('error', e => console.error('Error:', e));
req.write(data);
req.end();
