/**
 * Digital Footprint Eraser - Browser Extension Background Script
 * Handles extension lifecycle, privacy protection, and background tasks
 */

// Extension configuration
const EXTENSION_CONFIG = {
    version: '1.0.0',
    privacyProtectionEnabled: true,
    autoCleanupInterval: 30 * 60 * 1000, // 30 minutes
    notificationEnabled: true
};

// Privacy protection state
let privacyState = {
    isActive: true,
    cookiesBlocked: 0,
    trackersBlocked: 0,
    lastCleanup: null,
    protectedTabs: new Set()
};

/**
 * Extension Installation & Updates
 */
chrome.runtime.onInstalled.addListener(async (details) => {
    console.log('🔧 Digital Footprint Eraser: Extension installed/updated');
    
    switch (details.reason) {
        case 'install':
            await handleInstallation();
            break;
        case 'update':
            await handleUpdate(details.previousVersion);
            break;
    }
    
    // Set up initial state
    await initializeExtension();
});

/**
 * Handle fresh installation
 */
async function handleInstallation() {
    console.log('🎉 Digital Footprint Eraser: First installation');
    
    // Set default settings
    await chrome.storage.sync.set({
        privacyProtectionEnabled: true,
        autoCleanupEnabled: true,
        cleanupInterval: 30,
        notificationsEnabled: true,
        trackingProtectionLevel: 'strict',
        autoDeleteCookies: true,
        blockSocialTrackers: true,
        clearHistoryOnClose: false
    });
    
    // Create context menus
    await setupContextMenus();
    
    // Show welcome notification
    if (EXTENSION_CONFIG.notificationEnabled) {
        chrome.notifications.create('welcome', {
            type: 'basic',
            iconUrl: 'icons/icon-48.png',
            title: 'Digital Footprint Eraser Installed',
            message: 'Your privacy protection is now active. Click the extension icon to get started.',
            buttons: [
                { title: 'Open Settings' },
                { title: 'Start Cleanup' }
            ]
        });
    }
    
    // Open welcome page
    chrome.tabs.create({
        url: 'https://northleaf-studio.github.io/digital-footprint-eraser/?source=extension-install'
    });
}

/**
 * Handle extension updates
 */
async function handleUpdate(previousVersion) {
    console.log(`🔄 Digital Footprint Eraser: Updated from ${previousVersion} to ${EXTENSION_CONFIG.version}`);
    
    // Migration logic for settings if needed
    const settings = await chrome.storage.sync.get();
    
    // Add any new default settings that weren't in previous version
    const defaultSettings = {
        trackingProtectionLevel: 'strict',
        blockSocialTrackers: true
    };
    
    for (const [key, value] of Object.entries(defaultSettings)) {
        if (!(key in settings)) {
            await chrome.storage.sync.set({ [key]: value });
        }
    }
}

/**
 * Initialize extension components
 */
async function initializeExtension() {
    // Load settings
    const settings = await chrome.storage.sync.get();
    EXTENSION_CONFIG.privacyProtectionEnabled = settings.privacyProtectionEnabled ?? true;
    EXTENSION_CONFIG.notificationEnabled = settings.notificationsEnabled ?? true;
    
    // Set up automatic cleanup
    if (settings.autoCleanupEnabled) {
        setupAutoCleanup(settings.cleanupInterval || 30);
    }
    
    // Initialize privacy protection
    if (EXTENSION_CONFIG.privacyProtectionEnabled) {
        await enablePrivacyProtection();
    }
    
    console.log('✅ Digital Footprint Eraser: Initialization complete');
}

/**
 * Context Menu Setup
 */
