'use strict';

import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const CONFIG_PATH = join(__dirname, 'config.json');

let fileConfig = {};
if (existsSync(CONFIG_PATH)) {
  try {
    fileConfig = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  } catch (error) {
    console.error('Failed to parse config.json:', error.message);
  }
}

function get(key, defaultValue) {
  let envKey = `REMOTE_CLAUDE_${key.toUpperCase()}`;

  if (process.env[envKey] !== undefined)
    return process.env[envKey];

  if (fileConfig[key] !== undefined)
    return fileConfig[key];

  return defaultValue;
}

export const config = {
  port:          parseInt(get('port', 8099), 10),
  host:          get('host', '0.0.0.0'),
  sessionSecret: get('sessionSecret', 'change-this-secret-in-production'),
  usersFile:     get('usersFile', join(__dirname, 'users.json')),
  cookieMaxAge:  parseInt(get('cookieMaxAge', 2592000000), 10), // 30 days
};

export default config;
