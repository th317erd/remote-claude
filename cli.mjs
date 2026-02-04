'use strict';

import { createInterface } from 'readline';
import { addUser } from './auth.mjs';

function question(rl, prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function addUserInteractive() {
  let rl = createInterface({
    input:  process.stdin,
    output: process.stdout,
  });

  let username = await question(rl, 'Username: ');
  let password = await question(rl, 'Password: ');

  rl.close();

  if (!username || !password) {
    console.error('Username and password are required');
    process.exit(1);
  }

  try {
    await addUser(username.trim(), password);
    console.log(`User "${username.trim()}" added successfully`);
  } catch (error) {
    console.error('Failed to add user:', error.message);
    process.exit(1);
  }
}

async function addUserWithPrompt(username) {
  let rl = createInterface({
    input:  process.stdin,
    output: process.stdout,
  });

  // Disable echo for password input
  process.stdout.write('Password: ');
  process.stdin.setRawMode(true);

  let password = '';

  await new Promise((resolve) => {
    process.stdin.on('data', (char) => {
      char = char.toString();

      if (char === '\n' || char === '\r' || char === '\u0004') {
        process.stdin.setRawMode(false);
        process.stdout.write('\n');
        resolve();
      } else if (char === '\u007F' || char === '\b') {
        // Backspace
        if (password.length > 0)
          password = password.slice(0, -1);
      } else if (char === '\u0003') {
        // Ctrl+C
        process.exit(1);
      } else {
        password += char;
      }
    });
  });

  rl.close();

  if (!password) {
    console.error('Password is required');
    process.exit(1);
  }

  try {
    await addUser(username, password);
    console.log(`User "${username}" added successfully`);
  } catch (error) {
    console.error('Failed to add user:', error.message);
    process.exit(1);
  }
}

let command  = process.argv[2];
let username = process.argv[3];

if (command === 'add-user') {
  if (username)
    addUserWithPrompt(username);
  else
    addUserInteractive();
} else {
  console.log('Usage:');
  console.log('  node cli.mjs add-user              Interactive (prompts for both)');
  console.log('  node cli.mjs add-user <username>   Prompts for password only');
  process.exit(1);
}
