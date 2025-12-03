const webview = document.getElementById('webview');
const urlInput = document.getElementById('url-input');
const recordBtn = document.getElementById('record-btn');
const screenshotBtn = document.getElementById('screenshot-btn');
const viewRecordingsBtn = document.getElementById('view-recordings-btn');
const statusSpan = document.getElementById('status');
const recordingsModal = document.getElementById('recordings-modal');
const recordingViewer = document.getElementById('recording-viewer');
const closeModalBtn = document.getElementById('close-modal');
const closeViewerBtn = document.getElementById('close-viewer');

let isRecording = false;
let errorCount = 0;
let screenshotCount = 0;

// Navigation controls
document.getElementById('back-btn').addEventListener('click', () => {
  if (webview.canGoBack()) webview.goBack();
});

document.getElementById('forward-btn').addEventListener('click', () => {
  if (webview.canGoForward()) webview.goForward();
});

document.getElementById('reload-btn').addEventListener('click', () => {
  webview.reload();
});

document.getElementById('go-btn').addEventListener('click', navigateToUrl);
urlInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') navigateToUrl();
});

function navigateToUrl() {
  let url = urlInput.value.trim();
  if (!url) return;
  
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  
  webview.src = url;
}

// Recording controls
recordBtn.addEventListener('click', async () => {
  if (!isRecording) {
    const result = await window.electronAPI.startRecording();
    if (result.success) {
      isRecording = true;
      recordBtn.textContent = '■ Stop Recording';
      recordBtn.classList.add('recording');
      screenshotBtn.disabled = false;
      statusSpan.textContent = 'Recording...';
      errorCount = 0;
      screenshotCount = 0;
      updateMetrics();
    }
  } else {
    const result = await window.electronAPI.stopRecording();
    if (result.success) {
      isRecording = false;
      recordBtn.textContent = '● Start Recording';
      recordBtn.classList.remove('recording');
      screenshotBtn.disabled = true;
      statusSpan.textContent = `Saved: ${result.filepath}`;
      setTimeout(() => statusSpan.textContent = '', 5000);
    }
  }
});

screenshotBtn.addEventListener('click', async () => {
  if (isRecording) {
    try {
      const url = webview.getURL();
      // Request screenshot capture from main process
      const result = await window.electronAPI.captureScreenshot(url);
      if (result.success) {
        screenshotCount++;
        updateMetrics();
        statusSpan.textContent = 'Screenshot captured';
        setTimeout(() => statusSpan.textContent = 'Recording...', 2000);
      } else {
        console.error('Screenshot failed:', result.error);
        statusSpan.textContent = 'Screenshot failed';
        setTimeout(() => statusSpan.textContent = 'Recording...', 2000);
      }
    } catch (error) {
      console.error('Screenshot failed:', error);
      statusSpan.textContent = 'Screenshot failed';
      setTimeout(() => statusSpan.textContent = 'Recording...', 2000);
    }
  }
});

// Webview event listeners
webview.addEventListener('did-start-loading', () => {
  urlInput.value = webview.getURL();
});

webview.addEventListener('did-finish-load', () => {
  urlInput.value = webview.getURL();
  capturePerformanceMetrics();
});

webview.addEventListener('console-message', (e) => {
  if (e.level === 2 || e.level === 3) { // Error or Warning
    if (isRecording) {
      errorCount++;
      window.electronAPI.logConsoleError({
        level: e.level === 2 ? 'error' : 'warning',
        message: e.message,
        url: webview.getURL(),
        line: e.line,
        sourceId: e.sourceId
      });
      updateMetrics();
    }
  }
});

async function capturePerformanceMetrics() {
  // Add a small delay to ensure page is fully loaded
  setTimeout(async () => {
    try {
      const result = await webview.executeJavaScript(`
        (function() {
          try {
            const navigation = window.performance.getEntriesByType('navigation')[0];
            if (navigation) {
              return {
                loadTime: Math.round(navigation.loadEventEnd - navigation.fetchStart),
                domContentLoaded: Math.round(navigation.domContentLoadedEventEnd - navigation.fetchStart),
                url: window.location.href
              };
            } else {
              // Fallback to timing API
              const perfData = window.performance.timing;
              return {
                loadTime: perfData.loadEventEnd - perfData.navigationStart,
                domContentLoaded: perfData.domContentLoadedEventEnd - perfData.navigationStart,
                url: window.location.href
              };
            }
          } catch (e) {
            return { error: e.message };
          }
        })();
      `);
      
      if (result && !result.error) {
        if (isRecording) {
          window.electronAPI.logPerformance(result);
        }
        
        document.getElementById('load-time').textContent = `${result.loadTime}ms`;
        document.getElementById('dom-loaded').textContent = `${result.domContentLoaded}ms`;
      } else {
        console.error('Performance metrics error:', result?.error);
      }
    } catch (error) {
      console.error('Failed to capture performance metrics:', error);
    }
  }, 500);
}

