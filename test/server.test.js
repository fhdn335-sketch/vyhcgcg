const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server');

function startTestServer() {
  const server = createServer();
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

test('health endpoint returns ok', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const response = await fetch(`${baseUrl}/api/health`);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.status, 'ok');
  } finally {
    server.close();
  }
});

test('discord login creates a user and returns success', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const response = await fetch(`${baseUrl}/api/auth/discord`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordId: 'discord-123', name: 'Test User', avatar: 'avatar.png' })
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.user.discordId, 'discord-123');
  } finally {
    server.close();
  }
});

test('invalid user code returns a receipt', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const response = await fetch(`${baseUrl}/api/user/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'wrong-code', actor: 'User' })
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, false);
    assert.ok(data.receipt?.code);
  } finally {
    server.close();
  }
});

test('trial request endpoint accepts a request', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const response = await fetch(`${baseUrl}/api/trial/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ali', email: 'ali@example.com', note: 'Need trial' })
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.request.name, 'Ali');
    assert.ok(data.receipt?.code);
  } finally {
    server.close();
  }
});

test('state exposes shared alerts after a trial request', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    await fetch(`${baseUrl}/api/trial/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ali', email: 'ali@example.com', note: 'Need trial' })
    });
    const response = await fetch(`${baseUrl}/api/state`);
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.ok(data.alerts?.length);
  } finally {
    server.close();
  }
});