async function setupContextMenus() {
    // Remove existing menus
    chrome.contextMenus.removeAll();
    
    // Main context menu
    chrome.contextMenus.create({
        id: 'dfe-main',
        title: 'Digital Footprint Eraser',
        contexts: ['page', 'selection']
    });
    
    // Quick cleanup
    chrome.contextMenus.create({
        id: 'dfe-quick-cleanup',
        title: '🧹 Quick Cleanup',
        parentId: 'dfe-main',
        contexts: ['page']
    });
    
    // Privacy scan
    chrome.contextMenus.create({
        id: 'dfe-privacy-scan',
        title: '🔍 Scan This Page',
        parentId: 'dfe-main',
        contexts: ['page']
    });
    
    // Block trackers
    chrome.contextMenus.create({
        id: 'dfe-block-trackers',
        title: '🛡️ Enhanced Protection',
        parentId: 'dfe-main',
        contexts: ['page']
    });
    
    // Separator
    chrome.contextMenus.create({
        id: 'separator1',
        type: 'separator',
        parentId: 'dfe-main'
    });
    
    // Open full app
    chrome.contextMenus.create({
        id: 'dfe-open-app',
        title: '🚀 Open Full App',
        parentId: 'dfe-main',
        contexts: ['page']
    });
}

/**
 * Context Menu Click Handler
 */
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    switch (info.menuItemId) {
        case 'dfe-quick-cleanup':
            await performQuickCleanup();
            break;
        case 'dfe-privacy-scan':
            await scanTabPrivacy(tab.id);
            break;
        case 'dfe-block-trackers':
            await enableEnhancedProtection(tab.id);
            break;
        case 'dfe-open-app':
            chrome.tabs.create({
                url: 'https://northleaf-studio.github.io/digital-footprint-eraser/?source=extension-context'
            });
            break;
    }
});

/**
 * Command Handler (Keyboard Shortcuts)
 */
chrome.commands.onCommand.addListener(async (command) => {
    console.log('⌨️ Command received:', command);
    
    switch (command) {
        case 'quick-cleanup':
            await performQuickCleanup();
            showNotification('Quick Cleanup', 'Privacy cleanup completed successfully!');
            break;
        case 'privacy-scan':
            const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (activeTab) {
                await scanTabPrivacy(activeTab.id);
            }
            break;
        case 'toggle-protection':
            await togglePrivacyProtection();
            break;
    }
});

/**
 * Privacy Protection Functions
 */
async function enablePrivacyProtection() {
    console.log('🛡️ Enabling privacy protection...');
    
    // Set up declarative rules for blocking trackers
    await updateTrackingProtectionRules();
    
    // Monitor cookies and storage
    setupCookieMonitoring();
    
    // Set up tab protection
    setupTabProtection();
    
    privacyState.isActive = true;
    await updateBadge('on', '#22c55e');
}

async function disablePrivacyProtection() {
    console.log('🔓 Disabling privacy protection...');
    
    privacyState.isActive = false;
    await disableTrackingProtectionRules();
    await updateBadge('off', '#f59e0b');
}

async function togglePrivacyProtection() {
    if (privacyState.isActive) {
        await disablePrivacyProtection();
        showNotification('Privacy Protection', 'Protection disabled');
    } else {
        await enablePrivacyProtection();
        showNotification('Privacy Protection', 'Protection enabled');
    }
}

/**
 * Quick Cleanup Function
 */
async function performQuickCleanup() {
    console.log('🧹 Performing quick cleanup...');
    
    try {
        const cleanupResults = {
            cookiesRemoved: 0,
            storageCleared: 0,
            historyCleared: false
        };
        
        // Clear cookies for known ad and analytics domains only.
        // Social sites are left alone so people are not signed out of them.
        const trackingDomains = await getTrackingDomains();
        for (const domain of trackingDomains) {
            const cookies = await chrome.cookies.getAll({ domain });
            for (const cookie of cookies) {
                await chrome.cookies.remove({
                    url: `http${cookie.secure ? 's' : ''}://${cookie.domain}${cookie.path}`,
                    name: cookie.name
                });
                cleanupResults.cookiesRemoved++;
            }
        }
        
        // Clear browsing data if permission available
        if (chrome.browsingData) {
            await chrome.browsingData.remove({
                since: Date.now() - 24 * 60 * 60 * 1000 // Last 24 hours
            }, {
                cache: true,
                localStorage: true,
                sessionStorage: true,
                indexedDB: true
            });
            cleanupResults.storageCleared = 1;
        }
        
        // Update statistics
        privacyState.lastCleanup = new Date().toISOString();
        await chrome.storage.local.set({ lastCleanup: privacyState.lastCleanup });
        
        console.log('✅ Quick cleanup completed:', cleanupResults);
        return cleanupResults;
        
    } catch (error) {
        console.error('❌ Quick cleanup failed:', error);
        throw error;
    }
}

