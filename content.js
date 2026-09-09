console.log("✅ WA Privacy: Content Script Initializing");
// ============================================
// STEALTH MODE: WEBSOCKET INTERCEPTOR
// ============================================


// Helper to push settings to the injected script
function syncStealthToPage() {
    window.postMessage({
        type: 'UPDATE_STEALTH_CONFIG',
        config: {
            extensionOn: isExtensionEnabled,
            online: isStealthOnlineEnabled,
            receipts: isStealthReceiptsEnabled,
            typing: isStealthTypingEnabled
        }
    }, '*');
}

// ============================================
// STATE VARIABLES
// ============================================
let isExtensionEnabled       = true;
let isDPBlurEnabled          = false;  // Profile Picture Blur        (storage: profilePictureBlur)
let isIntenseBlurEnabled     = false;  // Blur DP In Chat             (storage: intenseBlurFeature)
let isNameBlurEnabled        = false;  // User Name/Group Blur        (storage: intenseProfileBlur)
let isLastMsgBlurEnabled     = false;  // Blur Last Message           (storage: blurLastMessage)
let isChatsBlurEnabled       = false;  // Chats Blur (row)            (storage: userNameBlur)
let isMediaBlurEnabled       = false;  // Media Preview Blur          (storage: chatsBlur)
let isInputBlurEnabled       = false;  // Text Input Blur             (storage: blurOnIdle)
let isWholeWaBlurIdleEnabled = false;  // Whole WA Idle Blur          (storage: mediaPreviewBlur)
let blurIntensityValue       = 5;
let isWaLocked               = false;
let observer                 = null;

let isStealthOnlineEnabled   = false;
let isStealthReceiptsEnabled = false;
let isStealthTypingEnabled   = false;

// Inactivity timer (Lock)
let isAutoLockEnabled = false;
let inactivityTimeMs  = 60000;
let inactivityTimer   = null;

// Idle Timer (Whole WA Blur)
let wholeWaIdleTimer   = null;
let wholeWaIdleTimeMs  = 7000; // Default 5 seconds

const MAX_NORMAL_BLUR  = 12;
const MAX_INTENSE_BLUR = 18;

// ============================================
// CSS INJECTION — LAG FIX
// ============================================
function injectBlurStyles() {
    let el = document.getElementById('wa-privacy-styles');
    if (!el) {
        el = document.createElement('style');
        el.id = 'wa-privacy-styles';
        (document.head || document.documentElement).appendChild(el);
    }
    const ratio = blurIntensityValue / 10;
    const n = (MAX_NORMAL_BLUR  * ratio).toFixed(1);
    const i = (MAX_INTENSE_BLUR * ratio).toFixed(1);
    el.textContent = `
        [data-wap-blur="n"]               { filter: blur(${n}px) !important; transition: filter 0.15s ease !important; }
        [data-wap-blur="i"]               { filter: blur(${i}px) !important; transition: filter 0.15s ease !important; }
        [data-wap-blur="row"]             { filter: blur(${n}px) !important; transition: filter 0.15s ease !important; }
        [data-wap-blur][data-wap-hov]     { filter: blur(0px)    !important; }
        body[data-wap-whole-blur="true"] #app { filter: blur(${i}px) !important; transition: filter 0.3s ease !important; }
    `;
}

