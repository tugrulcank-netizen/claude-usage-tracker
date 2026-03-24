# Claude Usage Tracker

A Chrome extension that automatically tracks your [Claude.ai](https://claude.ai) subscription usage over time — session limits, weekly quotas, extra spend, and estimated API-equivalent costs.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-blue?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

## Why?

Anthropic shows your usage on the Settings page, but there's no history, no export, and no cost estimation. Once you navigate away, the numbers are gone. If you're on a Max plan ($100–200/mo), you have no idea whether you're getting your money's worth compared to API pricing.

This extension fixes that by:

- **Auto-scraping** your usage data every hour (silently, in a background tab)
- **Tracking history** so you can see how your usage changes over time
- **Estimating API-equivalent cost** — what your usage would cost at pay-as-you-go rates
- **Showing your extra spend** if you've exceeded your plan limits

Everything stays local in your browser. No external servers, no analytics, no data collection.

## What it tracks

| Metric | Description |
|--------|-------------|
| Session usage | Current 5-hour window (resets automatically) |
| Weekly (all models) | Combined weekly quota across Opus, Sonnet, Haiku |
| Weekly (Sonnet only) | Sonnet-specific weekly quota |
| Extra usage | Dollar amount spent beyond your plan ($X.XX) |
| API cost estimate | Estimated weekly cost at pay-as-you-go API rates |

## Install

1. Download or clone this repo
2. Open Chrome → `chrome://extensions/`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked**
5. Select the `claude-usage-tracker` folder
6. Pin the extension to your toolbar

That's it. The extension will start collecting data automatically.

## How it works

- **Passive scraping**: Whenever you visit `claude.ai/settings`, the extension reads the usage percentages and extra spend from the page
- **Auto-scraping**: Every hour, the extension silently opens the settings page in a background tab, scrapes the data, and closes the tab (requires you to be logged in)
- **Manual scraping**: Click the extension icon → **Scrape now** to trigger an immediate scrape
- **Badge**: Shows your weekly usage percentage on the toolbar icon (green → amber → red)

### API cost estimation

The extension estimates your API-equivalent cost based on your weekly quota percentage. On Max 20x, hitting 100% of your weekly quota is roughly equivalent to $500–800 in API costs (based on typical Opus 4.6 + cache token pricing). The estimate scales linearly with your usage percentage.

## Data & privacy

- All data is stored in Chrome's local storage (`chrome.storage.local`)
- Nothing is sent to any external server
- The extension only reads the `claude.ai/settings` page
- You can export your history as JSON via the **Export** button
- You can clear all data via the **Clear** button

## File structure

```
claude-usage-tracker/
├── manifest.json      # Chrome extension manifest (V3)
├── background.js      # Service worker: alarms, auto-scrape, badge
├── content.js         # Content script: DOM scraping on settings page
├── popup.html         # Extension popup UI
├── popup.js           # Popup logic: rendering, buttons, charts
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## Limitations

- Only tracks usage visible on the `claude.ai/settings` page (percentages, not raw token counts)
- Requires an active Chrome session with claude.ai login
- If Anthropic redesigns the settings page layout, the scraper may need updating
- API cost estimates are approximate (based on typical Max 20x quota equivalence)

## Contributing

If the scraper breaks after an Anthropic UI update, the fix is usually in `content.js` — the `scrapeUsageV2()` function uses regex patterns against `document.body.innerText`. PRs welcome.

## License

MIT
