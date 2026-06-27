const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/images', express.static(path.join(__dirname, 'images')));

const DATA = path.join(__dirname, 'data');
if (!fs.existsSync(DATA)) fs.mkdirSync(DATA);

app.get('/api/players', (req, res) => {
  const file = path.join(DATA, 'players.json');
  if (!fs.existsSync(file)) return res.json([]);
  res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
});

app.get('/api/wave/:id', (req, res) => {
  const file = path.join(DATA, `wave${req.params.id}.json`);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Not found' });
  res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
});

app.get('/api/boss', (req, res) => {
  const file = path.join(DATA, 'boss.json');
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Not found' });
  res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
});

app.get('/api/session', (req, res) => {
  const file = path.join(DATA, 'session.json');
  if (!fs.existsSync(file)) return res.json(null);
  res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
});

app.post('/api/session', (req, res) => {
  fs.writeFileSync(path.join(DATA, 'session.json'), JSON.stringify(req.body, null, 2));
  res.json({ ok: true });
});

app.get('/api/secrets', (req, res) => {
  const file = path.join(DATA, 'secrets.json');
  if (!fs.existsSync(file)) return res.json([]);
  res.json(JSON.parse(fs.readFileSync(file, 'utf8')));
});

app.listen(3000, () => console.log('DnD Board → http://localhost:3000'));