// ============================================
// 1. LOAD SETTINGS
// ============================================
const loadSettings = () => {
    chrome.storage.local.get([
        'extensionEnabled', 'profilePictureBlur', 'intenseBlurFeature',
        'blurIntensity', 'lockWaToggle', 'lockInactivityFeature', 'inactivityTime',
        'intenseProfileBlur', 'blurLastMessage', 'userNameBlur', 'chatsBlur', 'blurOnIdle', 
        'mediaPreviewBlur', 'wholeWaIdleTime'
    ], (result) => {
        isExtensionEnabled       = result.extensionEnabled !== false;
        isDPBlurEnabled          = result.profilePictureBlur === true;
        isIntenseBlurEnabled     = result.intenseBlurFeature === true;
        isNameBlurEnabled        = result.intenseProfileBlur === true;
        isLastMsgBlurEnabled     = result.blurLastMessage === true;
        isChatsBlurEnabled       = result.userNameBlur === true;
        isMediaBlurEnabled       = result.chatsBlur === true;
        isInputBlurEnabled       = result.blurOnIdle === true;
        isWholeWaBlurIdleEnabled = result.mediaPreviewBlur === true; 
        blurIntensityValue       = result.blurIntensity !== undefined ? Number(result.blurIntensity) : 5;
        isWaLocked               = result.lockWaToggle === true;
        isAutoLockEnabled        = result.lockInactivityFeature === true;
        // Add to the variables being loaded:
isStealthOnlineEnabled   = result.stealthHideOnline === true;
isStealthReceiptsEnabled = result.stealthHideReceipts === true;
isStealthTypingEnabled   = result.stealthHideTyping === true;

syncStealthToPage(); // Call this right before injectBlurStyles();
        
        inactivityTimeMs = (result.inactivityTime || 1) * 60 * 1000;
        
        const savedIdleSeconds = result.wholeWaIdleTime !== undefined ? result.wholeWaIdleTime : 5;
        wholeWaIdleTimeMs = savedIdleSeconds * 1000;

        injectBlurStyles();
        if (isWaLocked && isExtensionEnabled) showLockScreen();
        checkAndToggleBlur();
        resetInactivityTimer();
        resetWholeWaIdleTimer();
    });
};

