const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./cashflow.db');

db.all("SELECT name FROM sqlite_master WHERE type='table';", (err, tables) => {
  if (err) {
    console.error('Error:', err);
  } else {
    console.log('Tables in cashflow.db:');
    tables.forEach(t => console.log(' -', t.name));
    
    // Show row counts
    console.log('\nRow counts:');
    tables.forEach(t => {
      db.get(`SELECT COUNT(*) as count FROM ${t.name}`, (err, row) => {
        if (!err) console.log(`  ${t.name}: ${row.count} rows`);
      });
    });
  }
  
  setTimeout(() => db.close(), 500);
});
