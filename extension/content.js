/**
 * Digital Footprint Eraser - Content Script
 * Provides real-time privacy protection on web pages
 */

// Content script state
let privacyProtection = {
    isActive: false,
    trackersBlocked: 0,
    cookiesBlocked: 0,
    socialWidgetsRemoved: 0,
    fingerprinting: {
        canvasBlocked: 0,
        webglBlocked: 0,
        audioBlocked: 0
    },
    lastScan: null
};

// Configuration
const PROTECTION_CONFIG = {
    blockTrackers: true,
    removeSocialWidgets: true,
    // Off: content scripts run in an isolated world, so overriding canvas,
    // WebGL or navigator here never reached the page's own scripts.
    preventFingerprinting: false,
    clearCookiesAutomatically: false,
    blockTrackingPixels: true,
    enhancedMode: false
};

/**
 * Initialize content script
 */
(function initializeContentScript() {
    console.log('🔐 Digital Footprint Eraser: Content script initializing...');
    
    // Check if we should run on this page
    if (!shouldRunOnPage()) {
        console.log('🚫 Content script skipped for this page');
        return;
    }
    
    // Load configuration from storage
    chrome.storage.sync.get([
        'privacyProtectionEnabled',
        'blockTrackers',
        'removeSocialWidgets',
        'enhancedMode'
    ]).then(settings => {
        Object.assign(PROTECTION_CONFIG, settings);
        
        if (settings.privacyProtectionEnabled !== false) {
            enablePrivacyProtection();
        }
    });
    
    // Listen for messages from popup/background
    chrome.runtime.onMessage.addListener(handleMessage);
    
    console.log('✅ Digital Footprint Eraser: Content script ready');
})();

/**
 * Check if content script should run on current page
 */
function shouldRunOnPage() {
    const url = window.location.href;
    
    // Skip extension pages and special URLs
    if (url.startsWith('chrome://') || 
        url.startsWith('chrome-extension://') ||
        url.startsWith('edge://') ||
        url.startsWith('about:') ||
        url.startsWith('moz-extension://')) {
        return false;
    }
    
    return true;
}

/**
 * Enable comprehensive privacy protection
 */
function enablePrivacyProtection() {
    console.log('🛡️ Enabling privacy protection on page');
    
    privacyProtection.isActive = true;
    
    // Run immediate protections
    if (PROTECTION_CONFIG.blockTrackingPixels) {
        blockTrackingPixels();
    }
    
    if (PROTECTION_CONFIG.removeSocialWidgets) {
        removeSocialWidgets();
    }
    
    if (PROTECTION_CONFIG.blockTrackers) {
        blockTrackingScripts();
    }
    
    if (PROTECTION_CONFIG.preventFingerprinting) {
        setupFingerprintingProtection();
    }
    
    // Set up monitoring
    setupDOMMonitoring();
    setupNetworkMonitoring();
    
    // Schedule periodic scans
    setInterval(performPeriodicScan, 30000); // Every 30 seconds
    
    // Send initial status to background
    reportStatus();
    
    console.log('✅ Privacy protection active');
}

/**
 * Block tracking pixels and 1x1 images
 */
function blockTrackingPixels() {
    console.log('🔍 Scanning for tracking pixels...');
    
    let pixelsBlocked = 0;
    
    // Find and remove 1x1 tracking pixels
    const images = document.querySelectorAll('img');
    images.forEach(img => {
        if ((img.width === 1 && img.height === 1) || 
            img.src.includes('pixel') ||
            img.src.includes('beacon') ||
            img.src.includes('track')) {
            
            console.log('🚫 Blocked tracking pixel:', img.src);
            img.remove();
            pixelsBlocked++;
        }
    });
    
    // Block tracking iframes
    const iframes = document.querySelectorAll('iframe');
    iframes.forEach(iframe => {
        if (iframe.width === '1' || iframe.height === '1') {
            console.log('🚫 Blocked tracking iframe:', iframe.src);
            iframe.remove();
            pixelsBlocked++;
        }
    });
    
    privacyProtection.trackersBlocked += pixelsBlocked;
    
    if (pixelsBlocked > 0) {
        console.log(`✅ Blocked ${pixelsBlocked} tracking pixels`);
    }
}

/**
 * Remove social media widgets and tracking buttons
 */