/**
 * Privacy Scanning
 */
async function scanTabPrivacy(tabId) {
    console.log('🔍 Scanning tab privacy:', tabId);
    
    try {
        // Inject content script for privacy analysis
        const results = await chrome.scripting.executeScript({
            target: { tabId },
            func: analyzePagePrivacy
        });
        
        const privacyAnalysis = results[0].result;
        
        // Show results in notification
        const score = privacyAnalysis.score || 0;
        const message = `Privacy Score: ${score}/100\nTrackers: ${privacyAnalysis.trackers || 0}\nCookies: ${privacyAnalysis.cookies || 0}`;
        
        showNotification('Privacy Scan Complete', message);
        
        return privacyAnalysis;
        
    } catch (error) {
        console.error('❌ Privacy scan failed:', error);
        showNotification('Privacy Scan Failed', 'Unable to analyze this page');
    }
}

// Function to be injected into page for privacy analysis
function analyzePagePrivacy() {
    const analysis = {
        url: window.location.href,
        cookies: document.cookie.split(';').length,
        localStorage: localStorage.length,
        sessionStorage: sessionStorage.length,
        trackers: 0,
        socialWidgets: 0,
        score: 100
    };
    
    // Count tracking scripts
    const scripts = document.querySelectorAll('script[src]');
    const trackingDomains = ['google-analytics.com', 'facebook.com', 'doubleclick.net', 'googlesyndication.com'];
    
    scripts.forEach(script => {
        if (trackingDomains.some(domain => script.src.includes(domain))) {
            analysis.trackers++;
        }
    });
    
    // Count social widgets
    const socialSelectors = ['[class*="facebook"]', '[class*="twitter"]', '[class*="linkedin"]'];
    socialSelectors.forEach(selector => {
        analysis.socialWidgets += document.querySelectorAll(selector).length;
    });
    
    // Calculate privacy score
    analysis.score -= Math.min(analysis.trackers * 10, 30);
    analysis.score -= Math.min(analysis.cookies * 2, 20);
    analysis.score -= Math.min(analysis.socialWidgets * 5, 15);
    
    return analysis;
}

/**
 * Auto Cleanup Setup
 */
function setupAutoCleanup(intervalMinutes) {
    console.log(`⏰ Setting up auto cleanup every ${intervalMinutes} minutes`);
    
    // Clear existing alarms
    chrome.alarms.clear('autoCleanup');
    
    // Create new alarm
    chrome.alarms.create('autoCleanup', {
        delayInMinutes: intervalMinutes,
        periodInMinutes: intervalMinutes
    });
}

// Auto cleanup alarm handler
chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === 'autoCleanup') {
        console.log('⏰ Auto cleanup triggered');
        await performQuickCleanup();
        
        const settings = await chrome.storage.sync.get(['notificationsEnabled']);
        if (settings.notificationsEnabled) {
            showNotification('Auto Cleanup', 'Automatic privacy cleanup completed');
        }
    }
});

/**
 * Cookie Monitoring
 */
let cookieMonitoringStarted = false;
let tabProtectionStarted = false;

