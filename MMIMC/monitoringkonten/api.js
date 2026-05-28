// ============================================================
//  api.js — SheetDB API Handler for IMC Monitoring
// ============================================================

const API_BASE = 'https://sheetdb.io/api/v1/zzippakfrl9rk';
const SHEET_NAME = 'Konten Kreator'; // default sheet

const Api = {
  // ── GET all rows ──────────────────────────────────────────
  async getAll(sheet = SHEET_NAME) {
    const res = await fetch(`${API_BASE}?sheet=${encodeURIComponent(sheet)}`);
    if (!res.ok) throw new Error(`GET failed: ${res.status}`);
    return res.json();
  },

  // ── POST new row ──────────────────────────────────────────
  async create(data, sheet = SHEET_NAME) {
    const res = await fetch(`${API_BASE}?sheet=${encodeURIComponent(sheet)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [data] }),
    });
    if (!res.ok) throw new Error(`POST failed: ${res.status}`);
    return res.json();
  },

  // ── PATCH existing row by Tanggal key ────────────────────
  async update(key, value, data, sheet = SHEET_NAME) {
    const url = `${API_BASE}/${encodeURIComponent(key)}/${encodeURIComponent(value)}?sheet=${encodeURIComponent(sheet)}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data }),
    });
    if (!res.ok) throw new Error(`PATCH failed: ${res.status}`);
    return res.json();
  },

  // ── DELETE row by Tanggal key ─────────────────────────────
  async delete(key, value, sheet = SHEET_NAME) {
    const url = `${API_BASE}/${encodeURIComponent(key)}/${encodeURIComponent(value)}?sheet=${encodeURIComponent(sheet)}`;
    const res = await fetch(url, { method: 'DELETE' });
    if (!res.ok) throw new Error(`DELETE failed: ${res.status}`);
    return res.json();
  },
};