// ============================================
// 2. MESSAGE LISTENER
// ============================================
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    const { action, enabled } = request;

    if (action === 'toggleExtension') {
        isExtensionEnabled = enabled;
        if (!isExtensionEnabled) {
            document.getElementById('wa-privacy-lock-screen')?.remove();
            document.body.removeAttribute('data-wap-whole-blur');
        } else if (isWaLocked) {
            showLockScreen();
        }
        resetInactivityTimer();
        resetWholeWaIdleTimer();

        // Inside action === 'toggleExtension', add:
    syncStealthToPage();

    // Add new else if blocks for Stealth:
    } 
     else if (action === 'stealthHideOnline') {
        isStealthOnlineEnabled = enabled;
        syncStealthToPage();
    } else if (action === 'stealthHideReceipts') {
        isStealthReceiptsEnabled = enabled;
        syncStealthToPage();
    } else if (action === 'stealthHideTyping') {
        isStealthTypingEnabled = enabled;
        syncStealthToPage();
    } else if (action === 'profilePictureBlur') {
        isDPBlurEnabled = enabled;

    } else if (action === 'intenseBlurFeature') {
        isIntenseBlurEnabled = enabled;

    } else if (action === 'intenseProfileBlur') {
        isNameBlurEnabled = enabled;

    } else if (action === 'blurLastMessage') {
        isLastMsgBlurEnabled = enabled;

    } else if (action === 'userNameBlur') {
        isChatsBlurEnabled = enabled;

    } else if (action === 'chatsBlur') {
        isMediaBlurEnabled = enabled;

    } else if (action === 'blurOnIdle') {
        isInputBlurEnabled = enabled;

    } else if (action === 'mediaPreviewBlur') {
        isWholeWaBlurIdleEnabled = enabled;
        if (!enabled) document.body.removeAttribute('data-wap-whole-blur');
        resetWholeWaIdleTimer();

    } else if (action === 'updateWholeWaIdleTime') {
        wholeWaIdleTimeMs = Number(enabled) * 1000;
        resetWholeWaIdleTimer();

    } else if (action === 'lockWaToggle') {
        isWaLocked = enabled;
        if (isWaLocked && isExtensionEnabled) showLockScreen();
        else {
            document.getElementById('wa-privacy-lock-screen')?.remove();
            resetWholeWaIdleTimer();
        }

    } else if (action === 'lockInactivityFeature') {
        isAutoLockEnabled = enabled;
        resetInactivityTimer();

    } else if (action === 'updateInactivityTime') {
        inactivityTimeMs = Number(enabled) * 60 * 1000;
        resetInactivityTimer();

    } else if (action === 'updateBlurIntensity') {
        blurIntensityValue = Number(enabled);
        injectBlurStyles();
        refreshInputBlur();
        sendResponse({ status: 'updated' });
        return;
    }

    checkAndToggleBlur();
    sendResponse({ status: 'updated' });
    
});
// Add this at the top of both popup.js and content.js
async function hashPassword(password) {
    const msgBuffer = new TextEncoder().encode(password);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
// ============================================
// 3. CHECK AND TOGGLE ALL FEATURES
// ============================================
function checkAndToggleBlur() {
    // BUG FIX: Check if ANY blur is active, not just DP blur
    const anyBlurEnabled = isDPBlurEnabled || isIntenseBlurEnabled || isNameBlurEnabled || 
                           isLastMsgBlurEnabled || isChatsBlurEnabled || isMediaBlurEnabled || isInputBlurEnabled;

    if (isExtensionEnabled && anyBlurEnabled) {
        startBlurring();
    } else {
        stopBlurring();
    }

    if (isExtensionEnabled && isNameBlurEnabled)    applyNameBlur();    else removeNameBlur();
    if (isExtensionEnabled && isLastMsgBlurEnabled) applyLastMsgBlur(); else removeLastMsgBlur();
    if (isExtensionEnabled && isChatsBlurEnabled)   applyChatsBlur();   else removeChatsBlur();
    if (isExtensionEnabled && isMediaBlurEnabled)   applyMediaBlur();   else removeMediaBlur();
    if (isExtensionEnabled && isInputBlurEnabled)   applyInputBlur();   else removeInputBlur();
}

// ============================================
// HELPER: attach hover once per element
// ============================================
function attachHover(el, handledKey = 'privacyHandled') {
    if (el.dataset[handledKey]) return;
    el.dataset[handledKey] = 'true';
    el.addEventListener('mouseenter', () => el.setAttribute('data-wap-hov', ''));
    el.addEventListener('mouseleave', () => el.removeAttribute('data-wap-hov'));
}

// ============================================
// 4. PROFILE PICTURE BLUR
// ============================================
// Replace your existing applyBlur function in content.js:
function applyBlur() {
    if (!isExtensionEnabled || !isDPBlurEnabled) { removeBlur(); return; }
    injectBlurStyles();

    // FIX 1: Broaden the selector to catch Meta CDNs
    document.querySelectorAll('img[src*="whatsapp.net"], img[src*="fbcdn.net"], img[src^="blob:"], img[src^="data:image/"]').forEach(img => {
        
        // FIX 2: Define isPPS to include the new Meta image hosting domains
        const isPPS  = img.src.includes('pps.whatsapp.net') || img.src.includes('fbcdn.net') || img.src.includes('whatsapp.net/v/t');
        const inChat = img.closest('#main');

        if (isPPS && img.width > 100) {
            if (isDPBlurEnabled) img.setAttribute('data-wap-blur', 'n');
            else                 img.removeAttribute('data-wap-blur');
            attachHover(img);
            return;
        }

        if (img.width > 0 && img.width < 25) return;
        if (!isPPS && img.width > 100) return; 

        if (!isPPS && !inChat) {
            const r = img.getBoundingClientRect();
            if (r.left === 0 && r.top === 0 && r.width === 0) {
                if (!img.closest('#pane-side')) return;
            } else if (r.left > 660) return;
        }

        if (inChat && !isPPS) return; 

        const shouldBlur = inChat ? isIntenseBlurEnabled : isDPBlurEnabled;
        if (shouldBlur) img.setAttribute('data-wap-blur', inChat ? 'i' : 'n');
        else            img.removeAttribute('data-wap-blur');
        attachHover(img);
    });

    // Leave canvas and background-image logic exactly as it was
    document.querySelectorAll('canvas').forEach(canvas => {
        if (canvas.width > 150 || canvas.height > 150 || canvas.closest('#main')) return;
        const container = canvas.parentElement;
        if (!container) return;
        if (isDPBlurEnabled) container.setAttribute('data-wap-blur', 'n');
        else                 container.removeAttribute('data-wap-blur');
        attachHover(container, 'canvasHoverHandled');
    });

    document.querySelectorAll('div[style*="background-image"]').forEach(div => {
        if (div.closest('#main')) return;
        const r = div.getBoundingClientRect();
        if (r.width > 0 && r.left > 660) return;
        if (r.width > 25 && r.width < 100 && r.height > 25 && r.height < 100) {
            if (isDPBlurEnabled) div.setAttribute('data-wap-blur', 'n');
            else                 div.removeAttribute('data-wap-blur');
            attachHover(div, 'bgImgHoverHandled');
        }
    });
}

function removeBlur() {
    document.querySelectorAll('[data-wap-blur="n"], [data-wap-blur="i"]').forEach(el => {
        if (!el.dataset.wapRow && !el.dataset.wapName && !el.dataset.wapMsg && !el.dataset.wapMedia) {
            el.removeAttribute('data-wap-blur');
            el.removeAttribute('data-wap-hov');
        }
    });
}

// ============================================
// 5. NAME / GROUP BLUR
// ============================================


// ============================================
// 5. NAME / GROUP BLUR
// ============================================
function applyNameBlur() {
    if (!isExtensionEnabled || !isNameBlurEnabled) { removeNameBlur(); return; }
    injectBlurStyles();

    // 1. Left Pane Chat List Names
    document.querySelectorAll('span[title], div[title]').forEach(el => {
        if (el.closest('#main')) return; // Skip main chat here
        
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0 || r.left > 660) return;

        const fs = parseFloat(window.getComputedStyle(el).fontSize);
        if (fs < 14.5) return;

        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-name', '');
        el.style.userSelect = 'none';
        attachHover(el, 'nameBlurHandled');
    });

    // 2. Main Chat Header (The Nuclear Option)
    // Grab the direct children of the header
    const mainHeaderBoxes = document.querySelectorAll('#main header > div');
    
    // As long as the header has its usual structure, the 2nd item is the Name/Status container
    if (mainHeaderBoxes.length >= 2) {
        const infoContainer = mainHeaderBoxes[1]; 
        
        // Ensure we aren't accidentally grabbing a button container
        if (infoContainer && !infoContainer.querySelector('button')) {
            infoContainer.setAttribute('data-wap-blur', 'n');
            infoContainer.setAttribute('data-wap-name', '');
            
            // Hardware acceleration hack: forces the browser to render the blur correctly
            // even if WA uses weird flexbox or inline-display rules inside this div.
            infoContainer.style.transform = 'translateZ(0)'; 
            
            attachHover(infoContainer, 'nameBlurHandled');
        }
    }

    // 3. Absolute Fallback (Just in case WA drastically changes their header layout)
    document.querySelectorAll('#main header [data-testid="conversation-info-header-chat-title"]').forEach(el => {
        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-name', '');
        
        // Inline elements often ignore filters. Force it to behave.
        if (window.getComputedStyle(el).display === 'inline') {
            el.style.display = 'inline-block';
        }
        attachHover(el, 'nameBlurHandled');
    });
}

