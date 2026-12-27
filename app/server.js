const http = require('http');

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`
    <!DOCTYPE html>
    <html lang="vi">
      <head>
        <meta charset="UTF-8" />
        <title>E-commerce Frontend (React Demo)</title>
      </head>
      <body>
        <h1>E-commerce Frontend đang chạy tại Port ${PORT}</h1>
        <p>Request path: <code>${req.url}</code></p>
      </body>
    </html>
  `);
});

server.listen(PORT, () => {
  console.log(`Frontend server listening on http://localhost:${PORT}`);
});
