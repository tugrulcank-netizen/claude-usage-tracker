# Privacy Policy — Claude Usage Tracker

**Last updated:** March 25, 2026

## Overview

Claude Usage Tracker is a Chrome extension that reads usage data from the claude.ai settings page and stores it locally in your browser. It is designed with privacy as a core principle.

## Data collection

This extension collects the following data **from the claude.ai/settings page only**:

- Session usage percentage
- Weekly usage percentage (all models and Sonnet-only)
- Extra usage dollar amount and monthly limit
- Timestamps of when each snapshot was taken

## Data storage

All data is stored **locally** in your browser using Chrome's `chrome.storage.local` API. No data is transmitted to any external server, third-party service, or analytics platform.

## Data sharing

This extension does **not** share, sell, or transmit any user data to any third party. There are no analytics, no tracking pixels, no external API calls.

## Permissions

The extension requires the following permissions:

| Permission | Purpose |
|-----------|---------|
| `storage` | Store usage snapshots locally in the browser |
| `alarms` | Schedule automatic hourly data collection |
| `activeTab` | Access the active tab for manual scrape triggers |
| `tabs` | Open/close background tabs for automatic scraping |
| `host_permissions` (claude.ai) | Read usage data from the claude.ai settings page |

## Data deletion

You can delete all stored data at any time by clicking the **Clear** button in the extension popup. Uninstalling the extension also removes all stored data.

## Changes

If this privacy policy changes, the update will be posted to this page and the extension's GitHub repository.

## Contact

For questions about this privacy policy, open an issue at:
https://github.com/tugrulcank-netizen/claude-usage-tracker/issues