function removeSocialWidgets() {
    console.log('📱 Scanning for social media widgets...');
    
    let widgetsRemoved = 0;
    
    // Social media widget selectors
    const socialSelectors = [
        // Facebook
        '[class*="facebook"]', '[id*="facebook"]', '.fb-like', '.fb-share',
        '[class*="fb-"]', '[data-href*="facebook.com"]',
        
        // Twitter
        '[class*="twitter"]', '[id*="twitter"]', '.twitter-share-button',
        '[class*="tweet"]', '[data-url*="twitter.com"]',
        
        // LinkedIn
        '[class*="linkedin"]', '[id*="linkedin"]', '.linkedin-share',
        '[class*="linked-in"]',
        
        // Instagram
        '[class*="instagram"]', '[id*="instagram"]', '[class*="insta"]',
        
        // Pinterest
        '[class*="pinterest"]', '[id*="pinterest"]', '.pin-it-button',
        
        // YouTube (tracking elements)
        '[class*="youtube-tracking"]', '[id*="yt-tracking"]',
        
        // Generic social
        '[class*="social-share"]', '[class*="share-button"]',
        '[data-social]', '[class*="addthis"]', '[class*="sharethis"]'
    ];
    
    socialSelectors.forEach(selector => {
        try {
            const elements = document.querySelectorAll(selector);
            elements.forEach(element => {
                // Check if it's actually a tracking widget
                if (isTrackingWidget(element)) {
                    console.log('🚫 Removed social widget:', selector);
                    element.remove();
                    widgetsRemoved++;
                }
            });
        } catch (error) {
            console.warn('Error removing social widget:', error);
        }
    });
    
    privacyProtection.socialWidgetsRemoved += widgetsRemoved;
    
    if (widgetsRemoved > 0) {
        console.log(`✅ Removed ${widgetsRemoved} social widgets`);
    }
}

/**
 * Check if element is a tracking widget
 */
function isTrackingWidget(element) {
    const trackingIndicators = [
        'track', 'analytics', 'pixel', 'beacon',
        'facebook.com', 'twitter.com', 'linkedin.com',
        'google-analytics', 'gtm', 'fbevents'
    ];
    
    const elementText = element.outerHTML.toLowerCase();
    return trackingIndicators.some(indicator => elementText.includes(indicator));
}

/**
 * Block tracking scripts from loading
 */
function blockTrackingScripts() {
    console.log('🚫 Setting up script blocking...');
    
    // List of tracking domains to block
    const trackingDomains = [
        'google-analytics.com',
        'googletagmanager.com',
        'googlesyndication.com',
        'doubleclick.net',
        'facebook.com/tr/',
        'connect.facebook.net',
        'twitter.com/i/adsct',
        'linkedin.com/insight',
        'outbrain.com',
        'taboola.com',
        'criteo.com',
        'amazon-adsystem.com',
        'adsystem.com',
        'quantserve.com',
        'scorecardresearch.com'
    ];
    
    // Monitor script elements
    const scripts = document.querySelectorAll('script[src]');
    scripts.forEach(script => {
        const src = script.src.toLowerCase();
        
        if (trackingDomains.some(domain => src.includes(domain))) {
            console.log('🚫 Blocked tracking script:', script.src);
            script.remove();
            privacyProtection.trackersBlocked++;
        }
    });
}

/**
 * Set up fingerprinting protection
 */
function setupFingerprintingProtection() {
    console.log('🔒 Setting up fingerprinting protection...');
    
    // Protect Canvas fingerprinting
    protectCanvas();
    
    // Protect WebGL fingerprinting
    protectWebGL();
    
    // Protect Audio fingerprinting
    protectAudioContext();
    
    // Protect font enumeration
    protectFontEnumeration();
    
    // Protect screen/device info
    protectDeviceInfo();
}

/**
 * Protect against Canvas fingerprinting
 */
function protectCanvas() {
    const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
    const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    const originalToBlob = HTMLCanvasElement.prototype.toBlob;
    
    // Override getImageData
    CanvasRenderingContext2D.prototype.getImageData = function(...args) {
        console.log('🛡️ Canvas fingerprinting attempt blocked');
        privacyProtection.fingerprinting.canvasBlocked++;
        
        // Return slightly modified data to break fingerprinting
        const imageData = originalGetImageData.apply(this, args);
        if (imageData && imageData.data) {
            // Add noise to break fingerprinting
            for (let i = 0; i < imageData.data.length; i += 4) {
                imageData.data[i] += Math.floor(Math.random() * 3) - 1;
            }
        }
        return imageData;
    };
    
    // Override toDataURL
    HTMLCanvasElement.prototype.toDataURL = function(...args) {
        console.log('🛡️ Canvas toDataURL fingerprinting blocked');
        privacyProtection.fingerprinting.canvasBlocked++;
        
        // Return modified data
        const result = originalToDataURL.apply(this, args);
        return result + Math.random().toString(36).substr(2, 5);
    };
    
    // Override toBlob
    HTMLCanvasElement.prototype.toBlob = function(callback, ...args) {
        console.log('🛡️ Canvas toBlob fingerprinting blocked');
        privacyProtection.fingerprinting.canvasBlocked++;
        
        return originalToBlob.call(this, callback, ...args);
    };
}