function setupCookieMonitoring() {
    if (!chrome.cookies.onChanged || cookieMonitoringStarted) return;
    cookieMonitoringStarted = true;
    
    chrome.cookies.onChanged.addListener((changeInfo) => {
        if (!changeInfo.removed && changeInfo.cookie) {
            const cookie = changeInfo.cookie;
            
            // Check if cookie is from tracking domain
            const trackingDomains = ['doubleclick.net', 'google-analytics.com', 'googlesyndication.com'];
            
            if (trackingDomains.some(domain => cookie.domain.includes(domain))) {
                console.log('🍪 Tracking cookie detected:', cookie.domain);
                privacyState.cookiesBlocked++;
                
                // Optionally auto-remove tracking cookies
                chrome.storage.sync.get(['autoDeleteCookies']).then(settings => {
                    if (settings.autoDeleteCookies) {
                        chrome.cookies.remove({
                            url: `http${cookie.secure ? 's' : ''}://${cookie.domain}${cookie.path}`,
                            name: cookie.name
                        });
                    }
                });
            }
        }
    });
}

/**
 * Tab Protection
 */
function setupTabProtection() {
    if (tabProtectionStarted) return;
    tabProtectionStarted = true;
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
        if (changeInfo.status === 'complete' && tab.url) {
            // The content script is already declared in the manifest, so it is
            // not injected a second time here (that caused duplicate-declaration errors).
            if (shouldProtectTab(tab.url)) {
                privacyState.protectedTabs.add(tabId);
            }
        }
    });
    
    chrome.tabs.onRemoved.addListener((tabId) => {
        privacyState.protectedTabs.delete(tabId);
    });
}

/**
 * Utility Functions
 */
async function updateBadge(text, color) {
    await chrome.action.setBadgeText({ text });
    await chrome.action.setBadgeBackgroundColor({ color });
}

function showNotification(title, message, buttons = []) {
    if (!EXTENSION_CONFIG.notificationEnabled) return;
    
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon-48.png',
        title,
        message,
        buttons
    });
}

async function getTrackingDomains() {
    // Return common tracking domains for cleanup
    return [
        'doubleclick.net',
        'googlesyndication.com',
        'google-analytics.com',
        'outbrain.com',
        'taboola.com',
        'criteo.com',
        'amazon-adsystem.com'
    ];
}

function shouldProtectTab(url) {
    // Skip extension pages and special URLs
    if (url.startsWith('chrome://') || 
        url.startsWith('chrome-extension://') || 
        url.startsWith('edge://') ||
        url.startsWith('about:')) {
        return false;
    }
    
    return true;
}

async function injectPrivacyProtection(tabId) {
    try {
        await chrome.scripting.executeScript({
            target: { tabId },
            files: ['content.js']
        });
    } catch (error) {
        console.warn('Could not inject privacy protection:', error);
    }
}

async function updateTrackingProtectionRules() {
    // Turn the static tracker-blocking rules in rules.json on.
    try {
        await chrome.declarativeNetRequest.updateEnabledRulesets({ enableRulesetIds: ['privacy_rules'] });
    } catch (error) {
        console.warn('Could not enable tracker rules:', error);
    }
}

async function disableTrackingProtectionRules() {
    try {
        await chrome.declarativeNetRequest.updateEnabledRulesets({ disableRulesetIds: ['privacy_rules'] });
    } catch (error) {
        console.warn('Could not disable tracker rules:', error);
    }
}

async function enableEnhancedProtection(tabId) {
    console.log('🛡️ Enabling enhanced protection for tab:', tabId);
    
    try {
        await chrome.scripting.executeScript({
            target: { tabId },
            func: () => {
                // Enhanced privacy protection code
                console.log('🛡️ Enhanced privacy protection activated');
                
                // Block tracking pixels
                const images = document.querySelectorAll('img');
                images.forEach(img => {
                    if (img.width === 1 && img.height === 1) {
                        img.remove();
                    }
                });
                
                // Remove social widgets
                const socialSelectors = [
                    '[class*="facebook"]', '[class*="twitter"]', 
                    '[class*="linkedin"]', '[class*="instagram"]'
                ];
                socialSelectors.forEach(selector => {
                    document.querySelectorAll(selector).forEach(el => el.remove());
                });
            }
        });
        
        showNotification('Enhanced Protection', 'Enhanced privacy protection enabled for this page');
        
    } catch (error) {
        console.error('Failed to enable enhanced protection:', error);
    }
}

