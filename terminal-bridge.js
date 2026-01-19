const pty = require('node-pty');
const express = require('express');
const WebSocket = require('ws');
const os = require('os');
const { spawn } = require('child_process');
const { Terminal } = require('@xterm/headless');

const app = express();
app.use(express.json());

// Store active PTY sessions
const sessions = new Map();

// ANSI color codes for Copilot messages
const COLORS = {
  GRAY: '\x1b[90m',
  CYAN: '\x1b[36m',
  YELLOW: '\x1b[33m',
  GREEN: '\x1b[32m',
  RED: '\x1b[91m',
  RESET: '\x1b[0m'
};

// ============== PTY Session Management ==============

function createSession(shell = null, cols = 120, rows = 30) {
  const id = Date.now().toString();
  
  // Determine shell
  if (!shell) {
    shell = os.platform() === 'win32' ? 'powershell.exe' : 'bash';
  }
  
  const ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: cols,
    rows: rows,
    cwd: process.cwd(),
    env: process.env
  });

  // Create xterm terminal emulator to track screen state
  const terminal = new Terminal({ 
    cols, 
    rows,
    allowProposedApi: true  // Required to access buffer API
  });
  
  ptyProcess.onData((data) => {
    // Write data to terminal emulator to update screen state
    terminal.write(data);
    
    // Broadcast to all connected WebSocket clients
    const wsClients = sessions.get(id)?.wsClients || [];
    wsClients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  });

  ptyProcess.onExit(() => {
    console.log(`[Session ${id}] PTY exited`);
    sessions.delete(id);
  });

  sessions.set(id, {
    pty: ptyProcess,
    terminal: terminal,
    wsClients: [],
    cols,
    rows
  });

  console.log(`[Session ${id}] Created with shell: ${shell}`);
  return { id, cols, rows };
}

function getSession(id) {
  return sessions.get(id);
}

// ============== HTTP API (for Copilot) ==============

// Create new session
app.post('/session/create', (req, res) => {
  const { shell, cols, rows, autoOpen } = req.body;
  try {
    const session = createSession(shell, cols, rows);
    
    // Auto-open Windows Terminal if requested
    if (autoOpen !== false) {  // Default to true
      const clientPath = require('path').join(__dirname, 'terminal-client.js');
      
      if (os.platform() === 'win32') {
        // Try Windows Terminal first, fallback to PowerShell
        try {
          spawn('wt.exe', [
            '-w', '0',  // Use existing window
            'new-tab',
            '--title', `Terminal Bridge - ${session.id}`,
            'node', clientPath, session.id
          ], { detached: true, stdio: 'ignore' });
          console.log(`[Session ${session.id}] Opened in Windows Terminal`);
        } catch (err) {
          // Fallback: open in new PowerShell window
          spawn('powershell.exe', [
            '-NoExit',
            '-Command',
            `& { Write-Host 'Terminal Bridge Session: ${session.id}' -ForegroundColor Cyan; node '${clientPath}' ${session.id} }`
          ], { detached: true, stdio: 'ignore' });
          console.log(`[Session ${session.id}] Opened in PowerShell`);
        }
      } else {
        // Linux/Mac: try common terminal emulators
        const terminals = [
          ['x-terminal-emulator', ['-e', 'node', clientPath, session.id]],
          ['gnome-terminal', ['--', 'node', clientPath, session.id]],
          ['xterm', ['-e', 'node', clientPath, session.id]]
        ];
        
        for (const [term, args] of terminals) {
          try {
            spawn(term, args, { detached: true, stdio: 'ignore' });
            console.log(`[Session ${session.id}] Opened in ${term}`);
            break;
          } catch (err) {
            continue;
          }
        }
      }
    }
    
    res.json({ success: true, session });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// List active sessions
app.get('/sessions', (req, res) => {
  const sessionList = Array.from(sessions.keys()).map(id => ({
    id,
    cols: sessions.get(id).cols,
    rows: sessions.get(id).rows
  }));
  res.json({ success: true, sessions: sessionList });
});

// Write to session
app.post('/session/:id/write', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ success: false, error: 'Session not found' });
  }

  const { data, colorize } = req.body;
  let output = data;

  // Optional: Add color wrapping for Copilot messages
  if (colorize) {
    output = `${COLORS[colorize.toUpperCase()] || COLORS.GRAY}${data}${COLORS.RESET}`;
  }

  session.pty.write(output);
  res.json({ success: true });
});

