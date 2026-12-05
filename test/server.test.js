'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server.js');

function withServer(run) {
  return async () => {
    const server = createServer();
    // Bind like production (0.0.0.0) on an ephemeral port, then reach it over loopback.
    await new Promise((resolve) => server.listen(0, '0.0.0.0', resolve));
    const { port } = server.address();
    try {
      await run(`http://127.0.0.1:${port}`);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  };
}

test(
  'GET / serves the landing page',
  withServer(async (base) => {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    const body = await res.text();
    assert.match(body, /<h1>DIF<\/h1>/);
  })
);

test(
  'GET /api/health returns ok JSON',
  withServer(async (base) => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'dif');
    assert.equal(typeof body.uptime_seconds, 'number');
  })
);

test(
  'unknown paths return 404 JSON and traversal is blocked',
  withServer(async (base) => {
    const missing = await fetch(`${base}/nope.html`);
    assert.equal(missing.status, 404);

    const traversal = await fetch(`${base}/..%2f..%2fpackage.json`);
    assert.ok([403, 404].includes(traversal.status), `unexpected status ${traversal.status}`);
  })
);