/**
 * Messages from the popup, options page and content scripts.
 * Before this handler existed, every popup button failed because nothing answered.
 */
async function clearCookiesForDomain(domain) {
    if (!domain) return 0;
    const base = domain.replace(/^www\./, '');
    const cookies = await chrome.cookies.getAll({ domain: base });
    let removed = 0;
    for (const cookie of cookies) {
        const host = cookie.domain.startsWith('.') ? cookie.domain.slice(1) : cookie.domain;
        try {
            await chrome.cookies.remove({
                url: `http${cookie.secure ? 's' : ''}://${host}${cookie.path}`,
                name: cookie.name,
                storeId: cookie.storeId
            });
            removed++;
        } catch (error) {
            console.warn('Could not remove cookie:', cookie.name, error);
        }
    }
    return removed;
}

async function removeTrackersOnTab(tabId) {
    if (!tabId) return 0;
    const results = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
            const trackingDomains = [
                'google-analytics.com', 'googletagmanager.com', 'googlesyndication.com',
                'doubleclick.net', 'connect.facebook.net', 'facebook.com/tr',
                'outbrain.com', 'taboola.com', 'criteo.com', 'amazon-adsystem.com',
                'quantserve.com', 'scorecardresearch.com'
            ];
            let removed = 0;
            document.querySelectorAll('script[src], img[src], iframe[src]').forEach(el => {
                const src = (el.getAttribute('src') || '').toLowerCase();
                if (trackingDomains.some(d => src.includes(d))) {
                    el.remove();
                    removed++;
                }
            });
            return removed;
        }
    });
    return (results && results[0] && results[0].result) || 0;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const action = message && (message.action || message.type);

    const respond = (promise) => {
        promise
            .then(result => sendResponse(Object.assign({ success: true }, result)))
            .catch(error => sendResponse({ success: false, error: String(error && error.message || error) }));
        return true; // keep the channel open for the async answer
    };

    switch (action) {
        case 'performQuickCleanup':
            return respond(performQuickCleanup().then(results => ({ results })));
        case 'clearCookies':
            return respond(clearCookiesForDomain(message.domain).then(cookiesCleared => {
                privacyState.cookiesBlocked += cookiesCleared;
                return { cookiesCleared };
            }));
        case 'blockTrackers':
            return respond(removeTrackersOnTab(message.tabId).then(trackersBlocked => {
                privacyState.trackersBlocked += trackersBlocked;
                return { trackersBlocked };
            }));
        case 'toggleProtection':
            return respond((message.enabled ? enablePrivacyProtection() : disablePrivacyProtection())
                .then(() => chrome.storage.sync.set({ privacyProtectionEnabled: !!message.enabled }))
                .then(() => ({ enabled: !!message.enabled })));
        case 'getTabAnalysis':
            return respond(Promise.resolve({
                trackersBlocked: privacyState.trackersBlocked,
                cookiesBlocked: privacyState.cookiesBlocked,
                lastCleanup: privacyState.lastCleanup
            }));
        case 'settingsUpdated':
            return respond(initializeExtension().then(() => ({})));
        case 'contentScriptStatus':
            if (message.data && message.data.protection) {
                privacyState.trackersBlocked = Math.max(privacyState.trackersBlocked, message.data.protection.trackersBlocked || 0);
            }
            sendResponse({ success: true });
            return false;
        default:
            return false;
    }
});

// Notification click handler
chrome.notifications.onClicked.addListener((notificationId) => {
    if (notificationId === 'welcome') {
        chrome.tabs.create({
            url: 'https://northleaf-studio.github.io/digital-footprint-eraser/?source=extension-welcome'
        });
    }
});

chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
    if (notificationId === 'welcome') {
        if (buttonIndex === 0) {
            // Open Settings
            chrome.runtime.openOptionsPage();
        } else if (buttonIndex === 1) {
            // Start Cleanup
            performQuickCleanup();
        }
    }
});

console.log('Digital Footprint Eraser: background script loaded');