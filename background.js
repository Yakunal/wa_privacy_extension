chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === chrome.runtime.OnInstalledReason.INSTALL) {
        
        // 1. Set the default states
        chrome.storage.local.set({
            extensionEnabled: true,       
            blurIntensity: 7,             
            profilePictureBlur: true,     
            intenseBlurFeature: true      
        });

        // 2. Refresh any already-open WhatsApp tabs so scripts inject properly
        chrome.tabs.query({ url: "*://web.whatsapp.com/*" }, (tabs) => {
            for (let tab of tabs) {
                chrome.tabs.reload(tab.id);
            }
        });

        // 3. Open your landing page
        chrome.tabs.create({ url: "https://yakunal.github.io/whatsapp-privacy-extension/" });
    }
});