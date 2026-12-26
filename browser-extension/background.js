// Right-click menu: save the page, a link or a video.
importScripts('shared.js');

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'page', title: 'Save this page to ResourceHub', contexts: ['page', 'video', 'image', 'selection'] });
    chrome.contextMenus.create({ id: 'link', title: 'Save this link to ResourceHub', contexts: ['link'] });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  let resource;
  if (info.menuItemId === 'link') {
    resource = { url: info.linkUrl }; // the app looks up the link's own title
  } else {
    const { site, ...page } = await readPage(tab);
    resource = { ...page, tags: site ? [site] : [] };
  }
  const result = await saveToApp(resource);
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: result.success ? 'ResourceHub' : 'Not saved',
    message: result.message,
  });
});
