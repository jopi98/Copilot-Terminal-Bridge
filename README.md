# Copilot-Terminal-Bridge

Bridge server enabling GitHub Copilot to interact with terminal sessions while you watch in real-time. Watch Copilot run, debug, and navigate terminal applications as if you were pair programming.

[![Node.js](https://img.shields.io/badge/node-%3E%3D16.0.0-brightgreen)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- **Auto-opening terminal windows** - Windows Terminal opens automatically with each session
- **Accurate screen reading** - Uses xterm terminal emulator to track exact screen state
- **Real-time viewing** - Watch everything Copilot does as it happens
- **Color-coded annotations** - Copilot's comments shown in gray (e.g., `# [Copilot: Running tests...]`)
- **Full-screen app support** - Works with interactive CLIs like vim, Copilot CLI, and TUIs

## Architecture

```
You (Windows Terminal) ──► WebSocket ──┐
                                        │
                                        ▼
                                  Bridge Server
                                  ├─ node-pty (PTY)
                                  └─ xterm-headless (screen state)
                                        ▲
                                        │
Copilot ──────────────────► HTTP API ──┘
```

## Quick Start

```bash
npm install
npm start
```

Server starts on:
- **HTTP API:** http://localhost:3000
- **WebSocket:** ws://localhost:3001

## Usage

### For Copilot

```powershell
# Load functions
. .\copilot-client.ps1

# Create session (Windows Terminal opens automatically)
$session = New-TerminalSession
$sid = $session.id

# Send command with annotation
Send-TerminalCommand -SessionId $sid -Command "dir" -Annotate

# Read screen
Show-TerminalScreen -SessionId $sid

# Send input (use [char]0x0D for Enter)
$body = @{ data = "echo Hello$([char]0x0D)" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/session/$sid/write" -Method Post -Body $body -ContentType "application/json"
```

### For You (Viewing)

Windows Terminal opens automatically when Copilot creates a session. If you need to reconnect:

```bash
node terminal-client.js <session-id>
```

## API Reference

### HTTP API (Port 3000)

**Create Session**
```http
POST /session/create
{"shell": "powershell.exe", "cols": 120, "rows": 30, "autoOpen": true}
→ {"success": true, "session": {"id": "...", "cols": 120, "rows": 30}}
```

**Get Screen**
```http
GET /session/:id/screen
→ {"success": true, "screen": "...", "lines": [...], "cursorX": 0, "cursorY": 0}
```

**Write to Session**
```http
POST /session/:id/write
{"data": "echo Hello\r", "colorize": "gray"}
```

**List/Delete Sessions**
```http
GET /sessions
DELETE /session/:id
POST /session/:id/resize {"cols": 120, "rows": 30}
```

### WebSocket (Port 3001)

1. Connect to `ws://localhost:3001`
2. Send `ATTACH:<session-id>`
3. Receive real-time output
4. Send input to forward to PTY

## Example: Copilot Debugging an App

```powershell
. .\copilot-client.ps1
$s = New-TerminalSession  # Window opens automatically

# Run the app
Send-TerminalCommand -SessionId $s.id -Command "python app.py" -Annotate
Start-Sleep -Seconds 2

# Read what happened
$screen = Get-TerminalScreen -SessionId $s.id

# Respond to prompts
if ($screen.screen -match "Continue\? \(y/n\)") {
    $body = @{ data = [char]0x0D } | ConvertTo-Json  # Press Enter
    Invoke-RestMethod -Uri "http://localhost:3000/session/$($s.id)/write" -Method Post -Body $body -ContentType "application/json"
}
```

## Important Notes

**Sending Enter Key:** Must use `[char]0x0D` directly in PowerShell:
```powershell
$body = @{ data = [char]0x0D } | ConvertTo-Json
```
Not `"...\r"` or `` "`r" `` - those don't work correctly.

**Screen Reading:** Uses `@xterm/headless` with `allowProposedApi: true` to accurately track terminal state including full-screen apps.

**Windows Build Tools:** node-pty requires Visual Studio Build Tools on Windows for compilation.