function removeNameBlur() {
    document.querySelectorAll('[data-wap-name]').forEach(el => {
        el.removeAttribute('data-wap-blur');
        el.removeAttribute('data-wap-hov');
        el.removeAttribute('data-wap-name');
        el.style.userSelect = '';
    });
}

// ============================================
// 6. LAST MESSAGE BLUR
// ============================================
function applyLastMsgBlur() {
    if (!isExtensionEnabled || !isLastMsgBlurEnabled) { removeLastMsgBlur(); return; }
    injectBlurStyles();

    document.querySelectorAll('span').forEach(span => {
        if (span.dataset.wapMsg) return;
        if (span.closest('#main')) return;
        if (span.closest('button, [role="tab"], [role="tablist"], [data-testid="search-container"], header')) return;

        const r = span.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.right > 660) return;  
        if (r.left < 60)  return;   

        const text = span.textContent.trim();
        if (!text) return;
        if (r.width < 30 && /^\d+$/.test(text)) return;
        if (r.right > 580 && text.length < 10) return;

        const fs = parseFloat(window.getComputedStyle(span).fontSize);
        if (fs >= 14.5) return;

        let row = span.parentElement;
        while (row && row !== document.body) {
            const rr = row.getBoundingClientRect();
            if (rr.height >= 50 && rr.width >= 180) break;
            row = row.parentElement;
        }
        if (!row || row === document.body) return;

        const rr = row.getBoundingClientRect();
        const midY = rr.top + rr.height / 2;

        if (r.top < midY) return;

        span.setAttribute('data-wap-blur', 'n');
        span.setAttribute('data-wap-msg', '');
        span.style.userSelect = 'none';
        attachHover(span, 'msgBlurHandled');
    });
}

