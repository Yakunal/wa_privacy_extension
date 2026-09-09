// ============================================
// POPUP SCRIPT - EXTENSION SETTINGS CONTROLLER
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // --- 1. RUN LOCALIZATION ENGINE ---
    localizeUI();

    // --- 2. CHECK REVIEW ELIGIBILITY SYSTEM ---
    const normalUi = document.getElementById('normal-ui');
    const notOpenUi = document.getElementById('not-open-ui');
    const reviewUi = document.getElementById('review-ui');

    chrome.storage.local.get(['reviewStatus', 'nextReviewTimestamp', 'installTimestamp'], (res) => {
        const now = Date.now();
        
        // Setup initial install timestamp if it doesn't exist (triggers review panel after 3 days)
      // Setup initial install timestamp (triggers review panel after 1 HOUR)
        if (!res.installTimestamp) {
            chrome.storage.local.set({ installTimestamp: now, nextReviewTimestamp: now + (60 * 60 * 1000) });
            checkWhatsAppTabs();
            return;
        }

        if (res.reviewStatus === 'completed') {
            checkWhatsAppTabs();
        } else if (res.nextReviewTimestamp && now >= res.nextReviewTimestamp) {
            // Display the review screen instead of settings
            if (normalUi) normalUi.style.display = 'none';
            if (notOpenUi) notOpenUi.style.display = 'none';
            if (reviewUi) reviewUi.style.display = 'flex';
        } else {
            checkWhatsAppTabs();
        }
    });

    function checkWhatsAppTabs() {
        chrome.tabs.query({ url: "*://web.whatsapp.com/*" }, (tabs) => {
            if (tabs.length === 0) {
                if (normalUi) normalUi.style.display = 'none';
                if (notOpenUi) notOpenUi.style.display = 'flex';
            } else {
                if (normalUi) normalUi.style.display = 'flex';
                if (notOpenUi) notOpenUi.style.display = 'none';
            }
        });
    }

    // --- 3. REVIEW SCREEN BUTTON INTERACTION LOGIC ---
    const reviewNowBtn = document.getElementById('review-now-btn');
    const reviewLaterBtn = document.getElementById('review-later-btn');

    if (reviewNowBtn) {
        reviewNowBtn.addEventListener('click', () => {
            chrome.storage.local.set({ reviewStatus: 'completed' }, () => {
                chrome.tabs.create({ url: 'https://chromewebstore.google.com/detail/mbbjlemibgmlklcjopkdoocegdgopigf/reviews' });
                if (reviewUi) reviewUi.style.display = 'none';
                checkWhatsAppTabs();
            });
        });
    }
if (reviewLaterBtn) {
        reviewLaterBtn.addEventListener('click', () => {
            // Prompt again in exactly 3 days
            const targetTime = Date.now() + (3 * 24 * 60 * 60 * 1000);
            chrome.storage.local.set({ reviewStatus: 'later', nextReviewTimestamp: targetTime }, () => {
                if (reviewUi) reviewUi.style.display = 'none';
                checkWhatsAppTabs();
            });
        });
    }
    // Event listener for the "Open WhatsApp Web" button
    const openWaBtn = document.getElementById('open-wa-btn');
    if (openWaBtn) {
        openWaBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: 'https://web.whatsapp.com/' });
        });
    }

    attachEventListeners();
    loadSavedSettings();
});

// ============================================
// LOCALIZATION ENGINE
// ============================================
function localizeUI() {
    document.querySelectorAll('[data-i18n]').forEach(element => {
        const key = element.getAttribute('data-i18n');
        const translation = chrome.i18n.getMessage(key);
        if (translation) {
            element.textContent = translation;
        }
    });
}

// ============================================
// EVENT LISTENERS
// ============================================