// Get screen content
app.get('/session/:id/screen', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ success: false, error: 'Session not found' });
  }

  // Get actual screen content from terminal emulator
  // Try alternate buffer first (used by full-screen apps like vim, less, copilot)
  let buffer = session.terminal.buffer.active;
  const bufferType = session.terminal.buffer.active === session.terminal.buffer.alternate ? 'alternate' : 'normal';
  
  const lines = [];
  
  for (let i = 0; i < session.rows; i++) {
    const line = buffer.getLine(i);
    if (line) {
      // translateToString without trim, then strip ANSI manually
      let lineStr = line.translateToString(false);
      // Strip ANSI escape codes
      lineStr = lineStr.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').replace(/\x1b\][0-9];.*?\x07/g, '');
      lines.push(lineStr.trimEnd());
    } else {
      lines.push('');
    }
  }

  res.json({
    success: true,
    screen: lines.join('\n'),
    lines: lines,
    rows: session.rows,
    cols: session.cols,
    bufferType: bufferType,
    cursorX: buffer.cursorX,
    cursorY: buffer.cursorY
  });
});

// Resize terminal
app.post('/session/:id/resize', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ success: false, error: 'Session not found' });
  }

  const { cols, rows } = req.body;
  session.pty.resize(cols, rows);
  session.terminal.resize(cols, rows);
  session.cols = cols;
  session.rows = rows;

  res.json({ success: true });
});

// Kill session
app.delete('/session/:id', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ success: false, error: 'Session not found' });
  }

  session.pty.kill();
  sessions.delete(req.params.id);
  res.json({ success: true });
});

// ============== WebSocket Server (for Windows Terminal) ==============

const wss = new WebSocket.Server({ port: 3001 });

wss.on('connection', (ws, req) => {
  console.log('[WebSocket] Client connected');

  // Expect client to send session ID as first message
  let attachedSession = null;

  ws.on('message', (message) => {
    const msg = message.toString();

    // Handle session attachment
    if (msg.startsWith('ATTACH:')) {
      const sessionId = msg.substring(7);
      const session = getSession(sessionId);

      if (session) {
        attachedSession = sessionId;
        session.wsClients.push(ws);
        console.log(`[WebSocket] Attached to session ${sessionId}`);

        // Send current screen content from terminal emulator
        const buffer = session.terminal.buffer.active;
        const lines = [];
        for (let i = 0; i < session.rows; i++) {
          const line = buffer.getLine(i);
          if (line) {
            lines.push(line.translateToString(true));
          }
        }
        ws.send(lines.join('\r\n'));
      } else {
        ws.send(`${COLORS.RED}[Error] Session ${sessionId} not found${COLORS.RESET}\r\n`);
      }
    } else if (attachedSession) {
      // Forward input to PTY
      const session = getSession(attachedSession);
      if (session) {
        session.pty.write(msg);
      }
    }
  });

  ws.on('close', () => {
    console.log('[WebSocket] Client disconnected');
    if (attachedSession) {
      const session = getSession(attachedSession);
      if (session) {
        session.wsClients = session.wsClients.filter(client => client !== ws);
      }
    }
  });
});

// ============== Start Servers ==============

const HTTP_PORT = 3000;
app.listen(HTTP_PORT, () => {
  console.log(`╔════════════════════════════════════════════════╗`);
  console.log(`║  Terminal Bridge Server Running                ║`);
  console.log(`╠════════════════════════════════════════════════╣`);
  console.log(`║  HTTP API (Copilot):  http://localhost:${HTTP_PORT}  ║`);
  console.log(`║  WebSocket (User):    ws://localhost:3001      ║`);
  console.log(`╚════════════════════════════════════════════════╝`);
});

console.log('[WebSocket] Server listening on port 3001');