function removeLastMsgBlur() {
    document.querySelectorAll('[data-wap-msg]').forEach(el => {
        el.removeAttribute('data-wap-blur');
        el.removeAttribute('data-wap-hov');
        el.removeAttribute('data-wap-msg');
        el.style.userSelect = '';
    });
}

// ============================================
// 7. CHATS BLUR (text messages inside open chat)
// ============================================


function applyChatsBlur() {
    if (!isExtensionEnabled || !isChatsBlurEnabled) { removeChatsBlur(); return; }
    injectBlurStyles();

    // HELPER: Upgraded to catch lazy-loaded images and ignore emojis safely
    const containsMedia = (element) => {
        // 1. Check for standard media tags
        if (element.querySelector('video, canvas, audio')) return true;
        
        // 2. Check for images, strictly ignoring WhatsApp's native emojis
        const hasRealImage = Array.from(element.querySelectorAll('img')).some(img => {
            const src = img.src || '';
            // Emojis contain 'emoji' or 'apple' in the URL. Everything else (stickers, photos) is real media.
            return !src.includes('whatsapp.net/emoji/') && !src.includes('/img/apple/');
        });

        // 3. Check for link preview thumbnails (which use CSS background images)
        const hasBgImage = element.querySelector('div[style*="background-image"]');

        return hasRealImage || hasBgImage;
    };

    // --- NEW: THE CLEANUP PASS ---
    // If a message was previously blurred as text, but a lazy-loaded photo 
    // suddenly popped in, instantly remove the text blur!
    document.querySelectorAll('#main [data-wap-row]').forEach(el => {
        if (el.tagName !== 'SPAN' && containsMedia(el)) {
            el.removeAttribute('data-wap-blur');
            el.removeAttribute('data-wap-row');
            el.removeAttribute('data-wap-hov');
        }
    });

    // 1. Target standard text messages and specific caption text
    document.querySelectorAll('#main .copyable-text, #main span.selectable-text').forEach(el => {
        if (el.dataset.wapRow) return;
        if (el.closest('footer')) return; // Ignore the typing input box
        
        // Skip blurring this specific text wrapper if it's housing media
        if (el.tagName !== 'SPAN' && containsMedia(el)) return;

        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;

        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-row', '');
        el.style.userSelect = 'none';
        attachHover(el, 'chatRowHandled');
    });

    // 2. Fallback for outer message bubbles
    document.querySelectorAll('#main [data-testid="msg-container"]').forEach(container => {
        if (container.dataset.wapRow) return;
        if (container.closest('footer')) return;
        
        // If the bubble contains media, DO NOT apply Chat Blur to the whole box.
        if (containsMedia(container)) return;

        const hasText = container.querySelector('.copyable-text, span[dir]');
        if (!hasText) return;
        if (container.querySelector('[data-wap-row]')) return; 

        const r = container.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;

        container.setAttribute('data-wap-blur', 'n');
        container.setAttribute('data-wap-row', '');
        attachHover(container, 'chatRowHandled');
    });
}
function removeChatsBlur() {
    document.querySelectorAll('[data-wap-row]').forEach(el => {
        el.removeAttribute('data-wap-blur');
        el.removeAttribute('data-wap-hov');
        el.removeAttribute('data-wap-row');
    });
}