async function hashPassword(password) {
    const msgBuffer = new TextEncoder().encode(password);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function attachEventListeners() {
    const powerButton = document.getElementById('powerButton');
    const powerIconSection = document.getElementById('powerIconSection');
    const blurIntensity = document.getElementById('blurIntensity');
    
    const profileBlurCheckbox = document.getElementById('profilePictureBlur');
    if (profileBlurCheckbox) {
        profileBlurCheckbox.addEventListener('change', (e) => {
            handleToggleChange('profilePictureBlur', e.target.checked);
            updateDependencyUI(e.target.checked); 
        });
    }

    const stealthArrowBtn = document.getElementById('stealthArrowBtn');
    const stealthMenu = document.getElementById('stealthMenu');
    const stealthArrow = document.getElementById('stealthArrow');

    if (stealthArrowBtn && stealthMenu) {
        stealthArrowBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if(inactivityMenu) { inactivityMenu.classList.remove('show'); inactivityArrow.classList.remove('open'); }
            if(idleBlurMenu) { idleBlurMenu.classList.remove('show'); idleBlurArrow.classList.remove('open'); }

            stealthMenu.classList.toggle('open');
            stealthArrow.classList.toggle('open');
        });
    }

    const inactivityArrow = document.getElementById('inactivityArrow');
    const inactivityMenu = document.getElementById('inactivityMenu');
    const inactivityText = document.getElementById('inactivityText');

    if (inactivityArrow && inactivityMenu) {
        inactivityArrow.addEventListener('click', (e) => {
            e.stopPropagation(); 
            if(idleBlurMenu) { idleBlurMenu.classList.remove('show'); idleBlurArrow.classList.remove('open'); }
            if(stealthMenu) { stealthMenu.classList.open = false; stealthArrow.classList.remove('open'); }
            
            inactivityMenu.classList.toggle('show');
            inactivityArrow.classList.toggle('open');
        });

        const items = inactivityMenu.querySelectorAll('.dropdown-item');
        items.forEach(item => {
            item.addEventListener('click', (e) => {
                let selectedTime = e.target.getAttribute('data-time');
                
                if (selectedTime === 'custom') {
                    const customMsg = chrome.i18n.getMessage("promptCustomIdle") || "Please enter your desired idle time (in minutes):";
                    const customInput = window.prompt(customMsg);
                    if (customInput && !isNaN(customInput) && Number(customInput) > 0) {
                        selectedTime = customInput;
                    } else {
                        const errorMsg = chrome.i18n.getMessage("errorValidNumber") || "Please enter a valid number of minutes.";
                        if (customInput !== null) alert(errorMsg);
                        return; 
                    }
                }

                chrome.storage.local.set({ inactivityTime: Number(selectedTime) }, () => {
                    let displayTime = selectedTime === '0.5' ? '30s' : `${selectedTime}m`;
                    const baseText = chrome.i18n.getMessage("lockInactivityBase") || "Lock After Inactivity";
                    inactivityText.textContent = `${baseText} (${displayTime})`;
                    sendMessageToContent('updateInactivityTime', Number(selectedTime));
                });
            });
        });
    }

    const idleBlurArrow = document.getElementById('idleBlurArrow');
    const idleBlurMenu = document.getElementById('idleBlurMenu');
    const idleBlurText = document.getElementById('idleBlurText');

    if (idleBlurArrow && idleBlurMenu) {
        idleBlurArrow.addEventListener('click', (e) => {
            e.stopPropagation(); 
            if(inactivityMenu) { inactivityMenu.classList.remove('show'); inactivityArrow.classList.remove('open'); }
            if(stealthMenu) { stealthMenu.classList.remove('open'); stealthArrow.classList.remove('open'); }

            idleBlurMenu.classList.toggle('show');
            idleBlurArrow.classList.toggle('open');
        });

        const idleItems = idleBlurMenu.querySelectorAll('.dropdown-item');
        idleItems.forEach(item => {
            item.addEventListener('click', (e) => {
                let selectedSeconds = e.target.getAttribute('data-time');

                if (selectedSeconds === 'custom') {
                    const customMsg = chrome.i18n.getMessage("promptCustomIdleSeconds") || "Enter idle time in minutes (e.g., 0.5 for 30s, 1 for 1m):";
                    const customInput = window.prompt(customMsg);
                    if (customInput && !isNaN(customInput) && Number(customInput) > 0) {
                        selectedSeconds = Number(customInput) * 60; 
                    } else {
                        const errorMsg = chrome.i18n.getMessage("errorValidNumber") || "Please enter a valid number.";
                        if (customInput !== null) alert(errorMsg);
                        return;
                    }
                } else {
                    selectedSeconds = Number(selectedSeconds);
                }

                chrome.storage.local.set({ wholeWaIdleTime: selectedSeconds }, () => {
                    let displayTime = selectedSeconds < 60 ? `${selectedSeconds}s` : `${parseFloat((selectedSeconds/60).toFixed(2))}m`;
                    const baseText = chrome.i18n.getMessage("idleTimeBase") || "Idle Time";
                    idleBlurText.textContent = `${baseText} (${displayTime})`;
                    sendMessageToContent('updateWholeWaIdleTime', selectedSeconds);
                });
            });
        });
    }

    if (stealthMenu) stealthMenu.addEventListener('click', e => e.stopPropagation());
    if (inactivityMenu) inactivityMenu.addEventListener('click', e => e.stopPropagation());
    if (idleBlurMenu) idleBlurMenu.addEventListener('click', e => e.stopPropagation());

    document.addEventListener('click', () => {
        if(inactivityMenu) inactivityMenu.classList.remove('show');
        if(inactivityArrow) inactivityArrow.classList.remove('open');
        if(idleBlurMenu) idleBlurMenu.classList.remove('show');
        if(idleBlurArrow) idleBlurArrow.classList.remove('open');
        if(stealthMenu) stealthMenu.classList.remove('open');
        if(stealthArrow) stealthArrow.classList.remove('open');
    });

    const lockWaCheckbox = document.getElementById('lockWaToggle');
    if (lockWaCheckbox) {
        lockWaCheckbox.addEventListener('change', async (e) => {
            const isChecked = e.target.checked;
            
            if (isChecked) {
                chrome.storage.local.get(['waPasswordHash'], async (result) => {
                    if (!result.waPasswordHash) {
                        const prompt1 = chrome.i18n.getMessage("promptSetPass") || "Set your new WhatsApp Lock password:";
                        const pass1 = window.prompt(prompt1);
                        if (!pass1) { e.target.checked = false; return; }
                        
                        const prompt2 = chrome.i18n.getMessage("promptConfirmPass") || "Confirm your new password:";
                        const pass2 = window.prompt(prompt2);
                        if (pass1 !== pass2) {
                            const errorMatch = chrome.i18n.getMessage("errorPassMismatch") || "Passwords do not match! Lock not enabled.";
                            alert(errorMatch);
                            e.target.checked = false; return;
                        }
                        
                        const hashedPass = await hashPassword(pass1);
                        chrome.storage.local.set({ waPasswordHash: hashedPass, lockWaToggle: true }, () => {
                            sendMessageToContent('lockWaToggle', true);
                        });
                    } else {
                        handleToggleChange('lockWaToggle', true);
                    }
                });
            } else {
                chrome.storage.local.get(['waPasswordHash'], async (result) => {
                    if (result.waPasswordHash) {
                        const promptUnlock = chrome.i18n.getMessage("promptDisableLock") || "Enter your password to disable WhatsApp Lock:";
                        const pass = window.prompt(promptUnlock);
                        if (!pass) { e.target.checked = true; return; }
                        
                        const hashedInput = await hashPassword(pass);
                        if (hashedInput === result.waPasswordHash) {
                            handleToggleChange('lockWaToggle', false);
                        } else {
                            const errorWrong = chrome.i18n.getMessage("errorWrongPass") || "Incorrect password!";
                            alert(errorWrong);
                            e.target.checked = true; 
                        }
                    } else {
                        handleToggleChange('lockWaToggle', false);
                    }
                });
            }
        });
    }

    const otherCheckboxes = [
        'stealthHideOnline', 'stealthHideReceipts', 'stealthHideTyping',
        'intenseBlurFeature', 'lockInactivityFeature',
        'intenseProfileBlur', 'userNameBlur', 'chatsBlur', 
        'mediaPreviewBlur', 'blurOnIdle' , 'blurLastMessage'
    ];

    if (powerButton) powerButton.addEventListener('click', (e) => { e.preventDefault(); handlePowerButton(); });
    if (powerIconSection) powerIconSection.addEventListener('click', (e) => { e.preventDefault(); handlePowerButton(); });

    otherCheckboxes.forEach(id => {
        const checkbox = document.getElementById(id);
        if (checkbox) {
            checkbox.addEventListener('change', (e) => {
                handleToggleChange(id, e.target.checked);
            });
        }
    });

    if (blurIntensity) {
        blurIntensity.addEventListener('input', (e) => { handleSliderChange('blurIntensity', e.target.value); });
        blurIntensity.addEventListener('change', (e) => { handleSliderChange('blurIntensity', e.target.value); });
    }

    const reviewBtn = document.getElementById('reviewButton');
    if (reviewBtn) {
        reviewBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: 'https://chromewebstore.google.com/detail/mbbjlemibgmlklcjopkdoocegdgopigf/reviews' });
        });
    }

    const coffeeBtn = document.getElementById('coffeeButton');
    if (coffeeBtn) {
        coffeeBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: 'https://yakunal.github.io/whatsapp-privacy-extension/support.html' });
        });
    }
}

