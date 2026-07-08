const express = require('express');
const path = require('path');
const app = express();

// ── Middleware ──
app.use(express.json());

// ── CORS ──
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();
  next();
});

// ── Static files (landing page + dashboard) ──
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── API proxy: forward /api/vpnx/* to user's VPNX container ──
// This lets the dashboard call the backend without CORS issues
app.use('/api/vpnx', async (req, res) => {
  const targetUrl = req.query.url;
  const token = req.query.token;

  if (!targetUrl || !token) {
    return res.status(400).json({ error: 'Missing url or token parameter' });
  }

  // Only allow http(s)
  if (!targetUrl.match(/^https?:\/\//)) {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  try {
    const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));
    const response = await fetch(targetUrl, {
      method: req.method,
      headers: { 'Authorization': 'Bearer ' + token },
      body: req.method !== 'GET' && req.method !== 'HEAD' ? JSON.stringify(req.body) : undefined,
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(502).json({ error: 'Failed to reach VPNX instance: ' + err.message });
  }
});

// ── Health check ──
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '2.0.0', service: 'vpnx-web' });
});

// ── Catch-all: serve index.html for client-side routing ──
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ── Start (only when not on Vercel) ──
const isVercel = !!process.env.VERCEL;
if (!isVercel) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`VPNX web running on http://localhost:${PORT}`);
  });
}

module.exports = app;
