const Database = require('better-sqlite3');

try {
  const db = new Database('c:\\Users\\USER\\Desktop\\cashflow-app\\api-server\\prisma\\prisma\\cashflow_new.db', { readonly: true });
  
  // List all tables
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all();
  console.log('Tables:', tables.map(t => t.name).join(', '));
  
  // Check row counts for each
  for (const table of tables) {
    const count = db.prepare(`SELECT COUNT(*) as cnt FROM ${table.name}`).get();
    if (count.cnt > 0) {
      console.log(`\n${table.name}: ${count.cnt} rows`);
      if (['Person', 'Client', 'Firm', 'User'].includes(table.name)) {
        const rows = db.prepare(`SELECT * FROM ${table.name} LIMIT 3`).all();
        console.log(JSON.stringify(rows.slice(0, 1), null, 2));
      }
    }
  }
  
  db.close();
} catch (e) {
  console.error('Error:', e.message);
}
