# 🦉 Owl - Application Performance Monitor

**Giving everyone visibility into the performance of internal applications.**

Owl is a browser application built with Electron for QA testing, featuring recording capabilities with screenshots, console error tracking, and performance metrics. Like an owl watching over the night, Owl keeps a vigilant eye on your application's performance.

## Features

### End User Role (Current)
- Web navigation with back/forward/reload controls
- Start/Stop recording sessions
- Automatic console error capture during recording
- Performance metrics tracking (load time, DOM content loaded)
- Manual screenshot capture
- Recording export to JSON format

### Future Roles
- QA: Additional testing tools and annotations
- Product Owner: Review and reporting features
- Engineer: Debug tools and advanced metrics

## Installation

```bash
npm install
```

## Usage

```bash
npm start
```

## Recording Data

Recordings are saved to your user data directory:
- Windows: `%APPDATA%/owl/recordings/`
- macOS: `~/Library/Application Support/owl/recordings/`
- Linux: `~/.config/owl/recordings/`

Each recording includes:
- Screenshots with timestamps and URLs
- Console errors with details
- Performance metrics for each page load
- Session start/end times

## Project Structure

- `main.js` - Main Electron process
- `preload.js` - Secure IPC bridge
- `renderer.js` - UI logic
- `index.html` - Main interface
- `styles.css` - Styling
