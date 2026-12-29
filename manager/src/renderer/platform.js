// SPDX-License-Identifier: GPL-3.0-only
// the system whose window chrome the page has to fit (macOS keeps the title bar over the page)
document.documentElement.dataset.os = new URLSearchParams(location.search).get('os') || '';
