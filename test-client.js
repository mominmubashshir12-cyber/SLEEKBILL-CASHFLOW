const http = require('http');

const data = JSON.stringify({
    name: "TEST CLIENT",
    companyName: "TEST CLIENT CO",
    gstin: "TESTGST123",
    pan: "TESTPAN",
    email: "test@test.com",
    phone: "1234567890",
    address: "Test Address",
    city: "Test",
    state: "Test",
    pincode: "123456",
    type: "Customer",
    billingType: "GST Enabled"
});

const req = http.request({
    hostname: 'localhost',
    port: 3456,
    path: '/api/clients',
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
