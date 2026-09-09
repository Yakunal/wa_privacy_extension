// stealth.js - Runs in the MAIN world to intercept WebSockets
(function() {
    const originalSend = WebSocket.prototype.send;
    window.stealthConfig = { extensionOn: true, online: false, receipts: false, typing: false };

    WebSocket.prototype.send = function(data) {
        // Rule: Extension main power must be ON
        if (window.stealthConfig.extensionOn) {
            const strData = typeof data === 'string' ? data : new TextDecoder().decode(data);
            
            if (window.stealthConfig.online && strData.includes('presence') && strData.includes('available')) return;
            if (window.stealthConfig.typing && strData.includes('chatstate') && strData.includes('composing')) return;
            if (window.stealthConfig.receipts && strData.includes('read') && strData.includes('receipt')) return;
        }
        return originalSend.apply(this, arguments);
    };

    window.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'UPDATE_STEALTH_CONFIG') {
            window.stealthConfig = event.data.config;
        }
    });
})();
console.log("👻 Stealth Mode Interceptor Loaded Natively!");