// ============================================
// 8. MEDIA PREVIEW BLUR
// ============================================
function applyMediaBlur() {
    if (!isExtensionEnabled || !isMediaBlurEnabled) { removeMediaBlur(); return; }
    injectBlurStyles();

    document.querySelectorAll('#main img[src^="blob:"], #main img[src^="data:image/"]').forEach(img => {
        if (img.width > 0 && img.width < 50) return; 
        img.setAttribute('data-wap-blur', 'n');
        img.setAttribute('data-wap-media', '');
        attachHover(img, 'mediaBlurHandled');
    });

    document.querySelectorAll('#main video').forEach(video => {
        video.setAttribute('data-wap-blur', 'n');
        video.setAttribute('data-wap-media', '');
        attachHover(video, 'mediaVideoHandled');
    });

    document.querySelectorAll('#main div[style*="background-image"]').forEach(div => {
        const r = div.getBoundingClientRect();
        if (r.width < 50 || r.height < 50) return; 
        div.setAttribute('data-wap-blur', 'n');
        div.setAttribute('data-wap-media', '');
        attachHover(div, 'mediaBgHandled');
    });
}

function removeMediaBlur() {
    document.querySelectorAll('[data-wap-media]').forEach(el => {
        el.removeAttribute('data-wap-blur');
        el.removeAttribute('data-wap-hov');
        el.removeAttribute('data-wap-media');
    });
}

// ============================================
// 9. TEXT INPUT BLUR
// ============================================
function applyInputBlur() {
    if (!isExtensionEnabled || !isInputBlurEnabled) { removeInputBlur(); return; }
    injectBlurStyles();

    const input = document.querySelector('#main footer [contenteditable="true"]');
    if (!input) return;
    if (input.dataset.wapInputBlur) return;

    input.dataset.wapInputBlur = 'true';
    let typingMode = false; 

    const doBlur = () => {
        const ratio = blurIntensityValue / 10;
        const n = (MAX_NORMAL_BLUR * ratio).toFixed(1);
        input.style.filter = `blur(${n}px)`;
        input.style.transition = 'filter 0.2s ease';
    };

    const doClear = () => {
        input.style.filter = 'blur(0px)';
    };

    const onMouseEnter = () => {
        if (typingMode) return; 
        doClear();
    };

    const onMouseLeave = () => {
        typingMode = false; 
        doBlur();
    };

    const onFocus = () => {
        typingMode = true;  
        doBlur();
    };

    input.addEventListener('mouseenter', onMouseEnter);
    input.addEventListener('mouseleave', onMouseLeave);
    input.addEventListener('focus',      onFocus);

    doBlur();

    input._wapMouseEnterHandler = onMouseEnter;
    input._wapMouseLeaveHandler = onMouseLeave;
    input._wapFocusHandler      = onFocus;
}

function removeInputBlur() {
    const input = document.querySelector('#main footer [contenteditable="true"]');
    if (input && input.dataset.wapInputBlur) {
        input.style.filter = '';
        input.style.transition = '';
        if (input._wapMouseEnterHandler) input.removeEventListener('mouseenter', input._wapMouseEnterHandler);
        if (input._wapMouseLeaveHandler) input.removeEventListener('mouseleave', input._wapMouseLeaveHandler);
        if (input._wapFocusHandler)      input.removeEventListener('focus',      input._wapFocusHandler);
        delete input.dataset.wapInputBlur;
        delete input._wapMouseEnterHandler;
        delete input._wapMouseLeaveHandler;
        delete input._wapFocusHandler;
    }
}

