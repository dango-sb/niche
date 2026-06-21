// ─────────────────────────────────────────────────
//  локальный сервер
//  Запуск: node server.js
//  Сайт откроется на: http://localhost:3000
// ─────────────────────────────────────────────────

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;
const CSV_FILE = path.join(__dirname, 'data.csv');

// Создать CSV если не существует
if (!fs.existsSync(CSV_FILE)) {
  fs.writeFileSync(CSV_FILE, 'id,name,category,lat,lng,address,description\n', 'utf8');
  console.log('Создан файл data.csv');
}

// ── Читать все точки из CSV ──
function readCSV() {
  const content = fs.readFileSync(CSV_FILE, 'utf8');
  const lines = content.trim().split('\n');
  if (lines.length < 2) return [];
  return lines.slice(1).filter(l => l.trim()).map(line => {
    // Парсинг CSV с учётом запятых внутри кавычек
    const cols = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cols.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current);
    return {
      id:          cols[0] || '',
      name:        cols[1] || '',
      category:    cols[2] || '',
      lat:         parseFloat(cols[3]) || 0,
      lng:         parseFloat(cols[4]) || 0,
      address:     cols[5] || '',
      description: cols[6] || ''
    };
  });
}

// ── Записать точку в CSV ──
function appendCSV(place) {
  const escape = v => `"${String(v).replace(/"/g, '""')}"`;
  const line = [
    escape(place.id),
    escape(place.name),
    escape(place.category),
    place.lat,
    place.lng,
    escape(place.address),
    escape(place.description)
  ].join(',') + '\n';
  fs.appendFileSync(CSV_FILE, line, 'utf8');
}

// ── Удалить точку из CSV по id ──
function deleteFromCSV(id) {
  const content = fs.readFileSync(CSV_FILE, 'utf8');
  const lines = content.split('\n');
  const filtered = lines.filter(line => {
    if (!line.trim()) return false;
    if (line.startsWith('id,')) return true; // заголовок
    return !line.startsWith(`"${id}"`);
  });
  fs.writeFileSync(CSV_FILE, filtered.join('\n') + '\n', 'utf8');
}

// ── MIME типы ──
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.ico':  'image/x-icon',
  '.csv':  'text/csv'
};

// ── HTTP сервер ──
const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;

  // CORS для локальной разработки
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // ── GET /api/places — вернуть все точки из CSV ──
  if (req.method === 'GET' && pathname === '/api/places') {
    const places = readCSV();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(places));
    return;
  }

  // ── POST /api/places — добавить точку ──
  if (req.method === 'POST' && pathname === '/api/places') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const place = JSON.parse(body);
        place.id = Date.now().toString();
        appendCSV(place);
        console.log(`Добавлено: ${place.name} (${place.lat}, ${place.lng})`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, id: place.id }));
      } catch (e) {
        res.writeHead(400);
        res.end('Ошибка');
      }
    });
    return;
  }

  // ── DELETE /api/places/:id — удалить точку ──
  if (req.method === 'DELETE' && pathname.startsWith('/api/places/')) {
    const id = pathname.replace('/api/places/', '');
    deleteFromCSV(id);
    console.log(`Удалено: id=${id}`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // ── Статические файлы ──
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(__dirname, filePath);

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Не найдено');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': mime[ext] || 'text/plain' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log('');
  console.log('  ╔════════════════════════════════╗');
  console.log('  ║   Karta запущена!              ║');
  console.log(`  ║   http://localhost:${PORT}       ║`);
  console.log('  ║   Ctrl+C чтобы остановить      ║');
  console.log('  ╚════════════════════════════════╝');
  console.log('');
});
