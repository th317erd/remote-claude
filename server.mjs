'use strict';

import express from 'express';
import session from 'express-session';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { spawn } from 'node-pty';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

import config from './config.mjs';
import { authenticateUser, requireAuth } from './auth.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const app    = express();
const server = createServer(app);
const wss    = new WebSocketServer({ noServer: true });

const sessionMiddleware = session({
  secret:            config.sessionSecret,
  resave:            false,
  saveUninitialized: false,
  cookie:            {
    maxAge:   config.cookieMaxAge,
    httpOnly: true,
    sameSite: 'strict',
  },
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(sessionMiddleware);

// Static files
app.get('/', requireAuth, (req, res) => {
  res.sendFile(join(__dirname, 'index.html'));
});

app.get('/login', (req, res) => {
  if (req.session && req.session.authenticated)
    return res.redirect('/claude/');

  res.sendFile(join(__dirname, 'login.html'));
});

// Auth endpoints
app.post('/api/login', async (req, res) => {
  let { username, password } = req.body;

  if (!username || !password)
    return res.status(400).json({ error: 'Username and password required' });

  let authenticated = await authenticateUser(username, password);

  if (!authenticated)
    return res.status(401).json({ error: 'Invalid credentials' });

  req.session.authenticated = true;
  req.session.username      = username;

  return res.json({ success: true });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err)
      return res.status(500).json({ error: 'Failed to logout' });

    return res.json({ success: true });
  });
});

// Tmux endpoints
app.get('/api/sessions', requireAuth, (req, res) => {
  try {
    let output   = execSync('tmux list-sessions -F "#{session_name}|#{session_windows}|#{session_attached}"', { encoding: 'utf8' });
    let sessions = output.trim().split('\n').filter(Boolean).map((line) => {
      let [name, windows, attached] = line.split('|');

      return {
        name,
        windows:  parseInt(windows, 10),
        attached: attached === '1',
      };
    });

    return res.json({ sessions });
  } catch (error) {
    if (error.message.includes('no server running'))
      return res.json({ sessions: [] });

    return res.status(500).json({ error: 'Failed to list sessions' });
  }
});

// WebSocket authentication wrapper
function wrapSessionMiddleware(middleware) {
  return (socket, next) => {
    let req = socket.request;
    let res = { getHeader: () => {}, setHeader: () => {} };

    middleware(req, res, next);
  };
}

// WebSocket connection handling
wss.on('connection', (ws, req) => {
  if (!req.session || !req.session.authenticated) {
    ws.close(4401, 'Unauthorized');
    return;
  }

  let url         = new URL(req.url, `http://${req.headers.host}`);
  let sessionName = url.searchParams.get('session');

  if (!sessionName) {
    ws.close(4400, 'Session name required');
    return;
  }

  let ptyProcess = null;

  try {
    ptyProcess = spawn('tmux', ['attach-session', '-t', sessionName], {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd:  process.env.HOME,
      env:  process.env,
    });
  } catch (error) {
    ws.close(4500, 'Failed to attach to session');
    return;
  }

  ptyProcess.onData((data) => {
    if (ws.readyState === ws.OPEN)
      ws.send(JSON.stringify({ type: 'output', data }));
  });

  ptyProcess.onExit(({ exitCode }) => {
    if (ws.readyState === ws.OPEN)
      ws.close(4000, `Session exited with code ${exitCode}`);
  });

  ws.on('message', (message) => {
    try {
      let msg = JSON.parse(message.toString());

      if (msg.type === 'input')
        ptyProcess.write(msg.data);

      if (msg.type === 'resize')
        ptyProcess.resize(msg.cols, msg.rows);
    } catch (error) {
      // Ignore malformed messages
    }
  });

  ws.on('close', () => {
    if (ptyProcess)
      ptyProcess.kill();
  });

  ws.on('error', () => {
    if (ptyProcess)
      ptyProcess.kill();
  });
});

// Apply session middleware to WebSocket upgrade requests
server.on('upgrade', (req, socket, head) => {
  let res = { getHeader: () => {}, setHeader: () => {} };

  sessionMiddleware(req, res, () => {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });
});

server.listen(config.port, config.host, () => {
  console.log(`Remote Claude running at http://${config.host}:${config.port}`);
});