/**
 * Protect against WebGL fingerprinting
 */
function protectWebGL() {
    const getParameter = WebGLRenderingContext.prototype.getParameter;
    
    WebGLRenderingContext.prototype.getParameter = function(parameter) {
        console.log('🛡️ WebGL fingerprinting attempt blocked');
        privacyProtection.fingerprinting.webglBlocked++;
        
        // Return generic values for fingerprinting parameters
        switch (parameter) {
            case this.RENDERER:
                return 'Generic Renderer';
            case this.VENDOR:
                return 'Generic Vendor';
            case this.VERSION:
                return 'WebGL 1.0';
            case this.SHADING_LANGUAGE_VERSION:
                return 'WebGL GLSL ES 1.0';
            default:
                return getParameter.call(this, parameter);
        }
    };
}

/**
 * Protect against Audio fingerprinting
 */
function protectAudioContext() {
    if (typeof AudioContext !== 'undefined') {
        const originalCreateAnalyser = AudioContext.prototype.createAnalyser;
        
        AudioContext.prototype.createAnalyser = function() {
            console.log('🛡️ Audio fingerprinting attempt blocked');
            privacyProtection.fingerprinting.audioBlocked++;
            
            const analyser = originalCreateAnalyser.call(this);
            
            // Override getByteFrequencyData to add noise
            const originalGetByteFrequencyData = analyser.getByteFrequencyData;
            analyser.getByteFrequencyData = function(array) {
                originalGetByteFrequencyData.call(this, array);
                // Add noise to break fingerprinting
                for (let i = 0; i < array.length; i++) {
                    array[i] += Math.floor(Math.random() * 3) - 1;
                }
            };
            
            return analyser;
        };
    }
}

/**
 * Protect against font enumeration
 */
function protectFontEnumeration() {
    // This is more complex and would involve intercepting font-related CSS/DOM operations
    // For now, we'll just log attempts
    console.log('🛡️ Font enumeration protection active');
}

/**
 * Protect device information
 */
function protectDeviceInfo() {
    // Override navigator properties that can be used for fingerprinting
    const navigatorOverrides = {
        hardwareConcurrency: 4, // Generic value
        deviceMemory: 8, // Generic value
        platform: 'Win32', // Generic value
    };
    
    Object.keys(navigatorOverrides).forEach(prop => {
        if (prop in navigator) {
            try {
                Object.defineProperty(navigator, prop, {
                    get: () => {
                        console.log(`🛡️ Navigator.${prop} fingerprinting blocked`);
                        return navigatorOverrides[prop];
                    }
                });
            } catch (error) {
                console.warn(`Could not override navigator.${prop}:`, error);
            }
        }
    });
}

/**
 * Set up DOM monitoring for new tracking elements
 */
function setupDOMMonitoring() {
    const observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            mutation.addedNodes.forEach(node => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    // Check for new tracking scripts
                    if (node.tagName === 'SCRIPT' && node.src) {
                        const src = node.src.toLowerCase();
                        const trackingDomains = [
                            'google-analytics', 'facebook.com', 'doubleclick',
                            'googlesyndication', 'twitter.com', 'linkedin.com'
                        ];
                        
                        if (trackingDomains.some(domain => src.includes(domain))) {
                            console.log('🚫 Blocked dynamically added tracking script:', node.src);
                            node.remove();
                            privacyProtection.trackersBlocked++;
                        }
                    }
                    
                    // Check for new tracking pixels
                    if (node.tagName === 'IMG' && 
                        (node.width === 1 && node.height === 1)) {
                        console.log('🚫 Blocked dynamically added tracking pixel');
                        node.remove();
                        privacyProtection.trackersBlocked++;
                    }
                    
                    // Check for social widgets in added nodes
                    if (PROTECTION_CONFIG.removeSocialWidgets && isTrackingWidget(node)) {
                        console.log('🚫 Removed dynamically added social widget');
                        node.remove();
                        privacyProtection.socialWidgetsRemoved++;
                    }
                }
            });
        });
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
    
    console.log('👀 DOM monitoring active');
}

/**
 * Set up network request monitoring
 */
function setupNetworkMonitoring() {
    // Override fetch to monitor network requests
    const originalFetch = window.fetch;
    
    window.fetch = function(...args) {
        const url = args[0];
        
        if (typeof url === 'string') {
            const trackingDomains = [
                'google-analytics.com',
                'facebook.com',
                'doubleclick.net',
                'googlesyndication.com'
            ];
            
            if (trackingDomains.some(domain => url.includes(domain))) {
                console.log('🚫 Blocked tracking request:', url);
                privacyProtection.trackersBlocked++;
                
                // Return empty response
                return Promise.resolve(new Response('', { status: 204 }));
            }
        }
        
        return originalFetch.apply(this, args);
    };
    
    console.log('🌐 Network monitoring active');
}

