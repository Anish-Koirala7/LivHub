// Popup script
let currentTags = [];
let pageMetadata = {}; // Store metadata including thumbnail

// Check app connection on load
document.addEventListener('DOMContentLoaded', async () => {
  await checkConnection();
  await loadPageData();
  setupEventListeners();
});

// Check if desktop app is running
async function checkConnection() {
  const connected = await chrome.runtime.sendMessage({ action: 'checkAppConnection' });
  
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const saveBtn = document.getElementById('saveBtn');
  
  if (connected) {
    statusDot.classList.remove('disconnected');
    statusText.textContent = 'Connected to ResourceHub';
    saveBtn.disabled = false;
  } else {
    statusDot.classList.add('disconnected');
    statusText.textContent = 'Desktop app not running';
    saveBtn.disabled = true;
  }
}

// Load current page data
async function loadPageData() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  // Send message to content script to get metadata
  chrome.tabs.sendMessage(tab.id, { action: 'getPageMetadata' }, (response) => {
    if (response) {
      // Store metadata for later use
      pageMetadata = response;
      
      document.getElementById('title').value = response.title || tab.title || '';
      document.getElementById('url').value = tab.url || '';
      document.getElementById('description').value = response.description || '';
      
      // Set category based on URL
      const category = detectCategory(tab.url);
      document.getElementById('category').value = category;
      
      // Add site name as tag
      if (response.siteName) {
        addTag(response.siteName);
      }
      addTag('From Browser');
    }
  });
}

// Detect category from URL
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
  
  return 'article';
}

// Setup event listeners
function setupEventListeners() {
  const form = document.getElementById('saveForm');
  const tagInput = document.getElementById('tagInput');
  
  form.addEventListener('submit', handleSubmit);
  
  tagInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const value = tagInput.value.trim();
      if (value) {
        addTag(value);
        tagInput.value = '';
      }
    }
  });
}

// Add a tag
function addTag(tagText) {
  if (!currentTags.includes(tagText)) {
    currentTags.push(tagText);
    renderTags();
  }
}

// Remove a tag
function removeTag(tagText) {
  currentTags = currentTags.filter(t => t !== tagText);
  renderTags();
}

// Render tags
function renderTags() {
  const container = document.getElementById('tagsContainer');
  const tagInput = document.getElementById('tagInput');
  
  // Clear existing tags (except input)
  const existingTags = container.querySelectorAll('.tag');
  existingTags.forEach(tag => tag.remove());
  
  // Add tags before input
  currentTags.forEach(tag => {
    const tagEl = document.createElement('div');
    tagEl.className = 'tag';
    tagEl.innerHTML = `
      ${tag}
      <span class="tag-remove" data-tag="${tag}">&times;</span>
    `;
    
    tagEl.querySelector('.tag-remove').addEventListener('click', () => {
      removeTag(tag);
    });
    
    container.insertBefore(tagEl, tagInput);
  });
}

// Handle form submission
async function handleSubmit(e) {
  e.preventDefault();
  
  const saveBtn = document.getElementById('saveBtn');
  const messageEl = document.getElementById('message');
  
  // Disable button and show loading
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<span class="loading"></span> Saving...';
  messageEl.textContent = '';
  messageEl.className = 'message';
  
  // Get form data
  const resourceData = {
    title: document.getElementById('title').value,
    url: document.getElementById('url').value,
    category: document.getElementById('category').value,
    description: document.getElementById('description').value,
    tags: currentTags,
    status: 'want_to_start',
    thumbnail_url: pageMetadata.thumbnail || pageMetadata.ogImage || '' // Include thumbnail!
  };
  
  // Send to background script
  const result = await chrome.runtime.sendMessage({
    action: 'saveResource',
    data: resourceData
  });
  
  // Show result
  if (result.success) {
    messageEl.textContent = '✓ ' + result.message;
    messageEl.className = 'message success';
    
    // Close popup after 1.5 seconds
    setTimeout(() => {
      window.close();
    }, 1500);
  } else {
    messageEl.textContent = '✗ ' + result.message;
    messageEl.className = 'message error';
    saveBtn.disabled = false;
    saveBtn.textContent = '💾 Save to ResourceHub';
  }
}
