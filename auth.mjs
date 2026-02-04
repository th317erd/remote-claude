'use strict';

import { scrypt, randomBytes, timingSafeEqual } from 'crypto';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { promisify } from 'util';
import config from './config.mjs';

const scryptAsync = promisify(scrypt);

const SALT_LENGTH = 32;
const KEY_LENGTH  = 64;

export async function hashPassword(password) {
  let salt       = randomBytes(SALT_LENGTH).toString('hex');
  let derivedKey = await scryptAsync(password, salt, KEY_LENGTH);

  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  let [salt, hash] = storedHash.split(':');

  if (!salt || !hash)
    return false;

  let derivedKey    = await scryptAsync(password, salt, KEY_LENGTH);
  let storedKeyBuf  = Buffer.from(hash, 'hex');
  let derivedKeyBuf = Buffer.from(derivedKey);

  if (storedKeyBuf.length !== derivedKeyBuf.length)
    return false;

  return timingSafeEqual(storedKeyBuf, derivedKeyBuf);
}

export function loadUsers() {
  if (!existsSync(config.usersFile))
    return {};

  try {
    return JSON.parse(readFileSync(config.usersFile, 'utf8'));
  } catch (error) {
    console.error('Failed to load users file:', error.message);
    return {};
  }
}

export function saveUsers(users) {
  writeFileSync(config.usersFile, JSON.stringify(users, null, 2), 'utf8');
}

export async function addUser(username, password) {
  let users = loadUsers();

  if (users[username])
    throw new Error(`User "${username}" already exists`);

  users[username] = {
    passwordHash: await hashPassword(password),
    createdAt:    new Date().toISOString(),
  };

  saveUsers(users);

  return true;
}

export async function authenticateUser(username, password) {
  let users = loadUsers();
  let user  = users[username];

  if (!user)
    return false;

  return verifyPassword(password, user.passwordHash);
}

export function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated)
    return next();

  if (req.xhr || req.headers.accept?.includes('application/json'))
    return res.status(401).json({ error: 'Unauthorized' });

  return res.redirect('/claude/login');
}

export default {
  hashPassword,
  verifyPassword,
  loadUsers,
  saveUsers,
  addUser,
  authenticateUser,
  requireAuth,
};
