console.log("✅ WA Privacy: Content Script Initializing");

// ============================================
// STATE VARIABLES
// ============================================
let isExtensionEnabled       = true;
let isDPBlurEnabled          = true;   // Profile Picture Blur        (storage: profilePictureBlur)
let isNameBlurEnabled        = false;  // User Name/Group Blur        (storage: intenseProfileBlur)
let isLastMsgBlurEnabled     = true;   // Blur Last Message           (storage: blurLastMessage)
let isChatsBlurEnabled       = true;   // Chats Blur (row)            (storage: userNameBlur)
let isMediaBlurEnabled       = true;   // Media Preview Blur          (storage: chatsBlur)
let isInputBlurEnabled       = false;  // Text Input Blur             (storage: blurOnIdle)
let isWholeWaBlurIdleEnabled = false;  // Whole WA Idle Blur          (storage: mediaPreviewBlur)
let blurIntensityValue       = 5;
let isWaLocked               = false;
let observer                 = null;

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
        const target = document.head || document.documentElement;
        if (target) target.appendChild(el);
    }
    if (!isExtensionEnabled) {
        if (el.textContent !== '') el.textContent = '';
        return;
    }

    const ratio = blurIntensityValue / 10;
    const n = (MAX_NORMAL_BLUR  * ratio).toFixed(1);
    const i = (MAX_INTENSE_BLUR * ratio).toFixed(1);

    let css = `
        /* Base attribute-based blur rules */
        [data-wap-blur="n"]:not([data-wap-hov]):not(:hover)   { filter: blur(${n}px) !important; }
        [data-wap-blur="i"]:not([data-wap-hov]):not(:hover)   { filter: blur(${i}px) !important; }
        [data-wap-blur="row"]:not([data-wap-hov]):not(:hover) { filter: blur(${n}px) !important; }
        [data-wap-blur][data-wap-hov],
        [data-wap-blur]:hover             { filter: blur(0px)    !important; transition: filter 0.1s ease !important; }
        body[data-wap-whole-blur="true"] #app { filter: blur(${i}px) !important; transition: filter 0.3s ease !important; }
    `;

    // 1. Profile Picture Blur (Chat list, Sidebar header, Active Chat Header, Drawers, Status, Dialogs, In-chat sender avatars)
    if (isDPBlurEnabled) {
        css += `
            /* Profile Pictures: PPS CDN, Meta CDNs, Chat list, Drawers, Status, Dialogs */
            img[src*="pps.whatsapp.net"]:not([data-wap-hov]),
            img[src*="whatsapp.net"]:not([data-wap-hov]):not(#main [data-testid="msg-container"] img:not([data-testid*="avatar"]):not([data-testid="avatar"])),
            img[src*="fbcdn.net"]:not([data-wap-hov]):not(#main [data-testid="msg-container"] img:not([data-testid*="avatar"]):not([data-testid="avatar"])),
            img[src^="blob:"]:not([data-wap-hov]):not(#main [data-testid="msg-container"] img:not([data-testid*="avatar"]):not([data-testid="avatar"])):not([data-testid="media-image"] img):not([data-testid="media-zoomable"] img):not([data-testid="media-url-provider"] img),
            image[href*="whatsapp.net"]:not([data-wap-hov]),
            image[href*="fbcdn.net"]:not([data-wap-hov]),
            image[href^="blob:"]:not([data-wap-hov]),
            image[*|href*="whatsapp.net"]:not([data-wap-hov]),
            image[*|href*="fbcdn.net"]:not([data-wap-hov]),
            image[*|href^="blob:"]:not([data-wap-hov]),
            image[xlink\\:href*="whatsapp.net"]:not([data-wap-hov]),
            image[xlink\\:href*="fbcdn.net"]:not([data-wap-hov]),
            image[xlink\\:href^="blob:"]:not([data-wap-hov]),

            /* Chat list avatars (#pane-side): image elements in standard, status ring, and disappearing message avatars */
            #pane-side [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            #pane-side [data-testid*="avatar"] img:not([data-wap-hov]),
            #pane-side [data-testid*="avatar"] image:not([data-wap-hov]),
            #pane-side [data-testid*="status"] img:not([data-wap-hov]),
            #pane-side [data-testid*="status"] image:not([data-wap-hov]),
            #pane-side [data-testid="status-v3-avatar"] img:not([data-wap-hov]),
            #pane-side [data-testid="status-v3-avatar"] image:not([data-wap-hov]),
            #pane-side button[aria-label*="status" i] img:not([data-wap-hov]),
            #pane-side button[aria-label*="status" i] image:not([data-wap-hov]),
            #pane-side div[role="button"][aria-label*="status" i] img:not([data-wap-hov]),
            #pane-side div[role="button"][aria-label*="status" i] image:not([data-wap-hov]),
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            #pane-side div[role="gridcell"]:first-child img:not([data-wap-hov]):not([class*="emoji"]):not([data-plain-text]),
            #pane-side div[role="gridcell"]:first-child image:not([data-wap-hov]),
            #pane-side [role="row"] > div > div:first-child img:not([data-wap-hov]):not([class*="emoji"]):not([data-plain-text]),
            #pane-side [role="row"] > div > div:first-child image:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] canvas:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] div[style*="background-image"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] span[data-icon*="default"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] span[data-icon="community"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] span[data-icon="newsletter"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] span[data-icon="avatar"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] span[data-icon="avatar-ph"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] span[data-icon="bot"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] [data-testid="default-user"]:not([data-wap-hov]),
            #pane-side [data-testid="cell-frame-icon"] [data-testid="default-group"]:not([data-wap-hov]),
            header [role="button"] img:not([data-wap-hov]),
            header [role="button"] image:not([data-wap-hov]),
            header [role="button"] span[data-icon]:not([data-wap-hov]),
            header [data-testid="chat-avatar"] img:not([data-wap-hov]),
            header [data-testid="chat-avatar"] image:not([data-wap-hov]),
            header [data-testid*="avatar"] img:not([data-wap-hov]),
            header [data-testid*="avatar"] image:not([data-wap-hov]),
            header img[src*="whatsapp.net"]:not([data-wap-hov]),
            header img[src*="fbcdn.net"]:not([data-wap-hov]),
            header img[src^="blob:"]:not([data-wap-hov]),
            div[data-testid="status-item"] [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            div[data-testid="status-item"] [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            [data-testid="status-thumbnail"] img:not([data-wap-hov]),
            [data-testid="status-thumbnail"] image:not([data-wap-hov]),
            [data-testid="status-thumbnail"] canvas:not([data-wap-hov]),
            [data-testid="status-thumbnail"] div[style*="background-image"]:not([data-wap-hov]),
            div[data-testid="channel-item"] img:not([data-wap-hov]),
            div[data-testid="channel-item"] image:not([data-wap-hov]),
            div[data-testid="community-item"] img:not([data-wap-hov]),
            div[data-testid="community-item"] image:not([data-wap-hov]),
            [data-testid*="drawer"] [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            [data-testid*="drawer"] [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            [data-testid*="drawer"] [data-testid="cell-frame-icon"] canvas:not([data-wap-hov]),
            [data-testid*="drawer"] span[data-icon*="default"]:not([data-wap-hov]),
            [data-testid*="drawer"] span[data-icon="avatar"]:not([data-wap-hov]),
            [data-testid*="drawer"] img:not([data-wap-hov]):not([data-testid*="media-"] img):not([data-testid*="gallery"] img),
            [data-testid*="drawer"] image:not([data-wap-hov]),
            [data-testid="chat-info-drawer"] img:not([data-wap-hov]):not([data-testid*="media-"] img),
            [data-testid="chat-info-drawer"] image:not([data-wap-hov]),
            [data-testid="chat-info-drawer"] canvas:not([data-wap-hov]),
            [data-testid="chat-info-drawer"] span[data-icon*="default"]:not([data-wap-hov]),
            [data-testid="drawer-left"] img:not([data-wap-hov]),
            [data-testid="drawer-left"] image:not([data-wap-hov]),
            [data-testid="drawer-right"] img:not([data-wap-hov]):not([data-testid*="media-"] img),
            [data-testid="drawer-right"] image:not([data-wap-hov]),
            [data-testid="drawer-right"] canvas:not([data-wap-hov]),
            [data-testid="drawer-right"] span[data-icon*="default"]:not([data-wap-hov]),
            [data-testid="contact-info"] img:not([data-wap-hov]),
            [data-testid="contact-info"] image:not([data-wap-hov]),
            [data-testid="group-info-drawer"] img:not([data-wap-hov]):not([data-testid*="media-"] img),
            [data-testid="group-info-drawer"] image:not([data-wap-hov]),
            div[role="region"] [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            div[role="region"] [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            div[role="dialog"] [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            div[role="dialog"] [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            div[role="dialog"] [data-testid*="avatar"] img:not([data-wap-hov]),
            div[role="dialog"] [data-testid*="avatar"] image:not([data-wap-hov]),
            div[role="dialog"] img[src*="pps.whatsapp.net"]:not([data-wap-hov]),
            div[role="dialog"] img[src*="whatsapp.net"]:not([data-wap-hov]),
            div[role="dialog"] img[src*="fbcdn.net"]:not([data-wap-hov]),
            div[role="dialog"] img[src^="blob:"]:not([data-wap-hov]):not([data-testid="media-image"] img):not([data-testid="media-zoomable"] img),
            div[role="dialog"] image:not([data-wap-hov]),
            div[data-testid="popover"] [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            div[data-testid="popover"] [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            div[data-testid="popover"] img:not([data-wap-hov]),
            div[data-testid="popover"] image:not([data-wap-hov]),
            div[data-testid="visual-preview-modal"] img:not([data-wap-hov]),
            div[data-testid="visual-preview-modal"] image:not([data-wap-hov]) {
                filter: blur(${n}px) !important;
            }

            /* Profile Pictures Hover Reveal: ONLY when hovering directly on the avatar / icon container */
            [data-wap-dp][data-wap-hov],
            [data-wap-dp]:hover,
            #pane-side [data-wap-dp][data-wap-hov],
            #pane-side [data-wap-dp]:hover,
            #pane-side img[data-wap-hov],
            #pane-side image[data-wap-hov],
            #pane-side [data-testid="cell-frame-icon"] image[data-wap-hov],
            #pane-side [data-testid="cell-frame-icon"] img[data-wap-hov],
            #pane-side [data-testid="cell-frame-icon"][data-wap-hov] img,
            #pane-side [data-testid="cell-frame-icon"][data-wap-hov] image,
            #pane-side [data-testid="cell-frame-icon"] [data-wap-hov],
            #pane-side button[aria-label*="status" i] image[data-wap-hov],
            #pane-side button[aria-label*="status" i] img[data-wap-hov],
            #pane-side button[aria-label*="status" i][data-wap-hov] image,
            #pane-side button[aria-label*="status" i][data-wap-hov] img,
            #pane-side button[aria-label*="status" i]:hover image,
            #pane-side button[aria-label*="status" i]:hover img,
            #pane-side div[role="button"][aria-label*="status" i] image[data-wap-hov],
            #pane-side div[role="button"][aria-label*="status" i] img[data-wap-hov],
            #pane-side div[role="button"][aria-label*="status" i][data-wap-hov] image,
            #pane-side div[role="button"][aria-label*="status" i][data-wap-hov] img,
            #pane-side div[role="button"][aria-label*="status" i]:hover image,
            #pane-side div[role="button"][aria-label*="status" i]:hover img,
            #pane-side [role="row"] > div > div:first-child image[data-wap-hov],
            #pane-side [role="row"] > div > div:first-child img[data-wap-hov],
            #pane-side [role="row"] > div > div:first-child[data-wap-hov] image,
            #pane-side [role="row"] > div > div:first-child[data-wap-hov] img,
            #pane-side [role="row"] > div > div:first-child:hover image,
            #pane-side [role="row"] > div > div:first-child:hover img,
            #pane-side [role="row"] [data-testid="cell-frame-icon"] image[data-wap-hov],
            #pane-side [role="row"] [data-testid="cell-frame-icon"] img[data-wap-hov],
            #pane-side [role="row"] [data-testid="cell-frame-icon"][data-wap-hov] image,
            #pane-side [role="row"] [data-testid="cell-frame-icon"][data-wap-hov] img,
            #pane-side [role="row"] [data-testid="cell-frame-icon"]:hover image,
            #pane-side [role="row"] [data-testid="cell-frame-icon"]:hover img,
            #pane-side [role="row"] button[aria-label*="status" i] image[data-wap-hov],
            #pane-side [role="row"] button[aria-label*="status" i] img[data-wap-hov],
            #pane-side [role="row"] button[aria-label*="status" i][data-wap-hov] image,
            #pane-side [role="row"] button[aria-label*="status" i][data-wap-hov] img,
            #pane-side [role="row"] button[aria-label*="status" i]:hover image,
            #pane-side [role="row"] button[aria-label*="status" i]:hover img,
            #pane-side [role="row"] div[role="button"][aria-label*="status" i] image[data-wap-hov],
            #pane-side [role="row"] div[role="button"][aria-label*="status" i] img[data-wap-hov],
            #pane-side [role="row"] div[role="button"][aria-label*="status" i][data-wap-hov] image,
            #pane-side [role="row"] div[role="button"][aria-label*="status" i][data-wap-hov] img,
            #pane-side [role="row"] div[role="button"][aria-label*="status" i]:hover image,
            #pane-side [role="row"] div[role="button"][aria-label*="status" i]:hover img,
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"] image[data-wap-hov],
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"] img[data-wap-hov],
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"][data-wap-hov] image,
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"][data-wap-hov] img,
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"]:hover image,
            #pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"]:hover img,
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"] image[data-wap-hov],
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"] img[data-wap-hov],
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"][data-wap-hov] image,
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"][data-wap-hov] img,
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"]:hover image,
            #pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"]:hover img,
            #pane-side [data-testid*="avatar"][data-wap-hov] img,
            #pane-side [data-testid*="avatar"][data-wap-hov] image,
            #pane-side [data-testid="cell-frame-icon"] span[data-icon][data-wap-hov],
            #pane-side [data-testid="cell-frame-icon"][data-wap-hov] span[data-icon],
            #pane-side [data-testid="cell-frame-icon"][data-wap-hov] span,
            #pane-side [data-testid="cell-frame-icon"][data-wap-hov] [data-testid="default-user"],
            #pane-side [data-testid="cell-frame-icon"][data-wap-hov] [data-testid="default-group"],
            #pane-side [data-testid="cell-frame-icon"] [data-testid="default-user"][data-wap-hov],
            #pane-side [data-testid="cell-frame-icon"] [data-testid="default-group"][data-wap-hov],
            #pane-side [data-testid="cell-frame-icon"] span[data-icon]:hover,
            #pane-side [data-testid="cell-frame-icon"]:hover span[data-icon],
            #pane-side [data-testid="cell-frame-icon"]:hover [data-testid="default-user"],
            #pane-side [data-testid="cell-frame-icon"]:hover [data-testid="default-group"],
            #main [data-wap-dp][data-wap-hov],
            #main [data-wap-dp]:hover,
            #main img[data-wap-hov],
            #main image[data-wap-hov],
            #main [data-testid="cell-frame-icon"][data-wap-hov] img,
            #main [data-testid="cell-frame-icon"][data-wap-hov] image,
            #main [data-testid*="avatar"][data-wap-hov] img,
            #main [data-testid*="avatar"][data-wap-hov] image,
            img[src*="pps.whatsapp.net"]:hover,
            img[src*="whatsapp.net"]:hover,
            img[src*="fbcdn.net"]:hover,
            img[src^="blob:"]:hover,
            image[href*="whatsapp.net"]:hover,
            image[href*="fbcdn.net"]:hover,
            image[*|href*="whatsapp.net"]:hover,
            image[xlink\\:href*="whatsapp.net"]:hover,
            #pane-side [data-testid="cell-frame-icon"]:hover img,
            #pane-side [data-testid="cell-frame-icon"]:hover image,
            #pane-side [data-testid="cell-frame-icon"]:hover canvas,
            #pane-side [data-testid="cell-frame-icon"]:hover svg,
            #pane-side [data-testid="cell-frame-icon"]:hover span,
            #pane-side [data-testid="cell-frame-icon"]:hover div[style*="background-image"],
            #pane-side [data-testid*="avatar"]:hover img,
            #pane-side [data-testid*="avatar"]:hover image,
            #pane-side [data-testid*="avatar"]:hover svg,
            #pane-side [data-testid*="status"]:hover img,
            #pane-side [data-testid*="status"]:hover image,
            #pane-side [data-testid*="status"]:hover svg,
            #pane-side [data-testid="status-v3-avatar"]:hover img,
            #pane-side [data-testid="status-v3-avatar"]:hover image,
            #pane-side [data-testid="status-v3-avatar"]:hover svg,
            #pane-side button[aria-label*="status" i]:hover img,
            #pane-side button[aria-label*="status" i]:hover image,
            #pane-side div[role="button"][aria-label*="status" i]:hover img,
            #pane-side div[role="button"][aria-label*="status" i]:hover image,
            #pane-side [role="row"] > div > div:first-child:hover img,
            #pane-side [role="row"] > div > div:first-child:hover image,
            #pane-side div[role="gridcell"]:first-child:hover img,
            #pane-side div[role="gridcell"]:first-child:hover image,
            header [role="button"]:hover img,
            header [role="button"]:hover image,
            header [role="button"] span[data-icon]:hover,
            header [data-testid*="avatar"]:hover img,
            header [data-testid*="avatar"]:hover image,
            div[data-testid="status-item"]:hover [data-testid="cell-frame-icon"] img,
            div[data-testid="status-item"]:hover [data-testid="cell-frame-icon"] image,
            [data-testid="status-thumbnail"]:hover img,
            [data-testid="status-thumbnail"]:hover image,
            [data-testid="status-thumbnail"]:hover canvas,
            [data-testid="status-thumbnail"]:hover div[style*="background-image"],
            [data-testid="status-thumbnail"][data-wap-hov] img,
            [data-testid="status-thumbnail"][data-wap-hov] image,
            [data-testid="status-thumbnail"][data-wap-hov] canvas,
            [data-testid="status-thumbnail"][data-wap-hov] div[style*="background-image"],
            [data-testid="status-thumbnail"] div[style*="background-image"][data-wap-hov],
            div[data-testid="channel-item"]:hover img,
            div[data-testid="channel-item"]:hover image,
            div[data-testid="community-item"]:hover img,
            div[data-testid="community-item"]:hover image,
            [data-testid*="drawer"] [data-testid="cell-frame-icon"]:hover img,
            [data-testid*="drawer"] [data-testid="cell-frame-icon"]:hover image,
            [data-testid*="drawer"] img:hover,
            [data-testid*="drawer"] image:hover,
            [data-testid*="drawer"] span[data-icon]:hover,
            div[role="dialog"] [data-testid="cell-frame-icon"]:hover img,
            div[role="dialog"] [data-testid="cell-frame-icon"]:hover image,
            div[role="dialog"] img:hover,
            div[role="dialog"] image:hover,
            div[data-testid="popover"]:hover img,
            div[data-testid="popover"]:hover image,
            div[data-testid="visual-preview-modal"]:hover img,
            div[data-testid="visual-preview-modal"]:hover image {
                filter: blur(0px) !important;
                transition: filter 0.1s ease !important;
            }

            /* Active Chat Header Profile Picture */
            #main header [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            #main header [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            #main header [data-testid*="avatar"] img:not([data-wap-hov]),
            #main header [data-testid*="avatar"] image:not([data-wap-hov]),
            #main header [data-testid*="status"] img:not([data-wap-hov]),
            #main header [data-testid*="status"] image:not([data-wap-hov]),
            #main header [data-testid="status-v3-avatar"] img:not([data-wap-hov]),
            #main header [data-testid="status-v3-avatar"] image:not([data-wap-hov]),
            #main header button[aria-label*="status" i] img:not([data-wap-hov]),
            #main header button[aria-label*="status" i] image:not([data-wap-hov]),
            #main header div[role="button"][aria-label*="status" i] img:not([data-wap-hov]),
            #main header div[role="button"][aria-label*="status" i] image:not([data-wap-hov]),
            #main header img[src*="whatsapp.net"]:not([data-wap-hov]),
            #main header img[src*="fbcdn.net"]:not([data-wap-hov]),
            #main header img[src^="blob:"]:not([data-wap-hov]),
            #main header [data-testid="chat-avatar"] img:not([data-wap-hov]),
            #main header [data-testid="chat-avatar"] image:not([data-wap-hov]),
            #main header canvas:not([data-wap-hov]),
            #main header [data-testid="cell-frame-icon"] span[data-icon]:not([data-wap-hov]),
            #main header span[data-icon*="default"]:not([data-wap-hov]),
            #main header span[data-icon="avatar"]:not([data-wap-hov]),
            #main header span[data-icon="avatar-ph"]:not([data-wap-hov]),
            #main header span[data-icon="community"]:not([data-wap-hov]),
            #main header span[data-icon="newsletter"]:not([data-wap-hov]),
            #main header [data-testid="default-user"]:not([data-wap-hov]),
            #main header [data-testid="default-group"]:not([data-wap-hov]) {
                filter: blur(${n}px) !important;
            }

            #main header [data-testid="cell-frame-icon"]:hover img,
            #main header [data-testid="cell-frame-icon"]:hover image,
            #main header [data-testid="cell-frame-icon"]:hover canvas,
            #main header [data-testid="cell-frame-icon"]:hover svg,
            #main header [data-testid="cell-frame-icon"]:hover span,
            #main header [data-testid="cell-frame-icon"]:hover [data-testid="default-user"],
            #main header [data-testid="cell-frame-icon"]:hover [data-testid="default-group"],
            #main header [data-testid*="avatar"]:hover img,
            #main header [data-testid*="avatar"]:hover image,
            #main header [data-testid*="avatar"]:hover svg,
            #main header [data-testid*="avatar"]:hover span,
            #main header [data-testid="chat-avatar"]:hover img,
            #main header [data-testid="chat-avatar"]:hover image,
            #main header [data-testid="chat-avatar"]:hover span,
            #main header [role="button"]:hover img,
            #main header [role="button"]:hover image,
            #main header [role="button"]:hover span,
            #main header [role="button"]:hover [data-testid="default-user"],
            #main header [role="button"]:hover [data-testid="default-group"] {
                filter: blur(0px) !important;
                transition: filter 0.1s ease !important;
            }

            /* Profile Picture In Chat (Group sender avatars inside message containers) */
            #main [data-testid="msg-container"] [data-testid*="avatar"] img:not([data-wap-hov]),
            #main [data-testid="msg-container"] [data-testid*="avatar"] image:not([data-wap-hov]),
            #main [data-testid="msg-container"] [data-testid*="avatar"] span[data-icon]:not([data-wap-hov]),
            #main [data-testid="msg-container"] [data-testid*="avatar"] canvas:not([data-wap-hov]),
            #main [data-testid="msg-container"] [data-testid*="avatar"] svg:not([data-wap-hov]),
            #main [data-testid="msg-container"] [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            #main [data-testid="msg-container"] [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            #main .message-in [data-testid*="avatar"] img:not([data-wap-hov]),
            #main .message-in [data-testid*="avatar"] image:not([data-wap-hov]),
            #main .message-in [data-testid*="avatar"] span[data-icon]:not([data-wap-hov]),
            #main .message-in [data-testid="cell-frame-icon"] img:not([data-wap-hov]),
            #main .message-in [data-testid="cell-frame-icon"] image:not([data-wap-hov]),
            #main [data-testid="avatar"] img:not([data-wap-hov]),
            #main [data-testid="avatar"] image:not([data-wap-hov]),
            #main [data-testid="avatar"] span[data-icon]:not([data-wap-hov]) {
                filter: blur(${n}px) !important;
            }

            #main [data-testid="msg-container"] [data-testid*="avatar"]:hover,
            #main [data-testid="msg-container"] [data-testid*="avatar"]:hover img,
            #main [data-testid="msg-container"] [data-testid*="avatar"]:hover image,
            #main [data-testid="msg-container"] [data-testid*="avatar"]:hover span,
            #main [data-testid="msg-container"] [data-testid*="avatar"]:hover canvas,
            #main [data-testid="msg-container"] [data-testid*="avatar"]:hover svg,
            #main [data-testid="msg-container"] [data-testid="cell-frame-icon"]:hover img,
            #main [data-testid="msg-container"] [data-testid="cell-frame-icon"]:hover image,
            #main .message-in [data-testid*="avatar"]:hover,
            #main .message-in [data-testid*="avatar"]:hover img,
            #main .message-in [data-testid*="avatar"]:hover image,
            #main .message-in [data-testid*="avatar"]:hover span,
            #main .message-in [data-testid="cell-frame-icon"]:hover img,
            #main .message-in [data-testid="cell-frame-icon"]:hover image,
            #main [data-testid="avatar"]:hover,
            #main [data-testid="avatar"]:hover img,
            #main [data-testid="avatar"]:hover image,
            #main [data-testid="avatar"]:hover span {
                filter: blur(0px) !important;
                transition: filter 0.1s ease !important;
            }
        `;
    }

    // 2. Chats Blur (In-chat text messages)
    if (isChatsBlurEnabled) {
        css += `
        /* In-chat text messages: instant Frame 0 blur */
        #main .copyable-text:not(footer *),
        #main span.selectable-text:not(footer *),
        #main [data-testid="selectable-text"]:not(footer *),
        #main [data-testid="msg-container"] [dir]:not(footer *):not([data-testid="cell-frame-title"] *),
        #main div[role="row"] [dir="ltr"]:not(footer *):not(header *),
        #main div[role="row"] [dir="rtl"]:not(footer *):not(header *),
        #main [data-testid="msg-chat-bubble"] .copyable-text,
        #main [data-testid="msg-chat-bubble"] span.selectable-text,
        #main .message-in .copyable-text,
        #main .message-out .copyable-text,
        #main .message-in span.selectable-text,
        #main .message-out span.selectable-text,
        #main [data-id] .copyable-text,
        #main [data-id] span.selectable-text {
            filter: blur(${n}px) !important;
            user-select: none !important;
        }

        /* In-chat text hover reveal */
        #main [data-testid="msg-container"]:hover .copyable-text,
        #main [data-testid="msg-container"]:hover span.selectable-text,
        #main div[role="row"]:hover .copyable-text,
        #main div[role="row"]:hover span.selectable-text,
        #main div[role="row"]:hover [dir="ltr"],
        #main div[role="row"]:hover [dir="rtl"],
        #main [data-testid="msg-chat-bubble"]:hover .copyable-text,
        #main [data-testid="msg-chat-bubble"]:hover span.selectable-text,
        #main .copyable-text:hover,
        #main span.selectable-text:hover,
        #main [data-testid="selectable-text"]:hover {
            filter: blur(0px) !important;
            user-select: auto !important;
            transition: filter 0.1s ease !important;
        }
        `;
    }

    // 3. Media Preview Blur
    if (isMediaBlurEnabled) {
        css += `
        #main [data-testid="image-thumb"],
        #main [data-testid="image-thumb"] img,
        #main [data-testid="video-thumb"],
        #main [data-testid="media-canvas"],
        #main [data-testid="msg-container"] video,
        #main video,
        #main [data-testid="msg-container"] img[src^="blob:"]:not([data-testid*="avatar"]),
        #main [data-testid="msg-container"] img[src^="data:image/"]:not([data-testid*="avatar"]),
        #main [data-testid="msg-container"] div[style*="background-image"],
        #main [data-testid="audio-player"],
        #main [data-testid="ptt-waveform"],
        #main [data-testid="sticker"],
        #main img[src*="sticker"],
        [data-testid="media-canvas"] [data-testid^="media-canvas-img"]:not([data-testid^="media-canvas-img"] *):not([data-wap-hov]),
        [data-testid="media-gallery"] img:not([data-wap-hov]),
        [data-testid="media-grid"] img:not([data-wap-hov]) {
            filter: blur(${n}px) !important;
        }

        #main [data-testid="image-thumb"]:hover,
        #main [data-testid="image-thumb"] img:hover,
        #main [data-testid="video-thumb"]:hover,
        #main [data-testid="media-canvas"]:hover,
        #main [data-testid="msg-container"]:hover video,
        #main [data-testid="msg-container"]:hover img[src^="blob:"],
        #main [data-testid="msg-container"]:hover img[src^="data:image/"],
        #main [data-testid="msg-container"]:hover div[style*="background-image"],
        #main [data-testid="audio-player"]:hover,
        #main [data-testid="ptt-waveform"]:hover,
        #main [data-testid="sticker"]:hover,
        #main video:hover,
        [data-testid="media-canvas"]:hover [data-testid^="media-canvas-img"],
        [data-testid="media-canvas"] [data-testid^="media-canvas-img"]:hover,
        [data-testid="media-gallery"] img:hover,
        [data-testid="media-grid"] img:hover {
            filter: blur(0px) !important;
            transition: filter 0.1s ease !important;
        }
        `;
    }

    // 4. User Name / Group Blur
    if (isNameBlurEnabled) {
        css += `
        #pane-side [data-testid="cell-frame-title"],
        #pane-side div[role="gridcell"] span[title],
        #pane-side [role="row"] span[title],
        #main header [data-testid="conversation-info-header-chat-title"],
        #main header span[title],
        #main header div[title],
        #main header [data-testid="chat-title"],
        [data-testid*="drawer"] [data-testid="contact-info-title"],
        [data-testid*="drawer"] [data-testid^="group-info-drawer-subject"],
        [data-testid*="drawer"] [data-testid="cell-frame-title"],
        [data-testid*="drawer"] span[title],
        [data-testid="contact-info"] [data-testid="contact-info-title"],
        [data-testid="contact-info"] span[title],
        [data-testid="media-viewer-modal"] [data-testid="cell-frame-title"],
        #main [data-testid="msg-container"] span[data-testid*="author"],
        #main [data-testid="msg-container"] [data-testid="author"],
        #main div[role="row"] span[data-testid*="author"] {
            filter: blur(${n}px) !important;
            user-select: none !important;
        }

        #pane-side [data-testid="cell-frame-title"]:hover,
        #pane-side div[role="gridcell"] span[title]:hover,
        #pane-side [role="row"]:hover [data-testid="cell-frame-title"],
        #main header [data-testid="conversation-info-header-chat-title"]:hover,
        #main header span[title]:hover,
        #main header div[title]:hover,
        #main header [data-testid="chat-title"]:hover,
        [data-testid*="drawer"] [data-testid="contact-info-title"]:hover,
        [data-testid*="drawer"] [data-testid^="group-info-drawer-subject"]:hover,
        [data-testid*="drawer"] [data-testid="cell-frame-title"]:hover,
        [data-testid*="drawer"] span[title]:hover,
        [data-testid="media-viewer-modal"] [data-testid="cell-frame-title"]:hover,
        #main [data-testid="msg-container"] span[data-testid*="author"]:hover,
        #main [data-testid="msg-container"]:hover span[data-testid*="author"] {
            filter: blur(0px) !important;
            user-select: auto !important;
            transition: filter 0.1s ease !important;
        }
        `;
    }

    // 5. Blur Last Message
    if (isLastMsgBlurEnabled) {
        css += `
        #pane-side [data-testid="last-msg-status"],
        #pane-side [data-testid="cell-frame-sub-title"],
        #pane-side [data-testid="cell-frame-sub-title"] span {
            filter: blur(${n}px) !important;
            user-select: none !important;
        }

        #pane-side [data-testid="last-msg-status"]:hover,
        #pane-side [data-testid="cell-frame-sub-title"]:hover,
        #pane-side [data-testid="cell-frame-sub-title"] span:hover,
        #pane-side [role="row"]:hover [data-testid="cell-frame-sub-title"] {
            filter: blur(0px) !important;
            user-select: auto !important;
            transition: filter 0.1s ease !important;
        }
        `;
    }

    // 6. Text Input Blur
    if (isInputBlurEnabled) {
        css += `
        /* Compose inputs when idle (not focused, not focused within, not hovered) */
        #main footer [contenteditable="true"]:not(:focus):not(:focus-within):not(:hover),
        #main footer div[role="textbox"]:not(:focus):not(:focus-within):not(:hover),
        #main footer [data-testid="conversation-compose-box-input"]:not(:focus):not(:focus-within):not(:hover),
        footer [data-testid="conversation-compose-box-input"]:not(:focus):not(:focus-within):not(:hover),
        footer [contenteditable="true"]:not(:focus):not(:focus-within):not(:hover),
        footer div[role="textbox"]:not(:focus):not(:focus-within):not(:hover) {
            filter: blur(${n}px) !important;
            transition: filter 0.15s ease !important;
        }

        /* Compose inputs when focused, active typing, or hovering to peek */
        #main footer [contenteditable="true"]:focus,
        #main footer [contenteditable="true"]:focus-within,
        #main footer [contenteditable="true"]:hover,
        #main footer div[role="textbox"]:focus,
        #main footer div[role="textbox"]:focus-within,
        #main footer div[role="textbox"]:hover,
        #main footer [data-testid="conversation-compose-box-input"]:focus,
        #main footer [data-testid="conversation-compose-box-input"]:focus-within,
        #main footer [data-testid="conversation-compose-box-input"]:hover,
        footer [data-testid="conversation-compose-box-input"]:focus,
        footer [data-testid="conversation-compose-box-input"]:focus-within,
        footer [data-testid="conversation-compose-box-input"]:hover,
        footer [contenteditable="true"]:focus,
        footer [contenteditable="true"]:focus-within,
        footer [contenteditable="true"]:hover,
        footer div[role="textbox"]:focus,
        footer div[role="textbox"]:focus-within,
        footer div[role="textbox"]:hover {
            filter: blur(0px) !important;
            transition: filter 0.15s ease !important;
        }
        `;
    }

    if (el.textContent !== css) {
        el.textContent = css;
    }
}