// ============================================
// LOGIC HANDLERS
// ============================================

function updateDependencyUI(isMainProfileBlurOn) {
    const intenseCheckbox = document.getElementById('intenseBlurFeature');
    const intenseContainer = intenseCheckbox?.closest('.mini-checkbox');
    
    if (intenseCheckbox && intenseContainer) {
        if (isMainProfileBlurOn) {
            intenseCheckbox.disabled = false;
            intenseContainer.style.opacity = '1';
            intenseContainer.style.cursor = 'pointer';
        } else {
            intenseCheckbox.disabled = true;
            intenseCheckbox.checked = false; 
            intenseContainer.style.opacity = '0.4';
            intenseContainer.style.cursor = 'not-allowed';
            handleToggleChange('intenseBlurFeature', false);
        }
    }
}

function handlePowerButton() {
    chrome.storage.local.get(['extensionEnabled', 'lockWaToggle', 'waPasswordHash'], async (result) => {
        const isCurrentlyEnabled = result.extensionEnabled !== false;
        const isLockActive = result.lockWaToggle === true;

        if (isCurrentlyEnabled && isLockActive && result.waPasswordHash) {
            const promptPower = chrome.i18n.getMessage("promptDisableExt") || "Enter your password to disable the extension:";
            const pass = window.prompt(promptPower);
            if (!pass) return;
            
            const hashedInput = await hashPassword(pass);
            if (hashedInput !== result.waPasswordHash) {
                const errorWrong = chrome.i18n.getMessage("errorWrongPass") || "Incorrect password!";
                alert(errorWrong);
                return; 
            }
        }

        const newState = !isCurrentlyEnabled;
        const storageUpdates = { extensionEnabled: newState };

        if (newState === false) {
            storageUpdates.lockWaToggle = false;
        }

        chrome.storage.local.set(storageUpdates, () => {
            updatePowerButtonUI(newState);
            sendMessageToContent('toggleExtension', newState);
            
            if (newState === false) {
                const lockCheckbox = document.getElementById('lockWaToggle');
                if (lockCheckbox) lockCheckbox.checked = false;
                sendMessageToContent('lockWaToggle', false);
            }
        });
    });
}

