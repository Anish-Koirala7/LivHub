// Used by both the popup and the right-click menu.
const APP = 'http://localhost:3001';

async function isAppRunning() {
  try {
    const response = await fetch(`${APP}/ping`);
    return response.ok;
  } catch {
    return false;
  }
}

/** Resolves to { success, message }, and never throws. */
async function saveToApp(resource) {
  let response;
  try {
    response = await fetch(`${APP}/api/add-resource`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(resource),
    });
  } catch {
    return { success: false, message: 'ResourceHub is not running. Open it and try again.' };
  }
  const body = await response.json().catch(() => ({}));
  if (response.ok) return { success: true, message: body.message || 'Saved to your library' };
  return { success: false, message: body.error || 'ResourceHub could not save this' };
}

/** Title, picture and description of the open page. Falls back to the tab itself. */
async function readPage(tab) {
  const basic = { url: tab.url || '', title: tab.title || '', description: '', thumbnail_url: '', site: '' };
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    return { ...basic, ...result };
  } catch {
    return basic; // Browser pages, the PDF viewer and web stores do not allow scripts
  }
}
