/**
 * Digital Footprint Eraser - Extension Popup Script
 * Handles UI interactions and communicates with background script
 */

// Popup state management
let popupState = {
    currentTab: null,
    privacyScore: 0,
    trackersBlocked: 0,
    cookiesRemoved: 0,
    protectionEnabled: true,
    lastCleanup: null,
    pageAnalysis: {
        trackers: 0,
        cookies: 0,
        risk: 'low'
    }
};

/**
 * Initialize popup when DOM is loaded
 */
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Digital Footprint Eraser: Popup initializing...');
    
    try {
        await initializePopup();
        await loadCurrentTabInfo();
        await loadStoredData();
        await analyzeCurrentPage();
        updateUI();
        bindEventListeners();
        
        console.log('✅ Popup initialization complete');
    } catch (error) {
        console.error('❌ Popup initialization failed:', error);
        showNotification('Initialization failed', 'error');
    }
});

/**
 * Initialize popup state and UI
 */
async function initializePopup() {
    // Get current active tab
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    popupState.currentTab = tabs[0];
    
    // Load extension settings
    const settings = await chrome.storage.sync.get([
        'privacyProtectionEnabled',
        'trackingProtectionLevel',
        'autoCleanupEnabled'
    ]);
    
    popupState.protectionEnabled = settings.privacyProtectionEnabled ?? true;
    
    // Update protection toggle
    const protectionToggle = document.getElementById('protectionToggle');
    if (protectionToggle) {
        protectionToggle.checked = popupState.protectionEnabled;
    }
    
    // Update status indicator
    updateStatusIndicator();
}

/**
 * Load current tab information
 */
async function loadCurrentTabInfo() {
    if (!popupState.currentTab) return;
    
    const tabId = popupState.currentTab.id;
    const url = popupState.currentTab.url;
    
    console.log('📄 Analyzing tab:', url);
    
    // Skip extension pages and special URLs
    if (url.startsWith('chrome://') || 
        url.startsWith('chrome-extension://') ||
        url.startsWith('edge://') ||
        url.startsWith('about:')) {
        
        document.getElementById('pageAnalysis').style.display = 'none';
        return;
    }
    
    // Get tab-specific data from background script
    try {
        const response = await chrome.runtime.sendMessage({
            action: 'getTabAnalysis',
            tabId: tabId
        });
        
        if (response && response.analysis) {
            popupState.pageAnalysis = response.analysis;
        }
    } catch (error) {
        console.warn('Could not get tab analysis:', error);
    }
}

/**
 * Load stored statistics and data
 */
async function loadStoredData() {
    try {
        // Get stored statistics
        const localData = await chrome.storage.local.get([
            'trackersBlocked',
            'cookiesRemoved',
            'lastCleanup',
            'privacyScore'
        ]);
        
        popupState.trackersBlocked = localData.trackersBlocked || 0;
        popupState.cookiesRemoved = localData.cookiesRemoved || 0;
        popupState.lastCleanup = localData.lastCleanup;
        popupState.privacyScore = localData.privacyScore || 75; // Default score
        
        console.log('📊 Loaded statistics:', {
            trackersBlocked: popupState.trackersBlocked,
            cookiesRemoved: popupState.cookiesRemoved,
            lastCleanup: popupState.lastCleanup
        });
        
    } catch (error) {
        console.error('Failed to load stored data:', error);
    }
}

/**
 * Analyze current page for privacy issues
 */
async function analyzeCurrentPage() {
    if (!popupState.currentTab || 
        popupState.currentTab.url.startsWith('chrome://') ||
        popupState.currentTab.url.startsWith('chrome-extension://')) {
        return;
    }
    
    try {
        // Update UI to show scanning
        updateAnalysisUI('scanning');
        
        // Inject analysis script into current page
        const results = await chrome.scripting.executeScript({
            target: { tabId: popupState.currentTab.id },
            func: performPageAnalysis
        });
        
        if (results && results[0] && results[0].result) {
            popupState.pageAnalysis = results[0].result;
            console.log('🔍 Page analysis complete:', popupState.pageAnalysis);
        }
        
    } catch (error) {
        console.warn('Could not analyze current page:', error);
        popupState.pageAnalysis = {
            trackers: 'Unknown',
            cookies: 'Unknown',
            risk: 'unknown'
        };
    }
}

/**
 * Function to be injected into page for analysis
 */
