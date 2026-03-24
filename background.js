// Claude Usage Tracker - Background Service Worker
// Handles: scheduled auto-scrape, badge updates, tab management

let autoTabId = null; // Track the tab we opened for auto-scrape

// --- Alarm: auto-scrape every 6 hours ---
chrome.runtime.onInstalled.addListener(() => {
  // Fire every hour - good balance for tracking session + weekly usage
  chrome.alarms.create('autoScrape', { periodInMinutes: 60 });
  console.log('[Claude Tracker] Alarm set: every 1 hour');

  // Also do an initial scrape 2 minutes after install
  chrome.alarms.create('initialScrape', { delayInMinutes: 2 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'autoScrape' || alarm.name === 'initialScrape') {
    doAutoScrape();
  }
});

async function doAutoScrape() {
  // Don't open a new tab if one is already in progress
  if (autoTabId !== null) {
    console.log('[Claude Tracker] Auto-scrape already in progress');
    return;
  }

  // Check if the user already has a settings tab open
  const existingTabs = await chrome.tabs.query({ url: 'https://claude.ai/settings*' });
  if (existingTabs.length > 0) {
    console.log('[Claude Tracker] Settings page already open, skipping auto-scrape');
    return;
  }

  console.log('[Claude Tracker] Starting auto-scrape...');

  try {
    // Open settings page in a background tab (not active)
    const tab = await chrome.tabs.create({
      url: 'https://claude.ai/settings',
      active: false, // Don't steal focus
    });
    autoTabId = tab.id;

    // Safety timeout: close tab after 30 seconds no matter what
    setTimeout(() => {
      closeAutoTab();
    }, 30000);

  } catch (err) {
    console.error('[Claude Tracker] Failed to open auto-scrape tab:', err);
    autoTabId = null;
  }
}

function closeAutoTab() {
  if (autoTabId !== null) {
    chrome.tabs.remove(autoTabId).catch(() => {});
    console.log('[Claude Tracker] Closed auto-scrape tab:', autoTabId);
    autoTabId = null;
  }
}

// --- Message handling ---
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'snapshot' && msg.data) {
    updateBadge(msg.data);
  }

  if (msg.type === 'isAutoTab') {
    // Content script asks if it was auto-opened
    const isAuto = sender.tab?.id === autoTabId;
    sendResponse({ isAuto });
    return true;
  }

  if (msg.type === 'autoScrapeComplete') {
    // Content script finished, close the tab
    console.log('[Claude Tracker] Auto-scrape complete, closing tab');
    closeAutoTab();
  }

  if (msg.type === 'triggerScrape') {
    // Manual trigger from popup
    doAutoScrape();
  }
});

// Close tracking if auto tab is closed manually
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === autoTabId) {
    autoTabId = null;
  }
});

// --- Badge ---
function updateBadge(data) {
  const pct = data.weeklyAll;
  if (pct === null || pct === undefined) {
    chrome.action.setBadgeText({ text: '' });
    return;
  }
  chrome.action.setBadgeText({ text: pct + '%' });

  if (pct >= 80) {
    chrome.action.setBadgeBackgroundColor({ color: '#ef4444' });
  } else if (pct >= 50) {
    chrome.action.setBadgeBackgroundColor({ color: '#f59e0b' });
  } else {
    chrome.action.setBadgeBackgroundColor({ color: '#10b981' });
  }
}

// --- Startup: restore badge from last snapshot ---
chrome.runtime.onStartup?.addListener(async () => {
  const result = await chrome.storage.local.get('snapshots');
  const snapshots = result.snapshots || [];
  if (snapshots.length > 0) {
    updateBadge(snapshots[snapshots.length - 1]);
  }
});
