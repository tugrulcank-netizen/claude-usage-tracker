// Claude Usage Tracker - Content Script
// Runs on claude.ai/settings* pages
// Scrapes usage percentages and extra spend from the DOM

(function () {
  'use strict';

  const SCRAPE_INTERVAL = 30000; // Re-scrape every 30s while page is open
  const MIN_SAVE_INTERVAL = 300000; // Only save a new snapshot every 5 min

  function scrapeUsage() {
    const data = {
      timestamp: new Date().toISOString(),
      session: null,
      weeklyAll: null,
      weeklySonnet: null,
      extraSpent: null,
      extraPercent: null,
      extraLimit: null,
      sessionResetMin: null,
      weeklyResetDay: null,
    };

    // Get all text content and find usage values
    // Strategy: find elements containing "% used" and nearby labels
    const allElements = document.querySelectorAll('*');

    for (const el of allElements) {
      const text = el.textContent.trim();

      // Match "X% used" patterns
      if (text.match(/^\d+%\s*used$/) && el.children.length === 0) {
        const pct = parseInt(text);
        // Walk up to find the label
        const parent = el.closest('[class]')?.parentElement;
        const parentText = parent?.textContent || '';

        if (parentText.includes('Current session')) {
          data.session = pct;
          // Try to get reset time
          const resetMatch = parentText.match(/Resets in (\d+)\s*hr\s*(\d+)\s*min/);
          if (resetMatch) {
            data.sessionResetMin = parseInt(resetMatch[1]) * 60 + parseInt(resetMatch[2]);
          }
        } else if (parentText.includes('Sonnet only')) {
          data.weeklySonnet = pct;
        } else if (parentText.includes('All models')) {
          data.weeklyAll = pct;
          const resetMatch = parentText.match(/Resets\s+(\w+)/);
          if (resetMatch) data.weeklyResetDay = resetMatch[1];
        }
      }

      // Match "$X.XX spent"
      if (text.match(/^\$[\d.]+\s*spent$/) && el.children.length === 0) {
        const match = text.match(/\$([\d.]+)/);
        if (match) data.extraSpent = parseFloat(match[1]);
      }

      // Match extra usage percentage
      if (text.match(/^\d+%\s*used$/) && el.children.length === 0) {
        const parent = el.closest('[class]')?.parentElement;
        const parentText = parent?.textContent || '';
        if (parentText.includes('spent') && parentText.includes('Resets')) {
          data.extraPercent = parseInt(text);
        }
      }

      // Match monthly spend limit
      if (text.match(/^\$\d+$/) && el.children.length === 0) {
        const parent = el.closest('[class]')?.parentElement;
        const parentText = parent?.textContent || '';
        if (parentText.includes('Monthly spend limit')) {
          data.extraLimit = parseInt(text.replace('$', ''));
        }
      }
    }

    return data;
  }

  // Alternative scraper using a more robust text-walking approach
  function scrapeUsageV2() {
    const data = {
      timestamp: new Date().toISOString(),
      session: null,
      weeklyAll: null,
      weeklySonnet: null,
      extraSpent: null,
      extraPercent: null,
      extraLimit: null,
    };

    const bodyText = document.body.innerText;

    // Current session
    const sessionMatch = bodyText.match(/Current session[\s\S]*?(\d+)%\s*used/);
    if (sessionMatch) data.session = parseInt(sessionMatch[1]);

    // Weekly - All models
    const weeklyAllMatch = bodyText.match(/All models[\s\S]*?(\d+)%\s*used/);
    if (weeklyAllMatch) data.weeklyAll = parseInt(weeklyAllMatch[1]);

    // Weekly - Sonnet only
    const sonnetMatch = bodyText.match(/Sonnet only[\s\S]*?(\d+)%\s*used/);
    if (sonnetMatch) data.weeklySonnet = parseInt(sonnetMatch[1]);

    // Extra usage spent
    const extraSpentMatch = bodyText.match(/\$([\d.]+)\s*spent/);
    if (extraSpentMatch) data.extraSpent = parseFloat(extraSpentMatch[1]);

    // Extra usage percentage
    const extraSection = bodyText.match(/\$[\d.]+\s*spent[\s\S]*?(\d+)%\s*used/);
    if (extraSection) data.extraPercent = parseInt(extraSection[1]);

    // Monthly spend limit
    const limitMatch = bodyText.match(/\$(\d+)\s*(?:\(i\))?\s*\n?\s*Monthly spend limit/);
    if (limitMatch) data.extraLimit = parseInt(limitMatch[1]);

    return data;
  }

  function hasUsefulData(data) {
    return data.session !== null || data.weeklyAll !== null || data.extraSpent !== null;
  }

  async function saveSnapshot() {
    // Try both scrapers, prefer V2 (more robust)
    let data = scrapeUsageV2();
    if (!hasUsefulData(data)) {
      data = scrapeUsage();
    }

    if (!hasUsefulData(data)) {
      console.log('[Claude Tracker] No usage data found on page');
      return;
    }

    // Check minimum save interval
    const result = await chrome.storage.local.get('snapshots');
    const snapshots = result.snapshots || [];

    if (snapshots.length > 0) {
      const lastTime = new Date(snapshots[snapshots.length - 1].timestamp).getTime();
      const now = new Date(data.timestamp).getTime();
      if (now - lastTime < MIN_SAVE_INTERVAL) {
        // Too soon, but update the latest entry if values changed
        const last = snapshots[snapshots.length - 1];
        if (JSON.stringify({ ...last, timestamp: '' }) !== JSON.stringify({ ...data, timestamp: '' })) {
          snapshots[snapshots.length - 1] = data;
          await chrome.storage.local.set({ snapshots });
          console.log('[Claude Tracker] Updated latest snapshot (values changed)');
        }
        return;
      }
    }

    // Keep last 2000 snapshots (~7 days at every 5 min)
    snapshots.push(data);
    if (snapshots.length > 2000) snapshots.splice(0, snapshots.length - 2000);

    await chrome.storage.local.set({ snapshots });
    console.log('[Claude Tracker] Saved snapshot:', data);

    // Notify background for badge update and possible tab close
    chrome.runtime.sendMessage({ type: 'snapshot', data, tabId: null });
  }

  // Check if this tab was auto-opened by the background script
  async function checkIfAutoOpened() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'isAutoTab' }, (response) => {
        resolve(response?.isAuto === true);
      });
    });
  }

  // Wait for page to fully render (SPAs need time)
  function waitForContent(maxWait = 10000) {
    return new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        const text = document.body.innerText;
        if (text.includes('% used') || Date.now() - start > maxWait) {
          resolve();
        } else {
          setTimeout(check, 500);
        }
      };
      check();
    });
  }

  // Main
  async function init() {
    await waitForContent();
    await saveSnapshot();

    // If this tab was auto-opened by background for scheduled scrape,
    // notify background to close it after a short delay
    const isAuto = await checkIfAutoOpened();
    if (isAuto) {
      console.log('[Claude Tracker] Auto-scrape complete, requesting tab close');
      // Wait a moment to ensure storage write completes
      setTimeout(() => {
        chrome.runtime.sendMessage({ type: 'autoScrapeComplete' });
      }, 2000);
      return; // Don't set up interval for auto tabs
    }

    // For manually opened tabs, re-scrape periodically
    setInterval(saveSnapshot, SCRAPE_INTERVAL);
  }

  // Handle SPA navigation (claude.ai is a SPA)
  let lastUrl = location.href;
  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      if (location.href.includes('/settings')) {
        setTimeout(init, 2000);
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  init();
})();
