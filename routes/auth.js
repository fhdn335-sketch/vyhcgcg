module.exports = function authRoute(req, res) {
  const { state } = req.query;
  const mockUser = {
    id: 'discord-user-001',
    username: 'BlackPandaAdmin',
    avatar: 'https://cdn.discordapp.com/embed/avatars/0.png',
    accessToken: 'mock-token'
  };
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ success: true, state, user: mockUser, redirect: '/dashboard' }));
};
