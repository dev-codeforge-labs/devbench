import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { createConnection, createServer } from 'node:net';

const fixture = new URL('../headers/response.headers', import.meta.url);
// A raw HTTP peer can emit a legacy folded field, which modern server APIs disallow.
const server = createServer((socket) => {
  socket.once('data', () =>
    socket.end(
      [
        'HTTP/1.1 200 OK',
        'Content-Type: text/plain',
        'Content-Length: 0',
        'Strict-Transport-Security: max-age=86400',
        "Content-Security-Policy: default-src 'self';",
        "\tscript-src 'self' 'unsafe-eval'",
        'Set-Cookie: theme=dark; Path=/; SameSite=Lax',
        'Set-Cookie: layout=wide; Expires=Wed, 01 Jan 2031 00:00:00 GMT; Path=/',
        'Connection: close',
        '',
        '',
      ].join('\r\n'),
    ),
  );
});

server.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  // Capture before the HTTP client unfolds the field, so the fixture includes the wire format.
  const client = createConnection(server.address().port, '127.0.0.1');
  client.write('HEAD / HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n');
  const chunks = [];
  for await (const chunk of client) chunks.push(chunk);
  await writeFile(fixture, Buffer.concat(chunks));
  await writeFile(
    new URL(fixture.href + '.meta.json'),
    JSON.stringify(
      {
        command: 'node fixtures/generators/http-headers.mjs',
        tool: 'node',
        toolVersion: process.version,
        producedAt: new Date().toISOString(),
        synthetic: false,
      },
      null,
      2,
    ) + '\n',
  );
} finally {
  server.close();
}
