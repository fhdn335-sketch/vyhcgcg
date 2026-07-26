class BlackPandaBot {
  constructor() {
    this.status = 'offline';
    this.uptime = '0m';
    this.lastSync = 'Never';
    this.lastEvent = 'Waiting for commands';
  }

  connect() {
    this.status = 'connected';
    this.lastSync = new Date().toISOString();
    this.lastEvent = 'Discord gateway connected';
    return this.getStatus();
  }

  applySettings(serverId, settings) {
    this.status = 'connected';
    this.lastSync = new Date().toISOString();
    this.lastEvent = `Applied settings to ${serverId}`;
    return {
      status: this.status,
      serverId,
      applied: Boolean(settings),
      lastEvent: this.lastEvent
    };
  }

  reload() {
    this.lastSync = new Date().toISOString();
    this.lastEvent = 'Settings reloaded';
    return this.getStatus();
  }

  getStatus() {
    return {
      status: this.status,
      uptime: this.uptime,
      lastSync: this.lastSync,
      lastEvent: this.lastEvent
    };
  }
}

function createBot() {
  const bot = new BlackPandaBot();
  bot.connect();
  return bot;
}

module.exports = { BlackPandaBot, createBot };
