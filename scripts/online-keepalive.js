#!/usr/bin/env node
/* Weekly keepalive for the free leaderboard bin (jsonstorage bins expire 30 days after the last write).
 * Reads the current board, writes it back to extend the life; re-provisions if the bin is gone. */
'use strict';
const fs = require('fs');
const path = require('path');
const { readConfig, renderConfig, createBin, CFG_PATH } = require('./online-provision.js');

async function main() {
  const cur = readConfig();
  if (!/^https:\/\//.test(cur.url) || !cur.key) {
    const bin = await createBin(fetch);
    fs.writeFileSync(CFG_PATH, renderConfig(bin.url, bin.key), 'utf8');
    console.log('no bin configured — created one:', bin.url);
    return;
  }
  const getRes = await fetch(cur.url, { headers: { Accept: 'application/json' } });
  if (getRes.status === 404 || getRes.status === 410) {
    const bin = await createBin(fetch);
    fs.writeFileSync(CFG_PATH, renderConfig(bin.url, bin.key), 'utf8');
    console.log('old bin expired — created a new one:', bin.url);
    return;
  }
  if (!getRes.ok) throw new Error('keepalive read failed: HTTP ' + getRes.status);
  let data;
  try { data = await getRes.json(); } catch (e) { data = { v: 1, board: [] }; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) data = { v: 1, board: [] };
  if (!Array.isArray(data.board)) data.board = [];
  data.v = 1;
  data.updated = new Date().toISOString();
  const putRes = await fetch(cur.url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Bin-Key': cur.key },
    body: JSON.stringify(data)
  });
  if (!putRes.ok) throw new Error('keepalive write failed: HTTP ' + putRes.status);
  console.log('kept alive:', cur.url, '(' + data.board.length + ' scores)');
}

if (require.main === module) {
  main().catch((err) => { console.error('keepalive failed:', err && err.message || err); process.exit(1); });
}
module.exports = { main };
