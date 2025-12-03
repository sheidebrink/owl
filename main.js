const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let isRecording = false;
let recordingData = {
    screenshots: [],
    consoleErrors: [],
    performanceMetrics: [],
    startTime: null,
    endTime: null
};

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        title: 'Owl - Application Performance Monitor',
        icon: path.join(__dirname, 'icon.svg'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            webviewTag: true
        }
    });

    mainWindow.loadFile('index.html');
}

// Handle recording start
ipcMain.handle('start-recording', async () => {
    isRecording = true;
    recordingData = {
        screenshots: [],
        consoleErrors: [],
        performanceMetrics: [],
        startTime: new Date().toISOString(),
        endTime: null
    };
    return { success: true, message: 'Recording started' };
});

// Handle recording stop
ipcMain.handle('stop-recording', async () => {
    isRecording = false;
    recordingData.endTime = new Date().toISOString();

    // Save recording to file
    const recordingsDir = path.join(app.getPath('userData'), 'recordings');
    if (!fs.existsSync(recordingsDir)) {
        fs.mkdirSync(recordingsDir, { recursive: true });
    }

    const filename = `recording_${Date.now()}.json`;
    const filepath = path.join(recordingsDir, filename);
    fs.writeFileSync(filepath, JSON.stringify(recordingData, null, 2));

    return {
        success: true,
        message: 'Recording stopped and saved',
        filepath,
        data: recordingData
    };
});

// Handle screenshot capture
ipcMain.handle('capture-screenshot', async (event, url) => {
    if (!isRecording) return { success: false, error: 'Not recording' };

    try {
        // Get the webview from the main window
        const webContents = mainWindow.webContents;

        // Capture the entire window (includes webview)
        const screenshot = await webContents.capturePage();

        const screenshotData = {
            timestamp: new Date().toISOString(),
            url: url,
            image: screenshot.toDataURL()
        };
        recordingData.screenshots.push(screenshotData);
        return { success: true };
    } catch (error) {
        console.error('Screenshot error:', error);
        return { success: false, error: error.message };
    }
});

// Handle console error logging
ipcMain.on('log-console-error', (event, error) => {
    if (isRecording) {
        recordingData.consoleErrors.push({
            timestamp: new Date().toISOString(),
            ...error
        });
    }
});

// Handle performance metrics
ipcMain.on('log-performance', (event, metrics) => {
    if (isRecording) {
        recordingData.performanceMetrics.push({
            timestamp: new Date().toISOString(),
            ...metrics
        });
    }
});

// Get recording status
ipcMain.handle('get-recording-status', () => {
    return { isRecording };
});

// Get list of recordings
ipcMain.handle('get-recordings', async () => {
    const recordingsDir = path.join(app.getPath('userData'), 'recordings');

    if (!fs.existsSync(recordingsDir)) {
        return [];
    }

    const files = fs
        .readdirSync(recordingsDir)
        .filter((file) => file.endsWith('.json'))
        .map((file) => {
            const filepath = path.join(recordingsDir, file);
            const content = JSON.parse(fs.readFileSync(filepath, 'utf8'));
            return {
                filename: file,
                filepath: filepath,
                startTime: content.startTime,
                endTime: content.endTime,
                screenshots: content.screenshots.length,
                errors: content.consoleErrors.length,
                metrics: content.performanceMetrics.length
            };
        })
        .sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

    return files;
});

// Load a specific recording
ipcMain.handle('load-recording', async (event, filepath) => {
    try {
        const content = fs.readFileSync(filepath, 'utf8');
        return JSON.parse(content);
    } catch (error) {
        return { error: error.message };
    }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
