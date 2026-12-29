// Local preview: node dev.js  ->  http://localhost:3027
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const files = ['app.js', 'store.js', 'fireworks.js', 'scenery.js', 'globe.js', 'style.css'];
http.createServer((req, res) => {
  const name = req.url.slice(1).split('?')[0], file = files.includes(name) ? name : 'index.html';
  res.setHeader('content-type', types[path.extname(file)] + '; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(fs.readFileSync(path.join(__dirname, file)));
}).listen(3027, 'localhost', () => console.log('http://localhost:3027'));
