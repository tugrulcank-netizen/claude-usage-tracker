const $ = s => document.getElementById(s);
const content = $('content');
const empty = $('empty');

// Max 20x plan estimate: weekly quota ≈ $500-800 API equivalent
const WEEKLY_API_ESTIMATE_LOW = 500;
const WEEKLY_API_ESTIMATE_HIGH = 800;

function meterColor(pct) {
  if (pct >= 80) return 'red';
  if (pct >= 50) return 'amber';
  if (pct >= 25) return 'blue';
  return 'green';
}

function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) +
    ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function fmtCost(v) { return '$' + v.toFixed(2); }

function render(snapshots) {
  if (!snapshots || snapshots.length === 0) {
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  const latest = snapshots[snapshots.length - 1];

  // Estimate API-equivalent cost from weekly percentage
  const weeklyPct = latest.weeklyAll || 0;
  const estLow = Math.round(weeklyPct / 100 * WEEKLY_API_ESTIMATE_LOW);
  const estHigh = Math.round(weeklyPct / 100 * WEEKLY_API_ESTIMATE_HIGH);

  // Get recent snapshots for history table (last 20, deduplicated by hour)
  const hourly = dedupeByHour(snapshots).slice(-20);

  // Calculate extra usage delta this billing period
  const extraSpentEntries = snapshots.filter(s => s.extraSpent !== null);
  const maxExtra = extraSpentEntries.length > 0
    ? Math.max(...extraSpentEntries.map(s => s.extraSpent))
    : 0;

  let html = `
    <div class="current">
      <div class="current-label">Current usage · ${fmtDate(latest.timestamp)}</div>
      <div class="meters">
        ${latest.session !== null ? `
        <div class="meter">
          <div class="meter-label">Session</div>
          <div class="meter-bar"><div class="meter-fill ${meterColor(latest.session)}" style="width:${latest.session}%"></div></div>
          <div class="meter-pct">${latest.session}%</div>
        </div>` : ''}
        ${latest.weeklyAll !== null ? `
        <div class="meter">
          <div class="meter-label">Weekly (all)</div>
          <div class="meter-bar"><div class="meter-fill ${meterColor(latest.weeklyAll)}" style="width:${latest.weeklyAll}%"></div></div>
          <div class="meter-pct">${latest.weeklyAll}%</div>
        </div>` : ''}
        ${latest.weeklySonnet !== null ? `
        <div class="meter">
          <div class="meter-label">Sonnet only</div>
          <div class="meter-bar"><div class="meter-fill ${meterColor(latest.weeklySonnet)}" style="width:${latest.weeklySonnet}%"></div></div>
          <div class="meter-pct">${latest.weeklySonnet}%</div>
        </div>` : ''}
        ${latest.extraPercent !== null ? `
        <div class="meter">
          <div class="meter-label">Extra budget</div>
          <div class="meter-bar"><div class="meter-fill ${meterColor(latest.extraPercent)}" style="width:${latest.extraPercent}%"></div></div>
          <div class="meter-pct">${latest.extraPercent}%</div>
        </div>` : ''}
      </div>
    </div>

    <div class="estimate-card">
      <div class="est-label">Estimated API-equivalent cost (this week)</div>
      <div class="est-value">${estLow === estHigh ? fmtCost(estLow) : fmtCost(estLow) + ' – ' + fmtCost(estHigh)}</div>
      <div class="est-sub">Based on ${weeklyPct}% of Max 20x weekly quota used${maxExtra > 0 ? ' · + ' + fmtCost(maxExtra) + ' extra usage billed' : ''}</div>
    </div>

    ${latest.extraSpent !== null ? `
    <div class="extra-card">
      <div class="row">
        <span class="label">Extra usage spent</span>
        <span class="value money">${fmtCost(latest.extraSpent)}</span>
      </div>
      ${latest.extraLimit !== null ? `
      <div class="row" style="margin-top:4px">
        <span class="label">Monthly limit</span>
        <span class="value limit">${fmtCost(latest.extraLimit)}</span>
      </div>` : ''}
    </div>` : ''}

    <div class="history-label">Tracking history</div>
    <table class="history-table">
      <thead><tr>
        <th>Time</th>
        <th style="text-align:right">Session</th>
        <th style="text-align:right">Weekly</th>
        <th style="text-align:right">Extra $</th>
      </tr></thead>
      <tbody>
        ${hourly.reverse().map(s => `<tr>
          <td>${fmtDate(s.timestamp)}</td>
          <td class="mono">${s.session !== null ? s.session + '%' : '–'}</td>
          <td class="mono">${s.weeklyAll !== null ? s.weeklyAll + '%' : '–'}</td>
          <td class="mono">${s.extraSpent !== null ? fmtCost(s.extraSpent) : '–'}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  `;

  content.innerHTML = html;
}

function dedupeByHour(snapshots) {
  const seen = new Map();
  for (const s of snapshots) {
    const key = s.timestamp.slice(0, 13); // YYYY-MM-DDTHH
    seen.set(key, s); // Keep latest per hour
  }
  return [...seen.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

// Load and render
async function load() {
  const result = await chrome.storage.local.get('snapshots');
  render(result.snapshots || []);
}

// Buttons
$('btnRefresh').addEventListener('click', () => {
  try {
    chrome.runtime.sendMessage({ type: 'triggerScrape' }, () => {
      if (chrome.runtime.lastError) {
        // Background not responding, open tab directly
        chrome.tabs.create({ url: 'https://claude.ai/settings', active: true });
      }
    });
    $('btnRefresh').textContent = '⏳ Scraping...';
    $('btnRefresh').disabled = true;
  } catch (e) {
    // Fallback: just open the page
    window.open('https://claude.ai/settings', '_blank');
  }
});

$('btnExport').addEventListener('click', async () => {
  const result = await chrome.storage.local.get('snapshots');
  const blob = new Blob([JSON.stringify(result.snapshots || [], null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `claude-usage-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

$('btnClear').addEventListener('click', async () => {
  if (confirm('Clear all tracking history?')) {
    await chrome.storage.local.set({ snapshots: [] });
    load();
  }
});

// Listen for live updates from content script
chrome.storage.onChanged.addListener((changes) => {
  if (changes.snapshots) {
    render(changes.snapshots.newValue || []);
  }
});

load();
