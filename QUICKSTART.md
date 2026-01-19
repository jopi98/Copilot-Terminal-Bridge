# Copilot-Terminal-Bridge - Quick Start

## Setup

```bash
cd terminal-bridge
npm install
npm start
```

Server runs on http://localhost:3000 (HTTP) and ws://localhost:3001 (WebSocket).

## Test It

```powershell
# Load Copilot functions
. .\copilot-client.ps1

# Create session - Windows Terminal opens automatically!
$session = New-TerminalSession
$sid = $session.id

# Send a command
Send-TerminalCommand -SessionId $sid -Command "dir" -Annotate

# Wait and read result
Start-Sleep -Seconds 2
Show-TerminalScreen -SessionId $sid
```

## Key Features

### Auto-Opening Windows
Creates session → Windows Terminal opens instantly → Watch Copilot work

### Accurate Screen Reading
Uses xterm-headless to track exact terminal state, including Copilot CLI and other TUIs
### Color-Coded Annotations
Copilot's comments appear in gray: `# [Copilot: Running command...]`

### Proper Input Handling
**Important:** Send Enter key correctly:
```powershell
$body = @{ data = [char]0x0D } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/session/$sid/write" -Method Post -Body $body -ContentType "application/json"
```

## Example: Running Copilot CLI

```powershell
. .\copilot-client.ps1

# Create session
$s = New-TerminalSession
$sid = $s.id

# Launch Copilot CLI
$body = @{ data = "copilot$([char]0x0D)" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/session/$sid/write" -Method Post -Body $body -ContentType "application/json"
Start-Sleep -Seconds 5

# Send question
$body = @{ data = "list files in this directory$([char]0x0D)" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/session/$sid/write" -Method Post -Body $body -ContentType "application/json"
Start-Sleep -Seconds 5

# Read response
Show-TerminalScreen -SessionId $sid
```

## Files

- `terminal-bridge.js` - Server (node-pty + xterm-headless + express + websocket)
- `copilot-client.ps1` - PowerShell helper functions
- `terminal-client.js` - Manual connection client
- `demo.ps1` - Demo workflow
- `README.md` - Full API documentation
