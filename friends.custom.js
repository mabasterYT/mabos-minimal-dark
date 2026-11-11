// MabOS: the friends list and chats in MabOS's colors, like the main window (see libraryroot.custom.js)
import('./mabos/colors.js')
    .catch(error => console.error('[mabos-minimal-dark] Colors import:', error));
import('./mabos/remap.js')
    .catch(error => console.error('[mabos-minimal-dark] Remap import:', error));
