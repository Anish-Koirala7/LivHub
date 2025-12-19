// Background service worker for ResourceHub extension

// Desktop app port
let appPort = null;
const APP_PORT = 3001;

// Try to connect to the desktop app
async function connectToApp() {
  try {
    const response = await fetch(`http://localhost:${APP_PORT}/ping`);
    if (response.ok) {
      console.log('Connected to ResourceHub desktop app');
      return true;
    }
  } catch (error) {
    console.log('Desktop app not running');
  }
  return false;
}

// Send resource to desktop app
async function sendToApp(resourceData) {
  try {
    const response = await fetch(`http://localhost:${APP_PORT}/api/add-resource`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(resourceData)
    });
    
    if (response.ok) {
      return { success: true, message: 'Resource saved successfully!' };
    } else {
      return { success: false, message: 'Failed to save resource' };
    }
  } catch (error) {
    console.error('Error sending to app:', error);
    return { success: false, message: 'Could not connect to desktop app. Is it running?' };
  }
}

// Create context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'saveToResourceHub',
    title: 'Save to ResourceHub',
    contexts: ['page', 'link', 'video', 'image']
  });
  
  chrome.contextMenus.create({
    id: 'saveVideoToResourceHub',
    title: 'Save Video to ResourceHub',
    contexts: ['video']
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'saveToResourceHub' || info.menuItemId === 'saveVideoToResourceHub') {
    // Get metadata from content script
    chrome.tabs.sendMessage(tab.id, { action: 'getPageMetadata' }, async (response) => {
      if (response) {
        const resourceData = {
          url: info.linkUrl || info.srcUrl || tab.url,
          title: response.title || tab.title,
          category: detectCategory(info.linkUrl || info.srcUrl || tab.url),
          thumbnail_url: response.thumbnail || response.ogImage || tab.favIconUrl,
          description: response.description || '',
          tags: [response.siteName || 'From Extension'].filter(Boolean),
          status: 'want_to_start'
        };
        
        const result = await sendToApp(resourceData);
        
        // Show notification
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon128.svg',
          title: result.success ? '✓ Saved to ResourceHub!' : '✗ Error',
          message: result.message || (result.success ? 'Resource saved successfully' : 'Failed to save resource')
        });
      }
    });
  }
});

// Handle messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveResource') {
    sendToApp(request.data).then(sendResponse);
    return true; // Will respond asynchronously
  }
  
  if (request.action === 'checkAppConnection') {
    connectToApp().then(sendResponse);
    return true;
  }
});

// Detect resource category from URL
function detectCategory(url) {
  const urlLower = url.toLowerCase();
  
  if (urlLower.includes('youtube.com') || urlLower.includes('youtu.be') || 
      urlLower.includes('vimeo.com') || urlLower.includes('twitch.tv') ||
      urlLower.includes('netflix.com') || urlLower.includes('imdb.com')) {
    return 'movie';
  }
  
  if (urlLower.includes('udemy.com') || urlLower.includes('coursera.org') || 
      urlLower.includes('edx.org') || urlLower.includes('linkedin.com/learning') ||
      urlLower.includes('pluralsight.com') || urlLower.includes('skillshare.com')) {
    return 'learning';
  }
  
  if (urlLower.includes('amazon.com') || urlLower.includes('goodreads.com') || 
      url.match(/\\.pdf$/i) || url.match(/\\.epub$/i)) {
    return 'book';
  }
  
  if (urlLower.includes('github.com') || urlLower.includes('stackoverflow.com') || 
      urlLower.includes('dev.to') || urlLower.includes('medium.com')) {
    return 'article';
  }
  
  // Default to article
  return 'article';
}

// Check connection on startup
connectToApp();
