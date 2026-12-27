const http = require('http');

const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  const payload = {
    service: 'E-commerce Backend API Gateway',
    port: PORT,
    method: req.method,
    url: req.url,
    headers: {
      host: req.headers['host'] || null,
      'x-real-ip': req.headers['x-real-ip'] || null,
      'x-forwarded-for': req.headers['x-forwarded-for'] || null,
      'x-forwarded-proto': req.headers['x-forwarded-proto'] || null,
    },
    // Nếu không có X-Forwarded-For / X-Real-IP, Backend chỉ thấy IP của Nginx (127.0.0.1)
    socketRemoteAddress: req.socket.remoteAddress,
  };

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload, null, 2));
});

server.listen(PORT, () => {
  console.log(`Backend API Gateway listening on http://localhost:${PORT}`);
});
