#!/usr/bin/env node
// Submits every URL in public/sitemap.xml to IndexNow, which Bing, Yandex,
// Seznam and Naver share. Google has no open submission API: its sitemap
// ping endpoint was retired, so Search Console is the only channel there.
//
// Requires a key file at the site root: public/<key>.txt containing the key.
// Run with: node scripts/submit-indexnow.mjs

import { readFileSync, readdirSync } from 'node:fs';

const HOST = 'cite-signal.com';
const BASE = `https://${HOST}`;

const keyFile = readdirSync('public').find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) {
  console.error('No IndexNow key file found in public/ (expected <32 hex chars>.txt).');
  process.exit(1);
}
const key = readFileSync(`public/${keyFile}`, 'utf8').trim();

const sitemap = readFileSync('public/sitemap.xml', 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
if (!urls.length) {
  console.error('sitemap.xml has no <loc> entries.');
  process.exit(1);
}

const keyLocation = `${BASE}/${keyFile}`;

// The key file has to be reachable before engines will accept a submission.
const keyRes = await fetch(keyLocation);
const served = (await keyRes.text()).trim();
if (!keyRes.ok || served !== key) {
  console.error(`Key file not live at ${keyLocation} (HTTP ${keyRes.status}). Deploy first.`);
  process.exit(1);
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key, keyLocation, urlList: urls }),
});

console.log(`submitted ${urls.length} urls to IndexNow -> HTTP ${res.status}`);
if (res.status !== 200 && res.status !== 202) {
  console.log(await res.text());
  process.exit(1);
}
