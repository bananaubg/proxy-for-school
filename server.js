// server.js — local preview proxy (safe + local)
const express = require('express');
const puppeteer = require('puppeteer');

const app = express();
const PORT = 3000;

// Simple rate limit per IP
const rate = {};
function checkRate(ip) {
  const now = Date.now();
  if (!rate[ip]) rate[ip] = { t: now, c: 0 };
  const r = rate[ip];
  if (now - r.t > 60000) { r.t = now; r.c = 0; }
  r.c++;
  return r.c <= 20;
}

app.get('/preview', async (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).send('Missing ?url=');
  try {
    new URL(url);
  } catch {
    return res.status(400).send('Invalid URL');
  }

  const ip = req.ip || req.connection.remoteAddress;
  if (!checkRate(ip)) return res.status(429).send('Slow down');

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    const html = await page.content();
    await browser.close();
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    if (browser) await browser.close();
    res.status(500).send('Error: ' + err);
  }
});

app.listen(PORT, () => {
  console.log(`✅ Preview server running at http://localhost:${PORT}/preview?url=https://example.com`);
});
