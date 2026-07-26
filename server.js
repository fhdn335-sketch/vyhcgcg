const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadState, saveState } = require('./src/storage');
const { createBot } = require('./bot/discordBot');

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8080);
const publicDir = path.join(__dirname, 'public');
const bot = createBot();

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(statusCode, { 'Content-Type': contentType });
  res.end(text);
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendText(res, 404, 'Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const types = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml'
    };

    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
    });
    req.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function addLog(state, actor, action, result) {
  const entry = {
    id: `log-${Date.now()}`,
    actor,
    action,
    result,
    time: new Date().toISOString()
  };
  state.logs.unshift(entry);
  state.stats.events += 1;
  return entry;
}

function createReceipt(state, actor, reason) {
  const receipt = {
    id: `receipt-${Date.now()}`,
    code: `RCP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    actor,
    reason,
    createdAt: new Date().toISOString()
  };
  state.receipts = state.receipts || [];
  state.receipts.unshift(receipt);
  return receipt;
}

function addAlert(state, title, detail) {
  state.alerts = state.alerts || [];
  const alert = {
    id: `alert-${Date.now()}`,
    title,
    detail,
    createdAt: new Date().toISOString()
  };
  state.alerts.unshift(alert);
  return alert;
}

function getSelectedServer(state) {
  return state.servers.find(server => server.id === state.selectedServerId) || state.servers[0];
}

function updateStats(state) {
  state.stats.servers = state.servers.length;
  state.stats.users = state.users.length;
  const currentServer = getSelectedServer(state);
  state.stats.protections = currentServer ? Object.keys(currentServer.settings).length : 0;
}

function syncDiscordAccount(state, payload) {
  const existing = state.users.find(user => user.discordId === payload.discordId);
  const user = existing || {
    id: `user-${Date.now()}`,
    name: payload.name || 'Discord User',
    discordId: payload.discordId || `discord-${Date.now()}`,
    avatar: payload.avatar || 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=120&q=80',
    createdAt: new Date().toISOString(),
    servers: []
  };
  user.name = payload.name || user.name;
  user.avatar = payload.avatar || user.avatar;
  user.lastSeen = new Date().toISOString();
  user.servers = payload.servers || user.servers || [];
  if (!existing) {
    state.users.push(user);
  }
  state.users = state.users.filter(entry => entry.discordId);
  addLog(state, user.name, 'Discord login', 'Account synced');
  updateStats(state);
  saveState(state);
  return user;
}

function createServer() {
  const app = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/api/health') {
      return sendJson(res, 200, { status: 'ok', bot: bot.getStatus() });
    }

    if (req.method === 'GET' && url.pathname === '/api/state') {
      const state = loadState();
      updateStats(state);
      return sendJson(res, 200, state);
    }

    if (req.method === 'GET' && url.pathname === '/api/logs') {
      const state = loadState();
      return sendJson(res, 200, state.logs.slice(0, 20));
    }

    if (req.method === 'GET' && url.pathname === '/api/servers') {
      const state = loadState();
      return sendJson(res, 200, state.servers);
    }

    if (req.method === 'GET' && url.pathname === '/auth/discord') {
      try {
        const state = loadState();
        const payload = {
          discordId: url.searchParams.get('discordId') || `discord-${Date.now()}`,
          name: url.searchParams.get('name') || 'Discord User',
          avatar: url.searchParams.get('avatar') || '',
          servers: (url.searchParams.get('servers') || '').split(',').filter(Boolean)
        };
        const user = syncDiscordAccount(state, payload);
        return sendJson(res, 200, { success: true, user, message: 'Discord auth complete' });
      } catch (error) {
        return sendJson(res, 400, { success: false, message: error.message });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/discord') {
      try {
        const payload = await parseBody(req);
        const state = loadState();
        const user = syncDiscordAccount(state, payload);
        return sendJson(res, 200, { success: true, user });
      } catch (error) {
        return sendJson(res, 400, { success: false, message: error.message });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/verify') {
      try {
        const payload = await parseBody(req);
        const state = loadState();
        const access = state.access || {};
        const isValid = payload.step1 === access.admin?.step1 && payload.step2 === access.admin?.step2 && payload.step3 === access.admin?.step3;
        addLog(state, payload.actor || 'Admin', 'Admin verification', isValid ? 'Allowed' : 'Rejected');
        saveState(state);
        return sendJson(res, 200, { success: isValid, message: isValid ? 'Access granted' : 'Invalid verification' });
      } catch (error) {
        return sendJson(res, 400, { success: false, message: error.message });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/user/verify') {
      try {
        const payload = await parseBody(req);
        const state = loadState();
        const isValid = payload.code === state.access.userCode;
        addLog(state, payload.actor || 'User', 'User verification', isValid ? 'Allowed' : 'Rejected');
        if (!isValid) {
          const receipt = createReceipt(state, payload.actor || 'User', 'رمز دخول خاطئ');
          saveState(state);
          return sendJson(res, 200, {
            success: false,
            message: 'رمز الدخول غير صحيح',
            receipt
          });
        }
        saveState(state);
        return sendJson(res, 200, { success: true, message: 'User panel unlocked' });
      } catch (error) {
        return sendJson(res, 400, { success: false, message: error.message });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/trial/request') {
      try {
        const payload = await parseBody(req);
        const state = loadState();
        state.requests = state.requests || [];
        state.receipts = state.receipts || [];
        const request = {
          id: `request-${Date.now()}`,
          name: payload.name || 'مستخدم جديد',
          email: payload.email || 'غير محدد',
          note: payload.note || 'طلب تجربة',
          createdAt: new Date().toISOString(),
          status: 'قيد المراجعة'
        };
        const receipt = createReceipt(state, payload.name || 'مستخدم جديد', 'طلب تجربة');
        state.requests.unshift(request);
        addAlert(state, 'طلب تجربة جديد', `${payload.name || 'مستخدم جديد'} أرسل طلب تجربة`);
        addLog(state, payload.name || 'User', 'Trial request', 'Request submitted');
        saveState(state);
        return sendJson(res, 200, { success: true, request, receipt });
      } catch (error) {
        return sendJson(res, 400, { success: false, message: error.message });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/save') {
      try {
        const payload = await parseBody(req);
        const state = loadState();
        const server = getSelectedServer(state);
        if (payload.serverId) {
          const match = state.servers.find(item => item.id === payload.serverId);
          if (match) {
            state.selectedServerId = payload.serverId;
            match.name = payload.serverName || match.name;
            match.settings = payload.settings || match.settings;
            match.status = payload.botConnected ? 'connected' : match.status;
          }
        } else if (server) {
          server.settings = payload.settings || server.settings;
        }

        const result = bot.applySettings(server?.id || 'default', payload.settings || {});
        addLog(state, payload.actor || 'Operator', 'Settings saved', `Applied to ${server?.name || 'default'}`);
        updateStats(state);
        saveState(state);
        return sendJson(res, 200, { success: true, bot: result });
      } catch (error) {
        return sendJson(res, 400, { success: false, message: error.message });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/bot/reload') {
      const state = loadState();
      const result = bot.reload();
      addLog(state, 'System', 'Bot reloaded', result);
      saveState(state);
      return sendJson(res, 200, { success: true, bot: result });
    }

    const relativePath = url.pathname === '/' ? '/index.html' : url.pathname;
    const filePath = path.join(publicDir, relativePath);

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return serveFile(res, filePath);
    }

    serveFile(res, path.join(publicDir, 'index.html'));
  });

  return app;
}

function startServer(portToUse) {
  const server = createServer();
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE' && portToUse === port) {
      const fallbackPort = portToUse + 1;
      console.log(`Port ${portToUse} is busy, trying ${fallbackPort} instead.`);
      server.close(() => startServer(fallbackPort));
    } else {
      console.error(error);
      process.exit(1);
    }
  });

  server.listen(portToUse, host, () => {
    console.log(`Black Panda Security is live on http://${host}:${portToUse}`);
  });
}

if (require.main === module) {
  startServer(port);
}

module.exports = { createServer }; 