function performPageAnalysis() {
    const analysis = {
        trackers: 0,
        cookies: 0,
        socialWidgets: 0,
        risk: 'low',
        details: []
    };
    
    try {
        // Count cookies
        analysis.cookies = document.cookie ? document.cookie.split(';').length : 0;
        
        // Detect tracking scripts
        const scripts = document.querySelectorAll('script[src]');
        const trackingDomains = [
            'google-analytics.com',
            'googletagmanager.com',
            'facebook.com',
            'doubleclick.net',
            'googlesyndication.com',
            'twitter.com',
            'linkedin.com',
            'outbrain.com',
            'taboola.com',
            'criteo.com'
        ];
        
        scripts.forEach(script => {
            const src = script.src.toLowerCase();
            trackingDomains.forEach(domain => {
                if (src.includes(domain)) {
                    analysis.trackers++;
                    analysis.details.push(`Tracker: ${domain}`);
                }
            });
        });
        
        // Detect social widgets
        const socialSelectors = [
            '[class*="facebook"]', '[class*="fb-"]',
            '[class*="twitter"]', '[class*="tweet"]',
            '[class*="linkedin"]',
            '[class*="instagram"]',
            '[class*="pinterest"]'
        ];
        
        socialSelectors.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
                analysis.socialWidgets += elements.length;
                analysis.details.push(`Social widgets: ${elements.length}`);
            }
        });
        
        // Calculate risk level
        let riskScore = 0;
        riskScore += analysis.trackers * 10;
        riskScore += analysis.cookies * 2;
        riskScore += analysis.socialWidgets * 5;
        
        if (riskScore >= 50) {
            analysis.risk = 'high';
        } else if (riskScore >= 20) {
            analysis.risk = 'medium';
        } else {
            analysis.risk = 'low';
        }
        
    } catch (error) {
        console.error('Page analysis error:', error);
    }
    
    return analysis;
}

/**
 * Update the entire UI with current state
 */
function updateUI() {
    // Update privacy score
    const privacyScoreEl = document.getElementById('privacyScore');
    if (privacyScoreEl) {
        privacyScoreEl.textContent = popupState.privacyScore;
    }
    
    // Update statistics
    const trackersBlockedEl = document.getElementById('trackersBlocked');
    if (trackersBlockedEl) {
        trackersBlockedEl.textContent = formatNumber(popupState.trackersBlocked);
    }
    
    const cookiesRemovedEl = document.getElementById('cookiesRemoved');
    if (cookiesRemovedEl) {
        cookiesRemovedEl.textContent = formatNumber(popupState.cookiesRemoved);
    }
    
    // Update last cleanup time
    const lastCleanupEl = document.getElementById('lastCleanup');
    if (lastCleanupEl) {
        lastCleanupEl.textContent = popupState.lastCleanup ? 
            `Last cleanup: ${formatTime(popupState.lastCleanup)}` : 
            'Last cleanup: Never';
    }
    
    // Update page analysis
    updateAnalysisUI();
    
    // Update status indicator
    updateStatusIndicator();
}

/**
 * Update page analysis section
 */
function updateAnalysisUI(status = 'complete') {
    const pageTrackersEl = document.getElementById('pageTrackers');
    const pageCookiesEl = document.getElementById('pageCookies');
    const pageRiskEl = document.getElementById('pageRisk');
    
    if (status === 'scanning') {
        if (pageTrackersEl) pageTrackersEl.textContent = 'Scanning...';
        if (pageCookiesEl) pageCookiesEl.textContent = 'Scanning...';
        if (pageRiskEl) {
            pageRiskEl.textContent = 'Analyzing...';
            pageRiskEl.className = 'analysis-value risk';
        }
        return;
    }
    
    // Update with analysis results
    if (pageTrackersEl) {
        pageTrackersEl.textContent = popupState.pageAnalysis.trackers;
    }
    
    if (pageCookiesEl) {
        pageCookiesEl.textContent = popupState.pageAnalysis.cookies;
    }
    
    if (pageRiskEl) {
        const risk = popupState.pageAnalysis.risk;
        pageRiskEl.textContent = risk.charAt(0).toUpperCase() + risk.slice(1);
        pageRiskEl.className = `analysis-value risk ${risk}`;
    }
}

/**
 * Update status indicator
 */
function updateStatusIndicator() {
    const statusDot = document.querySelector('.status-dot');
    const statusText = document.querySelector('.status-text');
    
    if (statusDot && statusText) {
        if (popupState.protectionEnabled) {
            statusDot.className = 'status-dot active';
            statusText.textContent = 'Protected';
        } else {
            statusDot.className = 'status-dot inactive';
            statusText.textContent = 'Inactive';
        }
    }
}

