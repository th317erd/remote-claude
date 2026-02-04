# Remote Claude

A web-based terminal interface for accessing tmux sessions remotely. Provides secure browser access to tmux sessions running on your machine.

## Features

- Web-based xterm.js terminal
- Session authentication with username/password
- WebSocket-based real-time terminal interaction
- Mobile-friendly responsive design
- Multiple tmux session support

## Requirements

- Node.js 18+
- tmux
- nginx (for reverse proxy)

## Installation

```bash
npm install
```

## Configuration

Create users with the CLI:

```bash
node cli.mjs add-user <username>
```

## Running

```bash
npm start
```

The server runs on `http://0.0.0.0:8099` by default.

## Deployment

The app is designed to run behind an nginx reverse proxy. See the `nginx/` directory for configuration examples.

### URL Structure

The app runs at `/claude/` path (e.g., `https://yourdomain.com/claude/`).

### nginx Configuration

**Load Balancer** (`nginx/wyatt-desktop.mythix.info.lb`):
- Terminates SSL with Let's Encrypt certificate
- Proxies `/claude/` requests to the backend server
- Strips the `/claude/` prefix when forwarding

**Local Server** (`nginx/remote-claude.wyatt-desktop.mythix.info`):
- Handles SSL termination for internal traffic
- Proxies to Node.js on port 8099

### Cloudflare Setup

1. Create a DNS record pointing to your load balancer
2. Enable proxy (orange cloud)
3. Set SSL mode to "Full (strict)"

Note: Sub-subdomains (e.g., `*.wyatt-desktop.mythix.info`) require Advanced Certificate Manager. Use a simple subdomain path like `/claude/` instead.

## Project Structure

```
├── server.mjs      # Express + WebSocket server
├── auth.mjs        # Authentication middleware
├── config.mjs      # Configuration
├── cli.mjs         # User management CLI
├── index.html      # Main terminal interface
├── login.html      # Login page
└── nginx/          # nginx configuration files
```

## License

MIT
