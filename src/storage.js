const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');
const dataFile = path.join(dataDir, 'state.json');

function ensureDataFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(defaultState(), null, 2));
  }
}

function createProtectionSettings() {
  return {
    spam: { enabled: false, limit: 5, interval: 10, action: 'timeout', deleteMessages: true },
    mention: { enabled: false, maxMentions: 3, allowAdmin: true, action: 'delete' },
    links: { enabled: false, allowedLinks: ['discord.com'], allowRoles: ['Admin'], deleteLinks: true, action: 'timeout' },
    invites: { enabled: false, allowedServers: ['123456'], deleteInvites: true, action: 'ban' },
    keywords: { enabled: false, list: ['badword'], ignoreRoles: ['Admin'], action: 'delete' },
    roomsCreate: { enabled: false, maxRooms: 3, interval: 30, action: 'timeout' },
    roomsDelete: { enabled: false, maxDeletes: 3, interval: 30, action: 'ban' },
    roles: { enabled: false, createRole: true, deleteRole: true, editRole: true, adminBypass: false },
    serverSettings: { enabled: false, changeName: true, changeIcon: true, changeDescription: true, changeVerification: true, changeSecurity: true },
    bots: { enabled: false, allowNewBots: false, allowedUsers: ['owner'] },
    webhooks: { enabled: false, createWebhook: true, deleteWebhook: true, editWebhook: true },
    newAccounts: { enabled: false, minAge: 7, blockNew: false, autoRole: 'Member' },
    raid: { enabled: false, members: 10, interval: 20, action: 'timeout' },
    emergency: { enabled: false }
  };
}

function defaultState() {
  return {
    site: {
      title: 'Black Panda Security',
      subtitle: 'Professional Discord protection control center',
      introEnabled: true,
      theme: 'dark-purple'
    },
    users: [
      {
        id: 'user-demo',
        name: 'Demo Admin',
        discordId: '111111',
        avatar: 'https://images.unsplash.com/photo-1544723795-3fb6469f5b39?auto=format&fit=crop&w=120&q=80',
        createdAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        servers: ['server-001']
      }
    ],
    servers: [
      {
        id: 'server-001',
        name: 'Alpha Server',
        icon: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=60&q=80',
        owner: 'Demo Admin',
        botConnected: true,
        protectionEnabled: false,
        settings: createProtectionSettings(),
        logs: [],
        backups: []
      },
      {
        id: 'server-002',
        name: 'Beta Server',
        icon: 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=60&q=80',
        owner: 'Demo Admin',
        botConnected: false,
        protectionEnabled: false,
        settings: createProtectionSettings(),
        logs: [],
        backups: []
      }
    ],
    selectedServerId: 'server-001',
    access: {
      admin: { step1: 'fqas', step2: 'saqf', step3: '911515' },
      userCode: 'Zasq'
    },
    logs: [],
    backups: [],
    bot: {
      status: 'offline',
      uptime: '0m',
      lastSync: 'Never',
      lastEvent: 'Booted'
    },
    stats: {
      servers: 2,
      users: 1,
      protections: 13,
      events: 0
    }
  };
}

function loadState() {
  ensureDataFile();
  const raw = fs.readFileSync(dataFile, 'utf8');
  const parsed = JSON.parse(raw);
  if (!parsed.servers || !parsed.servers.length) {
    return defaultState();
  }
  return parsed;
}

function saveState(state) {
  ensureDataFile();
  fs.writeFileSync(dataFile, JSON.stringify(state, null, 2));
  return state;
}

module.exports = { defaultState, loadState, saveState, createProtectionSettings };