/**
 * Bind event listeners to UI elements
 */
function bindEventListeners() {
    // Quick cleanup button
    const quickCleanupBtn = document.getElementById('quickCleanup');
    if (quickCleanupBtn) {
        quickCleanupBtn.addEventListener('click', handleQuickCleanup);
    }
    
    // Privacy scan button
    const privacyScanBtn = document.getElementById('privacyScan');
    if (privacyScanBtn) {
        privacyScanBtn.addEventListener('click', handlePrivacyScan);
    }
    
    // Block trackers button
    const blockTrackersBtn = document.getElementById('blockTrackers');
    if (blockTrackersBtn) {
        blockTrackersBtn.addEventListener('click', handleBlockTrackers);
    }
    
    // Clear cookies button
    const clearCookiesBtn = document.getElementById('clearCookies');
    if (clearCookiesBtn) {
        clearCookiesBtn.addEventListener('click', handleClearCookies);
    }
    
    // Protection toggle
    const protectionToggle = document.getElementById('protectionToggle');
    if (protectionToggle) {
        protectionToggle.addEventListener('change', handleProtectionToggle);
    }
    
    // Open full app button
    const openFullAppBtn = document.getElementById('openFullApp');
    if (openFullAppBtn) {
        openFullAppBtn.addEventListener('click', handleOpenFullApp);
    }
    
    // Open settings button
    const openSettingsBtn = document.getElementById('openSettings');
    if (openSettingsBtn) {
        openSettingsBtn.addEventListener('click', handleOpenSettings);
    }
}

/**
 * Event Handlers
 */
async function handleQuickCleanup() {
    console.log('🧹 Quick cleanup requested');
    
    try {
        showLoading('Performing cleanup...');
        
        // Send cleanup request to background script
        const response = await chrome.runtime.sendMessage({
            action: 'performQuickCleanup'
        });
        
        if (response && response.success) {
            // Update statistics
            popupState.cookiesRemoved += response.results.cookiesRemoved || 0;
            popupState.lastCleanup = new Date().toISOString();
            
            // Save to storage
            await chrome.storage.local.set({
                cookiesRemoved: popupState.cookiesRemoved,
                lastCleanup: popupState.lastCleanup
            });
            
            // Update UI
            updateUI();
            
            showNotification('Cleanup completed successfully!', 'success');
        } else {
            showNotification('Cleanup failed. Please try again.', 'error');
        }
        
    } catch (error) {
        console.error('Quick cleanup failed:', error);
        showNotification('Cleanup encountered an error', 'error');
    } finally {
        hideLoading();
    }
}

async function handlePrivacyScan() {
    console.log('🔍 Privacy scan requested');
    
    try {
        showLoading('Scanning page...');
        
        // Re-analyze current page
        await analyzeCurrentPage();
        updateAnalysisUI();
        
        showNotification('Privacy scan completed', 'success');
        
    } catch (error) {
        console.error('Privacy scan failed:', error);
        showNotification('Scan failed', 'error');
    } finally {
        hideLoading();
    }
}

async function handleBlockTrackers() {
    console.log('🛡️ Block trackers requested');
    
    try {
        showLoading('Blocking trackers...');
        
        // Send block trackers request to background script
        const response = await chrome.runtime.sendMessage({
            action: 'blockTrackers',
            tabId: popupState.currentTab.id
        });
        
        if (response && response.success) {
            popupState.trackersBlocked += response.trackersBlocked || 0;
            
            await chrome.storage.local.set({
                trackersBlocked: popupState.trackersBlocked
            });
            
            updateUI();
            showNotification('Trackers blocked successfully!', 'success');
        } else {
            showNotification('Failed to block trackers', 'error');
        }
        
    } catch (error) {
        console.error('Block trackers failed:', error);
        showNotification('Tracker blocking failed', 'error');
    } finally {
        hideLoading();
    }
}

