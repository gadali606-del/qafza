#!/usr/bin/env node
/* Creates the shared leaderboard JSON bin once (free, no signup: jsonstorage.com)
 * and writes its url + write key into js/online-config.js.
 * Runs in the "Publish Qafza" GitHub Action (has internet); does nothing if already provisioned. */
'use strict';
const fs = require('fs');
const path = require('path');

const CFG_PATH = path.join(__dirname, '..', 'js', 'online-config.js');
const API = 'https://jsonstorage.com';

function readConfig() {
  try {
    const src = fs.readFileSync(CFG_PATH, 'utf8');
    const url = (src.match(/url\s*:\s*'([^']*)'/) || [])[1] || '';
    const key = (src.match(/key\s*:\s*'([^']*)'/) || [])[1] || '';
    return { url, key };
  } catch (e) {
    return { url: '', key: '' };
  }
}

function renderConfig(url, key) {
  return [
    '/* قفزة — shared leaderboard endpoint (auto-filled by the "Publish Qafza" workflow on first deploy).',
    ' * Leave url empty to keep the game fully local/offline. Contract: GET url -> {board:[...]},',
    ' * PUT url (X-Bin-Key) -> stored. See docs/LEADERBOARD.md. */',
    'window.QOnlineConfig = {',
    '  enabled: true,',
    "  provider: 'jsonstorage',",
    "  url: '" + url + "',",
    "  key: '" + key + "'",
    '};',
    ''
  ].join('\n');
}

async function createBin(fetchImpl) {
  const res = await fetchImpl(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ v: 1, board: [] })
  });
  if (!res.ok) throw new Error('create bin failed: HTTP ' + res.status);
  const data = await res.json();
  if (!data || !data.url || !data.key) throw new Error('create bin: unexpected response');
  if (!/^https:\/\/jsonstorage\.com\/[A-Za-z0-9_-]+$/.test(data.url)) throw new Error('create bin: unexpected url');
  return { url: data.url, key: String(data.key) };
}

async function main() {
  const cur = readConfig();
  if (/^https:\/\//.test(cur.url) && cur.key) {
    console.log('leaderboard already provisioned:', cur.url);
    return;
  }
  const bin = await createBin(fetch);
  fs.writeFileSync(CFG_PATH, renderConfig(bin.url, bin.key), 'utf8');
  console.log('created shared leaderboard bin:', bin.url);
}

if (require.main === module) {
  main().catch((err) => { console.error('provision failed:', err && err.message || err); process.exit(1); });
}
module.exports = { readConfig, renderConfig, createBin, CFG_PATH };