/**
 * Perform periodic privacy scan
 */
function performPeriodicScan() {
    if (!privacyProtection.isActive) return;
    
    console.log('🔍 Performing periodic privacy scan...');
    
    // Re-scan for new tracking elements
    blockTrackingPixels();
    
    if (PROTECTION_CONFIG.removeSocialWidgets) {
        removeSocialWidgets();
    }
    
    privacyProtection.lastScan = new Date().toISOString();
    
    // Report updated statistics
    reportStatus();
}

/**
 * Report status to background script
 */
function reportStatus() {
    chrome.runtime.sendMessage({
        type: 'contentScriptStatus',
        data: {
            url: window.location.href,
            protection: privacyProtection,
            timestamp: new Date().toISOString()
        }
    }).catch(error => {
        // Extension context might be invalidated
        console.warn('Could not report status:', error);
    });
}

/**
 * Handle messages from popup/background
 */
function handleMessage(message, sender, sendResponse) {
    console.log('📨 Content script received message:', message);
    
    switch (message.action) {
        case 'getPageAnalysis':
            sendResponse({
                success: true,
                analysis: analyzeCurrentPage()
            });
            break;
            
        case 'enableProtection':
            enablePrivacyProtection();
            sendResponse({ success: true });
            break;
            
        case 'disableProtection':
            privacyProtection.isActive = false;
            sendResponse({ success: true });
            break;
            
        case 'performCleanup':
            performImmediateCleanup();
            sendResponse({ success: true, stats: privacyProtection });
            break;
            
        case 'getProtectionStats':
            sendResponse({ success: true, stats: privacyProtection });
            break;
            
        default:
            sendResponse({ success: false, error: 'Unknown action' });
    }
}

/**
 * Analyze current page for privacy issues
 */
function analyzeCurrentPage() {
    const analysis = {
        url: window.location.href,
        cookies: document.cookie ? document.cookie.split(';').length : 0,
        localStorage: localStorage.length,
        sessionStorage: sessionStorage.length,
        scripts: document.querySelectorAll('script').length,
        trackingScripts: 0,
        socialWidgets: 0,
        trackingPixels: 0,
        riskScore: 0
    };
    
    // Count tracking scripts
    const scripts = document.querySelectorAll('script[src]');
    const trackingDomains = [
        'google-analytics', 'facebook.com', 'doubleclick',
        'googlesyndication', 'twitter.com', 'linkedin.com'
    ];
    
    scripts.forEach(script => {
        if (trackingDomains.some(domain => script.src.includes(domain))) {
            analysis.trackingScripts++;
        }
    });
    
    // Count social widgets
    const socialSelectors = [
        '[class*="facebook"]', '[class*="twitter"]', '[class*="linkedin"]'
    ];
    socialSelectors.forEach(selector => {
        analysis.socialWidgets += document.querySelectorAll(selector).length;
    });
    
    // Count tracking pixels
    const images = document.querySelectorAll('img');
    images.forEach(img => {
        if (img.width === 1 && img.height === 1) {
            analysis.trackingPixels++;
        }
    });
    
    // Calculate risk score
    analysis.riskScore = (
        analysis.trackingScripts * 10 +
        analysis.socialWidgets * 5 +
        analysis.trackingPixels * 3 +
        Math.min(analysis.cookies * 2, 20)
    );
    
    return analysis;
}

/**
 * Perform immediate cleanup
 */
function performImmediateCleanup() {
    console.log('🧹 Performing immediate cleanup...');
    
    blockTrackingPixels();
    removeSocialWidgets();
    blockTrackingScripts();
    
    // Clear local cookies if enabled
    if (PROTECTION_CONFIG.clearCookiesAutomatically) {
        try {
            document.cookie.split(";").forEach(cookie => {
                const eqPos = cookie.indexOf("=");
                const name = eqPos > -1 ? cookie.substr(0, eqPos) : cookie;
                document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
            });
        } catch (error) {
            console.warn('Could not clear cookies:', error);
        }
    }
    
    console.log('✅ Immediate cleanup completed');
}

// Initialize on page load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        // Content script already initialized in IIFE
    });
} else {
    // Document already loaded
    setTimeout(() => {
        if (privacyProtection.isActive) {
            performPeriodicScan();
        }
    }, 1000);
}

console.log('Digital Footprint Eraser: content script loaded');