function handleToggleChange(settingId, value) {
    const data = {};
    data[settingId] = value;
    chrome.storage.local.set(data, () => sendMessageToContent(settingId, value));
}

function handleSliderChange(setting, value) {
    chrome.storage.local.set({ [setting]: value }, () => sendMessageToContent('updateBlurIntensity', value));
}

function sendMessageToContent(actionName, stateValue) {
    chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }, (tabs) => {
        tabs.forEach(tab => {
            chrome.tabs.sendMessage(tab.id, {
                action: actionName,
                enabled: stateValue
            }).catch(() => console.log('WA tab not active'));
        });
    });
}

// ============================================
// UI UPDATES
// ============================================

function updatePowerButtonUI(isEnabled) {
    const powerIconLarge = document.querySelector('.power-icon-large');
    if (powerIconLarge) {
        if (isEnabled) {
            powerIconLarge.classList.add('active'); 
        } else {
            powerIconLarge.classList.remove('active'); 
        }
    }
    
    const stealthSubIds = ['stealthHideOnline', 'stealthHideReceipts', 'stealthHideTyping'];
    stealthSubIds.forEach(id => {
        const checkbox = document.getElementById(id);
        const container = checkbox?.closest('.wa-checkbox-container');
        const textLabel = container?.previousElementSibling; 

        if (checkbox && container && textLabel) {
            checkbox.disabled = !isEnabled;
            container.style.opacity = isEnabled ? '1' : '0.4';
            container.style.cursor = isEnabled ? 'pointer' : 'not-allowed';
            textLabel.style.opacity = isEnabled ? '1' : '0.4';
        }
    });
}

function loadSavedSettings() {
    chrome.storage.local.get(null, (result) => {
        const extensionEnabled = result.extensionEnabled !== false;
        updatePowerButtonUI(extensionEnabled);

        const ids = [
            'profilePictureBlur', 'intenseBlurFeature', 'lockInactivityFeature',
            'lockWaToggle', 'intenseProfileBlur', 'userNameBlur', 
            'chatsBlur', 'mediaPreviewBlur', 'blurOnIdle', 'blurLastMessage',
            'stealthHideOnline', 'stealthHideReceipts', 'stealthHideTyping'
        ];

        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.checked = !!result[id];
        });

        const intensity = document.getElementById('blurIntensity');
        if (intensity) intensity.value = result.blurIntensity || 5;

        updateDependencyUI(!!result.profilePictureBlur);

        const inactivityText = document.getElementById('inactivityText');
        if (inactivityText) {
            const savedTime = result.inactivityTime || 1; 
            let displayTime = savedTime === 0.5 ? '30s' : `${savedTime}m`;
            const baseText = chrome.i18n.getMessage("lockInactivityBase") || "Lock After Inactivity";
            inactivityText.textContent = `${baseText} (${displayTime})`;
        }

        const idleBlurText = document.getElementById('idleBlurText');
        if (idleBlurText) {
            const savedIdleTime = result.wholeWaIdleTime !== undefined ? result.wholeWaIdleTime : 5; 
            let displayTime = savedIdleTime < 60 ? `${savedIdleTime}s` : `${parseFloat((savedIdleTime/60).toFixed(2))}m`;
            const baseText = chrome.i18n.getMessage("idleTimeBase") || "Idle Time";
            idleBlurText.textContent = `${baseText} (${displayTime})`;
        }
    });
}