function updateMetrics() {
  document.getElementById('error-count').textContent = errorCount;
  document.getElementById('screenshot-count').textContent = screenshotCount;
}

// View recordings
viewRecordingsBtn.addEventListener('click', async () => {
  recordingsModal.classList.add('active');
  const recordings = await window.electronAPI.getRecordings();
  displayRecordingsList(recordings);
});

closeModalBtn.addEventListener('click', () => {
  recordingsModal.classList.remove('active');
});

closeViewerBtn.addEventListener('click', () => {
  recordingViewer.classList.remove('active');
});

// Close modals on background click
recordingsModal.addEventListener('click', (e) => {
  if (e.target === recordingsModal) {
    recordingsModal.classList.remove('active');
  }
});

recordingViewer.addEventListener('click', (e) => {
  if (e.target === recordingViewer) {
    recordingViewer.classList.remove('active');
  }
});

function displayRecordingsList(recordings) {
  const listContainer = document.getElementById('recordings-list');
  
  if (recordings.length === 0) {
    listContainer.innerHTML = '<p class="no-data">No recordings found</p>';
    return;
  }
  
  listContainer.innerHTML = recordings.map(rec => {
    const date = new Date(rec.startTime);
    const duration = rec.endTime ? 
      Math.round((new Date(rec.endTime) - new Date(rec.startTime)) / 1000) : 0;
    
    return `
      <div class="recording-item" data-filepath="${rec.filepath}">
        <h3>${rec.filename}</h3>
        <p>Started: ${date.toLocaleString()}</p>
        <div class="recording-stats">
          <span class="stat">📷 ${rec.screenshots} screenshots</span>
          <span class="stat">❌ ${rec.errors} errors</span>
          <span class="stat">📊 ${rec.metrics} metrics</span>
          <span class="stat">⏱️ ${duration}s</span>
        </div>
      </div>
    `;
  }).join('');
  
  // Add click handlers
  document.querySelectorAll('.recording-item').forEach(item => {
    item.addEventListener('click', async () => {
      const filepath = item.dataset.filepath;
      const recording = await window.electronAPI.loadRecording(filepath);
      displayRecordingViewer(recording);
    });
  });
}

function displayRecordingViewer(recording) {
  recordingsModal.classList.remove('active');
  recordingViewer.classList.add('active');
  
  const viewerContent = document.getElementById('viewer-content');
  const date = new Date(recording.startTime);
  const duration = recording.endTime ? 
    Math.round((new Date(recording.endTime) - new Date(recording.startTime)) / 1000) : 0;
  
  let html = `
    <div class="viewer-section">
      <h3>Session Info</h3>
      <p><strong>Started:</strong> ${date.toLocaleString()}</p>
      <p><strong>Duration:</strong> ${duration} seconds</p>
      <p><strong>Screenshots:</strong> ${recording.screenshots.length}</p>
      <p><strong>Console Errors:</strong> ${recording.consoleErrors.length}</p>
      <p><strong>Performance Metrics:</strong> ${recording.performanceMetrics.length}</p>
    </div>
  `;
  
  // Screenshots
  if (recording.screenshots.length > 0) {
    html += `
      <div class="viewer-section">
        <h3>Screenshots</h3>
        <div class="screenshot-grid">
          ${recording.screenshots.map((shot, idx) => `
            <div class="screenshot-item">
              <img src="${shot.image}" alt="Screenshot ${idx + 1}">
              <div class="screenshot-info">
                <p class="url">${shot.url}</p>
                <p>${new Date(shot.timestamp).toLocaleTimeString()}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
  
  // Console Errors
  if (recording.consoleErrors.length > 0) {
    html += `
      <div class="viewer-section">
        <h3>Console Errors</h3>
        ${recording.consoleErrors.map(error => `
          <div class="error-item">
            <div class="error-message">${error.message}</div>
            <div class="error-details">
              <p><strong>URL:</strong> ${error.url}</p>
              <p><strong>Time:</strong> ${new Date(error.timestamp).toLocaleTimeString()}</p>
              ${error.line ? `<p><strong>Line:</strong> ${error.line}</p>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }
  
  // Performance Metrics
  if (recording.performanceMetrics.length > 0) {
    html += `
      <div class="viewer-section">
        <h3>Performance Metrics</h3>
        ${recording.performanceMetrics.map(metric => `
          <div class="metric-item">
            <div class="metric-details">
              <p><strong>URL:</strong> ${metric.url}</p>
              <p><strong>Load Time:</strong> ${metric.loadTime}ms</p>
              <p><strong>DOM Content Loaded:</strong> ${metric.domContentLoaded}ms</p>
              <p><strong>Time:</strong> ${new Date(metric.timestamp).toLocaleTimeString()}</p>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }
  
  viewerContent.innerHTML = html;
}

// Initialize
window.electronAPI.getRecordingStatus().then(status => {
  isRecording = status.isRecording;
});
