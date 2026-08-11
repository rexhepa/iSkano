import * as SQLite from 'expo-sqlite';

export interface Doc {
  id: number;
  title: string;
  category: string;
  created_at: string;
  page_count: number;
  cover_uri: string;
  backed_up: number;
  snip?: string;
}

const db = SQLite.openDatabaseSync('scandoc.db');

export function initDb() {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Document',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      idx INTEGER NOT NULL,
      uri TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT ''
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(text, content='pages', content_rowid='id');
  `);
  try {
    db.execSync(`ALTER TABLE documents ADD COLUMN ai_summary TEXT`);
  } catch {}
  try {
    db.execSync(`ALTER TABLE documents ADD COLUMN backed_up INTEGER NOT NULL DEFAULT 0`);
  } catch {}
  try {
    db.execSync(`ALTER TABLE documents ADD COLUMN filter TEXT NOT NULL DEFAULT 'original'`);
  } catch {}
  db.execSync(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  db.execSync(`
    CREATE TRIGGER IF NOT EXISTS pages_ai AFTER INSERT ON pages BEGIN
      INSERT INTO pages_fts(rowid, text) VALUES (new.id, new.text);
    END;
    CREATE TRIGGER IF NOT EXISTS pages_ad AFTER DELETE ON pages BEGIN
      INSERT INTO pages_fts(pages_fts, rowid, text) VALUES ('delete', old.id, old.text);
    END;
  `);
}

const DOC_COLS = `d.id, d.title, d.category, d.created_at, d.backed_up,
  (SELECT COUNT(*) FROM pages p2 WHERE p2.doc_id = d.id) AS page_count,
  (SELECT p3.uri FROM pages p3 WHERE p3.doc_id = d.id ORDER BY p3.idx LIMIT 1) AS cover_uri`;

export function listDocuments(): Doc[] {
  return db.getAllSync<Doc>(`SELECT ${DOC_COLS} FROM documents d ORDER BY d.created_at DESC`);
}

export function searchDocuments(query: string): Doc[] {
  const q = query.trim().replace(/["*]/g, '');
  if (!q) return listDocuments();
  return db.getAllSync<Doc>(
    `SELECT ${DOC_COLS}, snippet(pages_fts, 0, '', '', '…', 10) AS snip
     FROM pages_fts f
     JOIN pages p ON p.id = f.rowid
     JOIN documents d ON d.id = p.doc_id
     WHERE pages_fts MATCH ?
     GROUP BY d.id
     ORDER BY rank`,
    [`"${q}"*`]
  );
}

export function getDocument(id: number): Doc | null {
  return db.getFirstSync<Doc>(`SELECT ${DOC_COLS} FROM documents d WHERE d.id = ?`, [id]);
}

export function getPages(docId: number): { id: number; idx: number; uri: string; text: string }[] {
  return db.getAllSync(`SELECT id, idx, uri, text FROM pages WHERE doc_id = ? ORDER BY idx`, [docId]);
}

export function insertDocument(title: string, category: string, pages: { uri: string; text: string }[]): number {
  let docId = 0;
  db.withTransactionSync(() => {
    const res = db.runSync(
      `INSERT INTO documents (title, category, created_at) VALUES (?, ?, ?)`,
      [title, category, new Date().toISOString()]
    );
    docId = Number(res.lastInsertRowId);
    pages.forEach((p, i) => {
      db.runSync(`INSERT INTO pages (doc_id, idx, uri, text) VALUES (?, ?, ?, ?)`, [docId, i, p.uri, p.text]);
    });
  });
  return docId;
}

export function renameDocument(id: number, title: string) {
  db.runSync(`UPDATE documents SET title = ? WHERE id = ?`, [title, id]);
}

export function getAiSummary(id: number): string | null {
  const row = db.getFirstSync<{ ai_summary: string | null }>(
    `SELECT ai_summary FROM documents WHERE id = ?`,
    [id]
  );
  return row?.ai_summary ?? null;
}

export function setAiSummary(id: number, summary: string) {
  db.runSync(`UPDATE documents SET ai_summary = ? WHERE id = ?`, [summary, id]);
}

export function getFilter(id: number): string {
  const row = db.getFirstSync<{ filter: string }>(`SELECT filter FROM documents WHERE id = ?`, [id]);
  return row?.filter ?? 'original';
}

export function setFilter(id: number, filter: string) {
  db.runSync(`UPDATE documents SET filter = ?, backed_up = 0 WHERE id = ?`, [filter, id]);
}

export function updatePageUri(pageId: number, uri: string) {
  db.runSync(`UPDATE pages SET uri = ? WHERE id = ?`, [uri, pageId]);
}

export function setBackedUp(id: number, value: boolean) {
  db.runSync(`UPDATE documents SET backed_up = ? WHERE id = ?`, [value ? 1 : 0, id]);
}

export function listPendingBackup(): number[] {
  return db
    .getAllSync<{ id: number }>(`SELECT id FROM documents WHERE backed_up = 0`)
    .map((r) => r.id);
}

export function getSetting(key: string): string | null {
  const row = db.getFirstSync<{ value: string }>(`SELECT value FROM settings WHERE key = ?`, [key]);
  return row?.value ?? null;
}

export function setSetting(key: string, value: string) {
  db.runSync(
    `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value]
  );
}

export function deleteDocument(id: number) {
  db.withTransactionSync(() => {
    db.runSync(`DELETE FROM pages WHERE doc_id = ?`, [id]);
    db.runSync(`DELETE FROM documents WHERE id = ?`, [id]);
  });
}

export function totalPages(): number {
  const row = db.getFirstSync<{ n: number }>(`SELECT COUNT(*) AS n FROM pages`);
  return row?.n ?? 0;
}
