// Simple WebSocket client to connect Windows Terminal to a PTY session
// Usage: node terminal-client.js <session-id>

const WebSocket = require('ws');
const readline = require('readline');

const sessionId = process.argv[2];

if (!sessionId) {
  console.error('Usage: node terminal-client.js <session-id>');
  process.exit(1);
}

const ws = new WebSocket('ws://localhost:3001');

ws.on('open', () => {
  console.log(`\x1b[36m[Connected to session ${sessionId}]\x1b[0m`);
  ws.send(`ATTACH:${sessionId}`);
  
  // Set up stdin in raw mode
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
  }
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  
  // Forward stdin to WebSocket
  process.stdin.on('data', (key) => {
    // Ctrl+C to exit
    if (key === '\u0003') {
      process.exit();
    }
    ws.send(key);
  });
});

ws.on('message', (data) => {
  process.stdout.write(data.toString());
});

ws.on('close', () => {
  console.log('\x1b[31m[Disconnected]\x1b[0m');
  process.exit();
});

ws.on('error', (error) => {
  console.error('\x1b[31m[WebSocket Error]\x1b[0m', error.message);
  process.exit(1);
});

// Cleanup on exit
process.on('SIGINT', () => {
  ws.close();
  process.exit();
});