function refreshInputBlur() {
    if (!isExtensionEnabled || !isInputBlurEnabled) return;
    const input = document.querySelector('#main footer [contenteditable="true"]');
    if (!input || !input.dataset.wapInputBlur) return;
    const ratio = blurIntensityValue / 10;
    const n = (MAX_NORMAL_BLUR * ratio).toFixed(1);
    if (input.style.filter !== 'blur(0px)') {
        input.style.filter = `blur(${n}px)`;
    }
}

// ============================================
// 10. OBSERVER LIFECYCLE
// ============================================
function runAllBlur() {
    if (isDPBlurEnabled || isIntenseBlurEnabled) applyBlur();
    if (isNameBlurEnabled)    applyNameBlur();
    if (isLastMsgBlurEnabled) applyLastMsgBlur();
    if (isChatsBlurEnabled)   applyChatsBlur();
    if (isMediaBlurEnabled)   applyMediaBlur();
    if (isInputBlurEnabled)   applyInputBlur();
}

// In content.js, update your startBlurring function:
function startBlurring() {
    runAllBlur(); 
    if (observer) observer.disconnect();

    observer = new MutationObserver(() => {
        clearTimeout(window.blurTimeout);
        window.blurTimeout = setTimeout(runAllBlur, 120);
    });

    if (document.body) { 
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            // FIX: Added 'class' so we catch lazy-loaded images
            attributeFilter: ['src', 'style', 'class'] 
        });
    }

    if (!window.blurInterval) {
        window.blurInterval = setInterval(runAllBlur, 1000);
    }
}
function stopBlurring() {
    if (observer) observer.disconnect();
    if (window.blurInterval) clearInterval(window.blurInterval);
    window.blurInterval = null;
    removeBlur();
    removeNameBlur();
    removeLastMsgBlur();
    removeChatsBlur();
    removeMediaBlur();
    removeInputBlur();
}