async function handleClearCookies() {
    console.log('🍪 Clear cookies requested');
    
    try {
        showLoading('Clearing cookies...');
        
        // Send clear cookies request to background script
        const response = await chrome.runtime.sendMessage({
            action: 'clearCookies',
            domain: new URL(popupState.currentTab.url).hostname
        });
        
        if (response && response.success) {
            popupState.cookiesRemoved += response.cookiesCleared || 0;
            
            await chrome.storage.local.set({
                cookiesRemoved: popupState.cookiesRemoved
            });
            
            // Re-analyze page
            await analyzeCurrentPage();
            updateUI();
            
            showNotification('Cookies cleared successfully!', 'success');
        } else {
            showNotification('Failed to clear cookies', 'error');
        }
        
    } catch (error) {
        console.error('Clear cookies failed:', error);
        showNotification('Cookie clearing failed', 'error');
    } finally {
        hideLoading();
    }
}

async function handleProtectionToggle(event) {
    const enabled = event.target.checked;
    console.log('🛡️ Protection toggle:', enabled);
    
    try {
        // Update local state
        popupState.protectionEnabled = enabled;
        
        // Send toggle request to background script
        const response = await chrome.runtime.sendMessage({
            action: 'toggleProtection',
            enabled: enabled
        });
        
        if (response && response.success) {
            // Save setting
            await chrome.storage.sync.set({
                privacyProtectionEnabled: enabled
            });
            
            updateStatusIndicator();
            
            const message = enabled ? 'Privacy protection enabled' : 'Privacy protection disabled';
            showNotification(message, 'success');
        } else {
            // Revert toggle if failed
            event.target.checked = !enabled;
            showNotification('Failed to toggle protection', 'error');
        }
        
    } catch (error) {
        console.error('Protection toggle failed:', error);
        event.target.checked = !enabled;
        showNotification('Toggle failed', 'error');
    }
}

function handleOpenFullApp() {
    console.log('🚀 Opening full app');
    
    chrome.tabs.create({
        url: 'https://northleaf-studio.github.io/digital-footprint-eraser/?source=extension-popup'
    });
    
    window.close();
}

function handleOpenSettings() {
    console.log('⚙️ Opening settings');
    
    chrome.runtime.openOptionsPage();
    window.close();
}

/**
 * UI Helper Functions
 */
function showLoading(message = 'Processing...') {
    const loadingOverlay = document.getElementById('loadingOverlay');
    const loadingText = document.querySelector('.loading-text');
    
    if (loadingText) {
        loadingText.textContent = message;
    }
    
    if (loadingOverlay) {
        loadingOverlay.style.display = 'flex';
    }
}

function hideLoading() {
    const loadingOverlay = document.getElementById('loadingOverlay');
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
}

function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    const notificationIcon = document.querySelector('.notification-icon');
    const notificationMessage = document.querySelector('.notification-message');
    
    if (notification && notificationIcon && notificationMessage) {
        // Set icon based on type
        switch (type) {
            case 'success':
                notificationIcon.className = 'notification-icon fas fa-check-circle success';
                break;
            case 'error':
                notificationIcon.className = 'notification-icon fas fa-exclamation-circle error';
                break;
            case 'warning':
                notificationIcon.className = 'notification-icon fas fa-exclamation-triangle warning';
                break;
            default:
                notificationIcon.className = 'notification-icon fas fa-info-circle';
        }
        
        notificationMessage.textContent = message;
        notification.style.display = 'block';
        
        // Auto-hide after 3 seconds
        setTimeout(() => {
            notification.style.display = 'none';
        }, 3000);
    }
}

/**
 * Utility Functions
 */
function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

function formatTime(isoString) {
    try {
        const date = new Date(isoString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        
        if (diffMins < 60) {
            return `${diffMins}m ago`;
        } else if (diffHours < 24) {
            return `${diffHours}h ago`;
        } else if (diffDays < 7) {
            return `${diffDays}d ago`;
        } else {
            return date.toLocaleDateString();
        }
    } catch (error) {
        return 'Unknown';
    }
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('📨 Message received in popup:', message);
    
    switch (message.type) {
        case 'statsUpdated':
            // Update statistics when background script reports changes
            if (message.stats) {
                Object.assign(popupState, message.stats);
                updateUI();
            }
            break;
        case 'protectionStatusChanged':
            // Update protection status
            popupState.protectionEnabled = message.enabled;
            updateStatusIndicator();
            break;
        case 'pageAnalysisComplete':
            // Update page analysis
            if (message.analysis) {
                popupState.pageAnalysis = message.analysis;
                updateAnalysisUI();
            }
            break;
    }
});

console.log('🔐 Digital Footprint Eraser: Popup script loaded');
console.log('🎨 UI: Ready for user interaction');
console.log('📡 Communication: Connected to background script');