// ============================================
// 1. LOAD SETTINGS
// ============================================
const loadSettings = () => {
    chrome.storage.local.get([
        'extensionEnabled', 'profilePictureBlur',
        'blurIntensity', 'lockWaToggle', 'lockInactivityFeature', 'inactivityTime',
        'intenseProfileBlur', 'blurLastMessage', 'userNameBlur', 'chatsBlur', 'blurOnIdle', 
        'mediaPreviewBlur', 'wholeWaIdleTime'
    ], (result) => {
        isExtensionEnabled       = result.extensionEnabled !== false;
        isDPBlurEnabled          = result.profilePictureBlur !== undefined ? result.profilePictureBlur === true : true;
        isNameBlurEnabled        = result.intenseProfileBlur === true;
        isLastMsgBlurEnabled     = result.blurLastMessage !== undefined ? result.blurLastMessage === true : true;
        isChatsBlurEnabled       = result.userNameBlur !== undefined ? result.userNameBlur === true : true;
        isMediaBlurEnabled       = result.chatsBlur !== undefined ? result.chatsBlur === true : true;
        isInputBlurEnabled       = result.blurOnIdle === true;
        isWholeWaBlurIdleEnabled = result.mediaPreviewBlur === true; 
        blurIntensityValue       = result.blurIntensity !== undefined ? Number(result.blurIntensity) : 5;
        isWaLocked               = result.lockWaToggle === true;
        isAutoLockEnabled        = result.lockInactivityFeature === true;
        
        inactivityTimeMs = (result.inactivityTime || 1) * 60 * 1000;
        
        const savedIdleSeconds = result.wholeWaIdleTime !== undefined ? result.wholeWaIdleTime : 5;
        wholeWaIdleTimeMs = savedIdleSeconds * 1000;

        injectBlurStyles();
        if (isWaLocked && isExtensionEnabled) {
            if (document.body) showLockScreen();
            else document.addEventListener('DOMContentLoaded', () => {
                if (isWaLocked && isExtensionEnabled) showLockScreen();
            });
        }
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
    } else if (action === 'profilePictureBlur') {
        isDPBlurEnabled = enabled;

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
    injectBlurStyles();

    const anyBlurEnabled = isDPBlurEnabled || isNameBlurEnabled || 
                           isLastMsgBlurEnabled || isChatsBlurEnabled || isMediaBlurEnabled || isInputBlurEnabled;

    if (isExtensionEnabled && anyBlurEnabled) {
        startBlurring();
    } else {
        stopBlurring();
    }

    if (isExtensionEnabled && isDPBlurEnabled) applyBlur();        else removeBlur();
    if (isExtensionEnabled && isNameBlurEnabled)                        applyNameBlur();    else removeNameBlur();
    if (isExtensionEnabled && isLastMsgBlurEnabled)                     applyLastMsgBlur(); else removeLastMsgBlur();
    if (isExtensionEnabled && isChatsBlurEnabled)                       applyChatsBlur();   else removeChatsBlur();
    if (isExtensionEnabled && isMediaBlurEnabled)                       applyMediaBlur();   else removeMediaBlur();
    if (isExtensionEnabled && isInputBlurEnabled)                       applyInputBlur();   else removeInputBlur();
}

// ============================================
// HELPER: attach hover once per element
// ============================================
function attachHover(el, handledKey = 'privacyHandled', targetEls = el) {
    if (el.dataset[handledKey]) return;
    el.dataset[handledKey] = 'true';
    const targets = Array.isArray(targetEls) ? targetEls : [targetEls];
    el.addEventListener('mouseenter', () => {
        targets.forEach(t => {
            t.setAttribute('data-wap-hov', '');
            t.style.setProperty('filter', 'blur(0px)', 'important');
        });
    });
    el.addEventListener('mouseleave', () => {
        targets.forEach(t => {
            t.removeAttribute('data-wap-hov');
            t.style.removeProperty('filter');
        });
    });
}

// ============================================
// 4. PROFILE PICTURE BLUR
// ============================================
function applyBlur() {
    if (!isExtensionEnabled || !isDPBlurEnabled) { removeBlur(); return; }

    // 1. Profile picture images across WhatsApp Web (both <img> and SVG <image>)
    const imgSelectors = [
        'img[src*="pps.whatsapp.net"]',
        'img[src*="whatsapp.net"]',
        'img[src*="fbcdn.net"]',
        'image[href*="whatsapp.net"]',
        'image[href*="fbcdn.net"]',
        'image[*|href*="whatsapp.net"]',
        'image[*|href*="fbcdn.net"]',
        'image[xlink\\:href*="whatsapp.net"]',
        'image[xlink\\:href*="fbcdn.net"]',
        '#pane-side [data-testid="cell-frame-icon"] img',
        '#pane-side [data-testid="cell-frame-icon"] image',
        '#pane-side [data-testid*="avatar"] img',
        '#pane-side [data-testid*="avatar"] image',
        '#pane-side [data-testid*="status"] img',
        '#pane-side [data-testid*="status"] image',
        '#pane-side [data-testid="status-v3-avatar"] img',
        '#pane-side [data-testid="status-v3-avatar"] image',
        '#pane-side button[aria-label*="status" i] img',
        '#pane-side button[aria-label*="status" i] image',
        '#pane-side div[role="button"][aria-label*="status" i] img',
        '#pane-side div[role="button"][aria-label*="status" i] image',
        '#pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"] img',
        '#pane-side [role="row"]:has([data-icon*="ephemeral"]) [data-testid="cell-frame-icon"] image',
        '#pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"] img',
        '#pane-side [role="row"]:has([data-icon*="disappearing"]) [data-testid="cell-frame-icon"] image',
        '#pane-side div[role="gridcell"]:first-child img:not([class*="emoji"]):not([data-plain-text])',
        '#pane-side div[role="gridcell"]:first-child image',
        '#pane-side [role="row"] > div > div:first-child img:not([class*="emoji"]):not([data-plain-text])',
        '#pane-side [role="row"] > div > div:first-child image',
        '#main header [data-testid="cell-frame-icon"] img',
        '#main header [data-testid="cell-frame-icon"] image',
        '#main header [data-testid*="avatar"] img',
        '#main header [data-testid*="avatar"] image',
        '#main header [data-testid*="status"] img',
        '#main header [data-testid*="status"] image',
        '#main header [data-testid="status-v3-avatar"] img',
        '#main header [data-testid="status-v3-avatar"] image',
        '#main header button[aria-label*="status" i] img',
        '#main header button[aria-label*="status" i] image',
        '#main header div[role="button"][aria-label*="status" i] img',
        '#main header div[role="button"][aria-label*="status" i] image',
        '#main header [data-testid="chat-avatar"] img',
        '#main header [data-testid="chat-avatar"] image',
        '#main header img[src*="whatsapp.net"]',
        '#main header img[src*="fbcdn.net"]',
        '#main header img[src^="blob:"]',
        '#main [data-testid="msg-container"] [data-testid*="avatar"] img',
        '#main [data-testid="msg-container"] [data-testid*="avatar"] image',
        '#main [data-testid="msg-container"] [data-testid="cell-frame-icon"] img',
        '#main [data-testid="msg-container"] [data-testid="cell-frame-icon"] image',
        '#main .message-in [data-testid*="avatar"] img',
        '#main .message-in [data-testid*="avatar"] image',
        '#main .message-in [data-testid="cell-frame-icon"] img',
        '#main .message-in [data-testid="cell-frame-icon"] image',
        '#main [data-testid="avatar"] img',
        '#main [data-testid="avatar"] image',
        'header [role="button"] img',
        'header [role="button"] image',
        'div[data-testid="status-item"] [data-testid="cell-frame-icon"] img',
        'div[data-testid="status-item"] [data-testid="cell-frame-icon"] image',
        '[data-testid="status-thumbnail"] img',
        '[data-testid="status-thumbnail"] image',
        'div[data-testid="channel-item"] img',
        'div[data-testid="channel-item"] image',
        'div[data-testid="community-item"] img',
        'div[data-testid="community-item"] image',
        '[data-testid*="drawer"] [data-testid="cell-frame-icon"] img',
        '[data-testid*="drawer"] [data-testid="cell-frame-icon"] image',
        '[data-testid*="drawer"] [data-testid*="avatar"] img',
        '[data-testid*="drawer"] [data-testid*="avatar"] image',
        '[data-testid*="drawer"] img:not([data-testid*="media-"] img):not([data-testid*="gallery"] img)',
        '[data-testid*="drawer"] image',
        'div[role="dialog"] [data-testid="cell-frame-icon"] img',
        'div[role="dialog"] [data-testid="cell-frame-icon"] image',
        'div[role="dialog"] [data-testid*="avatar"] img',
        'div[role="dialog"] [data-testid*="avatar"] image',
        'div[role="dialog"] img[src*="pps.whatsapp.net"]',
        'div[role="dialog"] img[src*="whatsapp.net"]',
        'div[role="dialog"] img[src*="fbcdn.net"]',
        'div[role="dialog"] img[src^="blob:"]',
        'div[role="dialog"] image',
        'div[data-testid="popover"] [data-testid="cell-frame-icon"] img',
        'div[data-testid="popover"] [data-testid="cell-frame-icon"] image',
        'div[data-testid="popover"] img',
        'div[data-testid="popover"] image',
        'div[data-testid="visual-preview-modal"] img',
        'div[data-testid="visual-preview-modal"] image'
    ];

    document.querySelectorAll(imgSelectors.join(', ')).forEach(img => {
        if (img.dataset.wapDp) return;

        const src = img.src || img.getAttribute('href') || img.getAttribute('xlink:href') || (img.href?.baseVal ? img.href.baseVal : '') || '';
        const isMetaCdn = src.includes('pps.whatsapp.net') || src.includes('whatsapp.net') || src.includes('fbcdn.net') || src.startsWith('blob:');

        let imgWidth = 0;
        if (typeof img.width === 'number') {
            imgWidth = img.width;
        } else if (img.width && typeof img.width.baseVal?.value === 'number') {
            imgWidth = img.width.baseVal.value;
        } else if (img.offsetWidth) {
            imgWidth = img.offsetWidth;
        }

        // Skip tiny emoji or status icons if not PPS/Meta CDN
        if (imgWidth > 0 && imgWidth < 20 && !isMetaCdn) return;
        // Skip any icons, emojis, or avatars in compose footer
        if (img.closest('footer')) return;

        const inHeader = img.closest('header');
        const inMain = img.closest('#main');
        const inMsg = inMain && !inHeader;

        // Never treat the full-screen opened photo in the media viewer as a profile picture
        if (img.closest('[data-testid="media-image"]') || img.closest('[data-testid="media-zoomable"]')) return;

        // Shared chat media photos should NOT be treated as DP
        if (inMsg) {
            if (img.closest('[data-testid="image-thumb"]') || img.closest('[data-testid="media-canvas"]')) return;
            const isAvatar = img.closest('[data-testid*="avatar"]') || 
                             img.closest('[data-testid="avatar"]') || 
                             img.closest('[data-testid="cell-frame-icon"]') || 
                             (imgWidth > 0 && imgWidth <= 40) || 
                             src.includes('pps.whatsapp.net');
            if (!isAvatar) return;
        }

        if (isDPBlurEnabled) {
            img.setAttribute('data-wap-blur', 'n');
            img.setAttribute('data-wap-dp', '');
            attachHover(img);

            // Also attach hover on avatar container so hovering the status ring or clock badge area unblurs the photo
            const avatarContainer = img.closest('[data-testid="cell-frame-icon"]') ||
                                    img.closest('[data-testid="status-thumbnail"]') ||
                                    img.closest('[data-testid="status-v3-avatar"]') ||
                                    img.closest('button[aria-label*="status" i]') ||
                                    img.closest('div[role="button"][aria-label*="status" i]') ||
                                    img.closest('[data-testid*="avatar"]');
            if (avatarContainer && !avatarContainer.dataset.avatarHoverHandled) {
                avatarContainer.dataset.avatarHoverHandled = 'true';
                avatarContainer.addEventListener('mouseenter', () => {
                    avatarContainer.setAttribute('data-wap-hov', '');
                    img.setAttribute('data-wap-hov', '');
                    img.style.setProperty('filter', 'blur(0px)', 'important');
                });
                avatarContainer.addEventListener('mouseleave', () => {
                    avatarContainer.removeAttribute('data-wap-hov');
                    img.removeAttribute('data-wap-hov');
                    img.style.removeProperty('filter');
                });
            }
        }
    });

    // 2. Default avatar placeholders & silhouettes (SVGs, icons) when NO photo exists
    const defaultSelectors = [
        '#pane-side [data-testid="cell-frame-icon"] span[data-icon*="default"]',
        '#pane-side [data-testid="cell-frame-icon"] span[data-icon="community"]',
        '#pane-side [data-testid="cell-frame-icon"] span[data-icon="newsletter"]',
        '#pane-side [data-testid="cell-frame-icon"] span[data-icon="avatar"]',
        '#pane-side [data-testid="cell-frame-icon"] span[data-icon="avatar-ph"]',
        '#pane-side [data-testid="cell-frame-icon"] span[data-icon="bot"]',
        '#pane-side [data-testid="cell-frame-icon"] [data-testid="default-user"]',
        '#pane-side [data-testid="cell-frame-icon"] [data-testid="default-group"]',
        'header [role="button"] span[data-icon]',
        '[data-testid*="drawer"] [data-testid="cell-frame-icon"] span[data-icon*="default"]',
        '[data-testid*="drawer"] span[data-icon*="default"]',
        '[data-testid*="drawer"] span[data-icon="avatar"]',
        'div[role="dialog"] [data-testid="cell-frame-icon"] span[data-icon*="default"]',
        'div[role="dialog"] span[data-icon*="default"]'
    ];
    if (isDPBlurEnabled) {
        defaultSelectors.push(
            '#main header [data-testid="cell-frame-icon"] span[data-icon*="default"]',
            '#main header [data-testid="cell-frame-icon"] span[data-icon="avatar"]',
            '#main header [data-testid="cell-frame-icon"] span[data-icon="avatar-ph"]',
            '#main header [data-testid="cell-frame-icon"] span[data-icon="community"]',
            '#main header [data-testid="cell-frame-icon"] span[data-icon="newsletter"]',
            '#main header [data-testid="default-user"]',
            '#main header [data-testid="default-group"]',
            '#main [data-testid="msg-container"] [data-testid*="avatar"] span[data-icon]',
            '#main .message-in [data-testid*="avatar"] span[data-icon]',
            '#main [data-testid="avatar"] span[data-icon]'
        );
    }
    document.querySelectorAll(defaultSelectors.join(', ')).forEach(el => {
        if (el.dataset.wapDp) return;
        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-dp', '');
        attachHover(el);
        const container = el.closest('[data-testid="cell-frame-icon"]') || el.closest('[data-testid*="avatar"]') || el.closest('[data-testid*="drawer"]');
        if (container && !container.dataset.avatarHoverHandled) {
            container.dataset.avatarHoverHandled = 'true';
            container.addEventListener('mouseenter', () => {
                container.setAttribute('data-wap-hov', '');
                el.setAttribute('data-wap-hov', '');
                el.style.setProperty('filter', 'blur(0px)', 'important');
            });
            container.addEventListener('mouseleave', () => {
                container.removeAttribute('data-wap-hov');
                el.removeAttribute('data-wap-hov');
                el.style.removeProperty('filter');
            });
        }
    });

    // 3. Fallback for SVG placeholders inside cell-frame-icon (ONLY if no photo img/image exists)
    document.querySelectorAll('#pane-side [data-testid="cell-frame-icon"] svg, header [data-testid="cell-frame-icon"] svg, #main [data-testid="msg-container"] [data-testid*="avatar"] svg, #main .message-in [data-testid*="avatar"] svg').forEach(svg => {
        if (svg.dataset.wapDp) return;
        if (svg.querySelector('image')) return; // handled by image selector
        const container = svg.closest('[data-testid="cell-frame-icon"]');
        if (container && (container.querySelector('img') || container.querySelector('image'))) return; // real photo exists; don't blur status ring

        svg.setAttribute('data-wap-blur', 'n');
        svg.setAttribute('data-wap-dp', '');
        attachHover(svg);
        if (container && !container.dataset.avatarHoverHandled) {
            container.dataset.avatarHoverHandled = 'true';
            container.addEventListener('mouseenter', () => {
                container.setAttribute('data-wap-hov', '');
                svg.setAttribute('data-wap-hov', '');
                svg.style.setProperty('filter', 'blur(0px)', 'important');
            });
            container.addEventListener('mouseleave', () => {
                container.removeAttribute('data-wap-hov');
                svg.removeAttribute('data-wap-hov');
                svg.style.removeProperty('filter');
            });
        }
    });

    // 4. Avatar Canvases & Background-images
    document.querySelectorAll('#pane-side canvas, header canvas, #pane-side [data-testid="cell-frame-icon"] canvas, [data-testid*="drawer"] canvas, [data-testid="status-thumbnail"] canvas, #main [data-testid="msg-container"] [data-testid*="avatar"] canvas, #main .message-in [data-testid*="avatar"] canvas').forEach(canvas => {
        if (canvas.dataset.wapDp) return;
        if (canvas.width > 150 || canvas.height > 150) return;
        canvas.setAttribute('data-wap-blur', 'n');
        canvas.setAttribute('data-wap-dp', '');
        attachHover(canvas, 'canvasHoverHandled');
        const container = canvas.closest('[data-testid="cell-frame-icon"]') || canvas.closest('[data-testid="status-thumbnail"]');
        if (container && !container.dataset.avatarHoverHandled) {
            container.dataset.avatarHoverHandled = 'true';
            container.addEventListener('mouseenter', () => {
                container.setAttribute('data-wap-hov', '');
                canvas.setAttribute('data-wap-hov', '');
                canvas.style.setProperty('filter', 'blur(0px)', 'important');
            });
            container.addEventListener('mouseleave', () => {
                container.removeAttribute('data-wap-hov');
                canvas.removeAttribute('data-wap-hov');
                canvas.style.removeProperty('filter');
            });
        }
    });

    document.querySelectorAll('#pane-side [data-testid="cell-frame-icon"] div[style*="background-image"], header div[style*="background-image"], [data-testid*="drawer"] [data-testid="cell-frame-icon"] div[style*="background-image"], [data-testid="status-thumbnail"] div[style*="background-image"], #main [data-testid="msg-container"] [data-testid*="avatar"] div[style*="background-image"], #main .message-in [data-testid*="avatar"] div[style*="background-image"]').forEach(div => {
        if (div.dataset.wapDp) return;
        div.setAttribute('data-wap-blur', 'n');
        div.setAttribute('data-wap-dp', '');
        attachHover(div, 'bgImgHoverHandled');
        const container = div.closest('[data-testid="cell-frame-icon"]') || div.closest('[data-testid="status-thumbnail"]');
        if (container && !container.dataset.avatarHoverHandled) {
            container.dataset.avatarHoverHandled = 'true';
            container.addEventListener('mouseenter', () => {
                container.setAttribute('data-wap-hov', '');
                div.setAttribute('data-wap-hov', '');
                div.style.setProperty('filter', 'blur(0px)', 'important');
            });
            container.addEventListener('mouseleave', () => {
                container.removeAttribute('data-wap-hov');
                div.removeAttribute('data-wap-hov');
                div.style.removeProperty('filter');
            });
        }
    });
}

function removeBlur() {
    document.querySelectorAll('[data-wap-dp]').forEach(el => {
        el.removeAttribute('data-wap-blur');
        el.removeAttribute('data-wap-hov');
        el.removeAttribute('data-wap-dp');
        el.style.removeProperty('filter');
    });
    document.querySelectorAll('[data-wap-hov]').forEach(el => {
        el.removeAttribute('data-wap-hov');
        el.style.removeProperty('filter');
    });
}

// ============================================
// 5. NAME / GROUP BLUR
// ============================================
function applyNameBlur() {
    if (!isExtensionEnabled || !isNameBlurEnabled) { removeNameBlur(); return; }

    // 1. Left Pane Chat List Names
    const paneSide = document.getElementById('pane-side');
    if (paneSide) {
        paneSide.querySelectorAll('[data-testid="cell-frame-title"], div[role="gridcell"] span[title], [role="row"] span[title]').forEach(el => {
            if (el.dataset.wapName) return;
            el.setAttribute('data-wap-blur', 'n');
            el.setAttribute('data-wap-name', '');
            el.style.userSelect = 'none';
            attachHover(el, 'nameBlurHandled');
        });
    }

    // 2. Main Chat Header
    const mainHeader = document.querySelector('#main header');
    if (mainHeader) {
        mainHeader.querySelectorAll('[data-testid="conversation-info-header-chat-title"], span[title], div[title], [data-testid="chat-title"]').forEach(el => {
            if (el.dataset.wapName) return;
            el.setAttribute('data-wap-blur', 'n');
            el.setAttribute('data-wap-name', '');
            attachHover(el, 'nameBlurHandled');
        });
        const mainHeaderBoxes = mainHeader.querySelectorAll(':scope > div');
        if (mainHeaderBoxes.length >= 2) {
            const infoContainer = mainHeaderBoxes[1];
            if (infoContainer && !infoContainer.querySelector('button') && !infoContainer.dataset.wapName) {
                infoContainer.setAttribute('data-wap-blur', 'n');
                infoContainer.setAttribute('data-wap-name', '');
                infoContainer.style.transform = 'translateZ(0)';
                attachHover(infoContainer, 'nameBlurHandled');
            }
        }
    }

    // 3. Contact / Group Info Drawer & Media Viewer Header
    document.querySelectorAll('[data-testid*="drawer"] [data-testid="contact-info-title"], [data-testid*="drawer"] [data-testid^="group-info-drawer-subject"], [data-testid*="drawer"] [data-testid="cell-frame-title"], [data-testid*="drawer"] span[title], [data-testid="contact-info"] [data-testid="contact-info-title"], [data-testid="contact-info"] span[title], [data-testid="media-viewer-modal"] [data-testid="cell-frame-title"]').forEach(el => {
        if (el.dataset.wapName) return;
        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-name', '');
        attachHover(el, 'nameBlurHandled');
    });

    // 4. Group Message Sender Names in Chat
    const mainEl = document.getElementById('main');
    if (mainEl) {
        mainEl.querySelectorAll('[data-testid="msg-container"] span[data-testid*="author"], [data-testid="msg-container"] [data-testid="author"], div[role="row"] span[data-testid*="author"]').forEach(el => {
            if (el.dataset.wapName) return;
            el.setAttribute('data-wap-blur', 'n');
            el.setAttribute('data-wap-name', '');
            attachHover(el, 'nameBlurHandled');
        });
    }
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

    const paneSide = document.getElementById('pane-side');
    if (!paneSide) return;

    // Fast query for last message containers and second row in chat list
    paneSide.querySelectorAll('[data-testid="last-msg-status"], [data-testid="cell-frame-sub-title"], [data-testid="cell-frame-sub-title"] span').forEach(el => {
        if (el.dataset.wapMsg) return;
        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-msg', '');
        el.style.userSelect = 'none';
        attachHover(el, 'msgBlurHandled');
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

    const mainEl = document.getElementById('main');
    if (!mainEl) return;

    // 1. Standard text message containers and spans
    mainEl.querySelectorAll('.copyable-text, span.selectable-text, [data-testid="selectable-text"]').forEach(el => {
        if (el.dataset.wapRow) return;
        if (el.closest('footer')) return; // Ignore typing input

        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-row', '');
        el.style.userSelect = 'none';
        attachHover(el, 'chatRowHandled');
    });

    // 2. Fallback for message row text nodes with dir="ltr" or dir="rtl"
    mainEl.querySelectorAll('div[role="row"] span[dir="ltr"], div[role="row"] span[dir="rtl"]').forEach(el => {
        if (el.dataset.wapRow) return;
        if (el.closest('footer') || el.closest('header')) return;
        if (el.closest('[data-testid="cell-frame-title"]') || el.closest('[data-testid*="author"]')) return;

        el.setAttribute('data-wap-blur', 'n');
        el.setAttribute('data-wap-row', '');
        el.style.userSelect = 'none';
        attachHover(el, 'chatRowHandled');
    });
}

function removeChatsBlur() {
    document.querySelectorAll('[data-wap-row]').forEach(el => {
        el.removeAttribute('data-wap-blur');
        el.removeAttribute('data-wap-hov');
        el.removeAttribute('data-wap-row');
        el.style.userSelect = '';
    });
}

// ============================================
// 8. MEDIA PREVIEW BLUR
// ============================================
function applyMediaBlur() {
    if (!isExtensionEnabled || !isMediaBlurEnabled) { removeMediaBlur(); return; }

    const mainEl = document.getElementById('main');
    if (mainEl) {
        mainEl.querySelectorAll('img[src^="blob:"], img[src^="data:image/"]').forEach(img => {
            if (img.dataset.wapMedia || img.dataset.wapDp) return;
            if (img.closest('footer')) return;
            if (img.closest('[data-testid*="avatar"]') || (img.width > 0 && img.width < 50)) return;
            img.setAttribute('data-wap-blur', 'n');
            img.setAttribute('data-wap-media', '');
            attachHover(img, 'mediaBlurHandled');
        });

        mainEl.querySelectorAll('video, [data-testid="video-thumb"], [data-testid="media-canvas"]').forEach(video => {
            if (video.dataset.wapMedia) return;
            if (video.closest('footer')) return;
            video.setAttribute('data-wap-blur', 'n');
            video.setAttribute('data-wap-media', '');
            attachHover(video, 'mediaVideoHandled');
        });

        mainEl.querySelectorAll('div[style*="background-image"]').forEach(div => {
            if (div.dataset.wapMedia || div.dataset.wapDp) return;
            if (div.closest('footer')) return;
            // Avoid synchronous getBoundingClientRect reflow; use offsetWidth/offsetHeight
            if (div.offsetWidth > 0 && (div.offsetWidth < 50 || div.offsetHeight < 50)) return;
            div.setAttribute('data-wap-blur', 'n');
            div.setAttribute('data-wap-media', '');
            attachHover(div, 'mediaBgHandled');
        });
    }

    // Full-screen media viewer thumbnail strip & Group/Contact Info media gallery drawer
    document.querySelectorAll('[data-testid="media-canvas"]').forEach(canvas => {
        const directThumbs = Array.from(canvas.querySelectorAll('[data-testid^="media-canvas-img"]'))
            .filter(el => !el.parentElement?.closest('[data-testid^="media-canvas-img"]'));
        const thumbs = directThumbs.length ? directThumbs : [canvas];
        const unblursNeeded = thumbs.some(t => !t.dataset.wapMedia);
        if (!unblursNeeded) return;
        thumbs.forEach(t => {
            t.setAttribute('data-wap-blur', 'n');
            t.setAttribute('data-wap-media', '');
        });
        attachHover(canvas, 'mediaGalleryHandled', thumbs);
    });

    document.querySelectorAll('[data-testid="media-gallery"] img, [data-testid="media-grid"] img').forEach(img => {
        if (img.dataset.wapMedia || img.dataset.wapDp) return;
        if (img.closest('[data-testid*="avatar"]')) return;
        img.setAttribute('data-wap-blur', 'n');
        img.setAttribute('data-wap-media', '');
        attachHover(img, 'mediaGalleryImgHandled');
    });
}

function removeMediaBlur() {
    document.querySelectorAll('[data-wap-media]').forEach(el => {
        el.removeAttribute('data-wap-blur');
        el.removeAttribute('data-wap-hov');
        el.removeAttribute('data-wap-media');
        el.style.removeProperty('filter');
    });
}

// ============================================
// 9. TEXT INPUT BLUR
// ============================================
const INPUT_SELECTORS = [
    '#main footer [contenteditable="true"]',
    '#main footer div[role="textbox"]',
    '#main footer [data-testid="conversation-compose-box-input"]',
    'footer [data-testid="conversation-compose-box-input"]',
    'footer [contenteditable="true"]',
    'footer div[role="textbox"]'
];
const INPUT_SELECTOR_STRING = INPUT_SELECTORS.join(', ');

function applyInputBlur() {
    if (!isExtensionEnabled || !isInputBlurEnabled) { removeInputBlur(); return; }
    injectBlurStyles();

    const candidates = Array.from(document.querySelectorAll(INPUT_SELECTOR_STRING));
    if (!candidates || candidates.length === 0) return;

    // Filter out buttons or ancestors if nested matching elements exist, targeting the leaf input elements
    const inputs = candidates.filter(el =>
        !el.closest('button, [role="button"]') &&
        !el.matches('button, [role="button"]') &&
        !el.querySelector(INPUT_SELECTOR_STRING)
    );

    inputs.forEach(input => {
        if (input.dataset.wapInputBlur) return;
        input.dataset.wapInputBlur = 'true';

        let isFocused = false;
        let isHovered = false;

        const doBlur = () => {
            const ratio = blurIntensityValue / 10;
            const n = (MAX_NORMAL_BLUR * ratio).toFixed(1);
            input.style.filter = `blur(${n}px)`;
            input.style.transition = 'filter 0.15s ease';
        };

        const doClear = () => {
            input.style.filter = 'blur(0px)';
            input.style.transition = 'filter 0.15s ease';
        };

        const onMouseEnter = () => {
            isHovered = true;
            input._wapIsHovered = true;
            doClear();
        };

        const onMouseLeave = () => {
            isHovered = false;
            input._wapIsHovered = false;
            // If the element is currently focused (user is actively typing), DO NOT re-blur
            const currentlyFocused = isFocused ||
                document.activeElement === input ||
                input.contains(document.activeElement);
            if (currentlyFocused) {
                return;
            }
            doBlur();
        };

        const onFocus = () => {
            isFocused = true;
            input._wapIsFocused = true;
            // MUST unblur so the user can clearly see what they are typing
            doClear();
        };

        const onBlur = (event) => {
            // If focus is still within input or its child nodes, do not blur
            if (event && event.relatedTarget && (event.relatedTarget === input || input.contains(event.relatedTarget))) {
                return;
            }
            if (document.activeElement === input || input.contains(document.activeElement)) {
                return;
            }
            isFocused = false;
            input._wapIsFocused = false;
            // If mouse is still hovering over the input, stay unblurred (peek)
            let currentlyHovered = isHovered;
            try {
                if (typeof input.matches === 'function' && input.matches(':hover')) {
                    currentlyHovered = true;
                }
            } catch (e) {}
            if (currentlyHovered) {
                return;
            }
            doBlur();
        };

        input.addEventListener('mouseenter', onMouseEnter);
        input.addEventListener('mouseleave', onMouseLeave);
        input.addEventListener('focus',      onFocus);
        input.addEventListener('blur',       onBlur);
        input.addEventListener('focusin',    onFocus);
        input.addEventListener('focusout',   onBlur);

        input._wapMouseEnterHandler = onMouseEnter;
        input._wapMouseLeaveHandler = onMouseLeave;
        input._wapFocusHandler      = onFocus;
        input._wapBlurHandler       = onBlur;

        // Check current focus / hover state on mount or remount
        const isCurrentlyFocused = document.activeElement === input || input.contains(document.activeElement);
        let isCurrentlyHovered = false;
        try {
            isCurrentlyHovered = typeof input.matches === 'function' && input.matches(':hover');
        } catch (e) {}

        if (isCurrentlyFocused) {
            isFocused = true;
            input._wapIsFocused = true;
            doClear();
        } else if (isCurrentlyHovered) {
            isHovered = true;
            input._wapIsHovered = true;
            doClear();
        } else {
            doBlur();
        }
    });
}

function removeInputBlur() {
    const targets = new Set([
        ...document.querySelectorAll('[data-wap-input-blur]'),
        ...document.querySelectorAll(INPUT_SELECTOR_STRING)
    ]);

    targets.forEach(input => {
        input.style.filter = '';
        input.style.transition = '';
        if (input._wapMouseEnterHandler) input.removeEventListener('mouseenter', input._wapMouseEnterHandler);
        if (input._wapMouseLeaveHandler) input.removeEventListener('mouseleave', input._wapMouseLeaveHandler);
        if (input._wapFocusHandler) {
            input.removeEventListener('focus',   input._wapFocusHandler);
            input.removeEventListener('focusin', input._wapFocusHandler);
        }
        if (input._wapBlurHandler) {
            input.removeEventListener('blur',     input._wapBlurHandler);
            input.removeEventListener('focusout', input._wapBlurHandler);
        }
        delete input.dataset.wapInputBlur;
        input.removeAttribute('data-wap-input-blur');
        delete input._wapMouseEnterHandler;
        delete input._wapMouseLeaveHandler;
        delete input._wapFocusHandler;
        delete input._wapBlurHandler;
        delete input._wapIsFocused;
        delete input._wapIsHovered;
    });
}

function refreshInputBlur() {
    if (!isExtensionEnabled || !isInputBlurEnabled) return;
    const ratio = blurIntensityValue / 10;
    const n = (MAX_NORMAL_BLUR * ratio).toFixed(1);

    const candidates = Array.from(document.querySelectorAll(INPUT_SELECTOR_STRING));
    candidates.forEach(input => {
        if (!input.dataset.wapInputBlur) return;
        const isCurrentlyFocused = input._wapIsFocused ||
            document.activeElement === input ||
            input.contains(document.activeElement);
        let isCurrentlyHovered = input._wapIsHovered;
        try {
            if (typeof input.matches === 'function' && input.matches(':hover')) {
                isCurrentlyHovered = true;
            }
        } catch (e) {}

        if (!isCurrentlyFocused && !isCurrentlyHovered) {
            input.style.filter = `blur(${n}px)`;
            input.style.transition = 'filter 0.15s ease';
        } else {
            input.style.filter = 'blur(0px)';
            input.style.transition = 'filter 0.15s ease';
        }
    });
}

// ============================================
// 10. OBSERVER LIFECYCLE
// ============================================
function runAllBlur() {
    if (isDPBlurEnabled)      applyBlur();
    if (isNameBlurEnabled)    applyNameBlur();
    if (isLastMsgBlurEnabled) applyLastMsgBlur();
    if (isChatsBlurEnabled)   applyChatsBlur();
    if (isMediaBlurEnabled)   applyMediaBlur();
    if (isInputBlurEnabled)   applyInputBlur();
}

let blurScheduled = false;
let lastBlurTime = 0;
const BLUR_THROTTLE_MS = 50;

function scheduleRunAllBlur() {
    if (blurScheduled) return;
    blurScheduled = true;

    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const timeSinceLast = now - lastBlurTime;

    const execute = () => {
        blurScheduled = false;
        lastBlurTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        runAllBlur();
    };

    if (timeSinceLast >= BLUR_THROTTLE_MS) {
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(execute);
        } else {
            setTimeout(execute, 0);
        }
    } else {
        const delay = BLUR_THROTTLE_MS - timeSinceLast;
        setTimeout(() => {
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(execute);
            } else {
                execute();
            }
        }, delay);
    }
}

function startBlurring() {
    runAllBlur(); 
    if (observer) observer.disconnect();

    observer = new MutationObserver(() => {
        scheduleRunAllBlur();
    });

    const targetNode = document.body || document.documentElement;
    if (targetNode) { 
        observer.observe(targetNode, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['src', 'href', 'xlink:href', 'style', 'class'] 
        });
    }

    if (!window.blurInterval) {
        window.blurInterval = setInterval(runAllBlur, 1500);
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
// INITIALIZATION
// ============================================
// Start loading settings immediately at document_start so CSS rules are injected before WhatsApp Web paints
loadSettings();

// When DOM finishes loading, ensure lock screen and DOM-dependent blur passes run
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (isWaLocked && isExtensionEnabled) showLockScreen();
        checkAndToggleBlur();
    });
}