// ============================================
// 11. WHATSAPP LOCK LOGIC
// ============================================
function showLockScreen() {
    if (document.getElementById('wa-privacy-lock-screen')) return;
    clearTimeout(inactivityTimer);
    document.body.removeAttribute('data-wap-whole-blur');

    // Grab localized strings (with English fallbacks)
    const titleText = chrome.i18n.getMessage("lockScreenTitle") || "WhatsApp is Locked";
    const placeholderText = chrome.i18n.getMessage("lockScreenPlaceholder") || "Enter Password";
    const btnText = chrome.i18n.getMessage("lockScreenBtn") || "Unlock";
    const errorText = chrome.i18n.getMessage("lockScreenError") || "Incorrect Password!";

    const lockScreen = document.createElement('div');
    lockScreen.id = 'wa-privacy-lock-screen';
    lockScreen.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(46, 45, 45, 0.85); backdrop-filter: blur(15px);
        z-index: 999999; display: flex; flex-direction: column;
        align-items: center; justify-content: center;
        color: #25D366; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    `;
    lockScreen.innerHTML = `
        <h2 style="margin-bottom: 24px; font-weight: 600;">${titleText}</h2>
        <input type="password" id="wa-lock-password" placeholder="${placeholderText}"
               style="padding: 12px; border-radius: 6px; border: 1px solid #25D366; background: #2E2D2D; color: white; margin-bottom: 12px; width: 280px; outline: none; font-size: 16px;">
        <button id="wa-unlock-btn"
                style="padding: 12px 20px; background: #25D366; color: #111b21; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; width: 280px; font-size: 16px; transition: 0.2s;">
            ${btnText}
        </button>
        <p id="wa-lock-error" style="color: #ff4a4a; margin-top: 12px; display: none; font-size: 14px;">${errorText}</p>
    `;
    document.body.appendChild(lockScreen);
    document.getElementById('wa-unlock-btn').addEventListener('click', attemptUnlock);
    document.getElementById('wa-lock-password').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') attemptUnlock();
    });
    document.getElementById('wa-lock-password').focus();
}
// Replace your existing attemptUnlock function in content.js:
async function attemptUnlock() {
    const input = document.getElementById('wa-lock-password').value;
    if (!input) return;

    const hashedInput = await hashPassword(input);

    chrome.storage.local.get(['waPasswordHash'], (result) => {
        if (hashedInput === result.waPasswordHash) {
            const lockScreen = document.getElementById('wa-privacy-lock-screen');
            if (lockScreen) lockScreen.remove();
            
            isWaLocked = false;
            chrome.storage.local.set({ lockWaToggle: false });
            resetInactivityTimer();
            resetWholeWaIdleTimer();
        } else {
            document.getElementById('wa-lock-error').style.display = 'block';
            document.getElementById('wa-lock-password').value = ''; // clear input
        }
    });
}
// ============================================
// 12. INACTIVITY TIMER (For Lock)
// ============================================
function resetInactivityTimer() {
    clearTimeout(inactivityTimer);
    if (isExtensionEnabled && isAutoLockEnabled && !isWaLocked) {
        inactivityTimer = setTimeout(() => {
            // FIX: Check for waPasswordHash instead of waPassword
            chrome.storage.local.get(['waPasswordHash'], (result) => {
                if (result.waPasswordHash) {
                    isWaLocked = true;
                    chrome.storage.local.set({ lockWaToggle: true }, () => showLockScreen());
                }
            });
        }, inactivityTimeMs);
    }
}

// ============================================
// 13. WHOLE WA IDLE BLUR
// ============================================
function resetWholeWaIdleTimer() {
    clearTimeout(wholeWaIdleTimer);
    
    // Immediately clear blur when user moves mouse/types
    if (document.body) {
         document.body.removeAttribute('data-wap-whole-blur');
    }

    if (isExtensionEnabled && isWholeWaBlurIdleEnabled && !isWaLocked) {
        wholeWaIdleTimer = setTimeout(() => {
            if (document.body) document.body.setAttribute('data-wap-whole-blur', 'true');
        }, wholeWaIdleTimeMs);
    }
}

// Global Activity Listeners
['mousemove', 'mousedown', 'keypress', 'scroll', 'touchstart'].forEach(evt => {
    document.addEventListener(evt, () => {
        if (!isWaLocked) {
            resetInactivityTimer();
            resetWholeWaIdleTimer();
        }
    }, { passive: true });
});
// ============================================
// 14. MANUAL LOCK SHORTCUT (Ctrl/Cmd + Shift + L)
// ============================================
document.addEventListener('keydown', (event) => {
    // 1. Check if (Ctrl OR Cmd) AND Shift AND the 'L' key are pressed simultaneously
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === 'KeyL') {
        
        // 2. Query storage to check if a password has actually been set up
        chrome.storage.local.get(['waPasswordHash'], (result) => {
            
            // 3. Only proceed if the extension is ON, a password exists, and it isn't already locked
            if (isExtensionEnabled && result.waPasswordHash && !isWaLocked) {
                
                // 4. Prevent the browser's default behavior for this specific combo
                event.preventDefault(); 
                
                // 5. Update state and trigger the lock screen
                isWaLocked = true;
                chrome.storage.local.set({ lockWaToggle: true }, () => {
                    showLockScreen();
                });
            }
        });
    }
});
// ============================================
// BUG FIX: WAIT FOR DOM TO LOAD
// ============================================
// If we run loadSettings at "document_start", document.body is null and the observer crashes.
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadSettings);
} else {
    loadSettings();
}