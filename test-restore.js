const fs = require('fs');
const FormData = require('form-data');
const axios = require('axios');

async function test() {
    try {
        // Create dummy file
        fs.writeFileSync('dummy_backup.sqlite', 'dummy data');
        const form = new FormData();
        form.append('backup', fs.createReadStream('dummy_backup.sqlite'));

        console.log("Sending restore POST...");
        const res = await axios.post('http://localhost:3456/api/restore', form, {
            headers: form.getHeaders(),
        });

        console.log("Success:", res.data);
    } catch (e) {
        console.error("Error:", e.response ? e.response.data : e.message);
    }
}
test();
