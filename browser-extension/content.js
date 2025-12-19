// Content script to extract page metadata

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageMetadata') {
    const metadata = extractMetadata();
    sendResponse(metadata);
  }
});

// Extract metadata from the current page
function extractMetadata() {
  const metadata = {
    title: document.title,
    url: window.location.href,
    description: '',
    thumbnail: '',
    ogImage: '',
    siteName: '',
    author: '',
    duration: '',
    videoUrl: ''
  };
  
  // Get Open Graph data
  const ogTitle = document.querySelector('meta[property="og:title"]');
  const ogDescription = document.querySelector('meta[property="og:description"]');
  const ogImage = document.querySelector('meta[property="og:image"]');
  const ogSiteName = document.querySelector('meta[property="og:site_name"]');
  const ogVideo = document.querySelector('meta[property="og:video"]');
  
  if (ogTitle) metadata.title = ogTitle.content;
  if (ogDescription) metadata.description = ogDescription.content;
  if (ogImage) metadata.ogImage = ogImage.content;
  if (ogSiteName) metadata.siteName = ogSiteName.content;
  if (ogVideo) metadata.videoUrl = ogVideo.content;
  
  // Get Twitter Card data (fallback)
  const twitterTitle = document.querySelector('meta[name="twitter:title"]');
  const twitterDescription = document.querySelector('meta[name="twitter:description"]');
  const twitterImage = document.querySelector('meta[name="twitter:image"]');
  
  if (!metadata.title && twitterTitle) metadata.title = twitterTitle.content;
  if (!metadata.description && twitterDescription) metadata.description = twitterDescription.content;
  if (!metadata.ogImage && twitterImage) metadata.ogImage = twitterImage.content;
  
  // Get standard meta description
  const metaDescription = document.querySelector('meta[name="description"]');
  if (!metadata.description && metaDescription) {
    metadata.description = metaDescription.content;
  }
  
  // YouTube specific
  if (window.location.hostname.includes('youtube.com')) {
    metadata.thumbnail = extractYouTubeThumbnail();
    metadata.duration = extractYouTubeDuration();
    metadata.author = extractYouTubeAuthor();
  }
  
  // Udemy specific
  if (window.location.hostname.includes('udemy.com')) {
    const courseImage = document.querySelector('[data-purpose="course-image"]');
    if (courseImage) metadata.thumbnail = courseImage.src;
    
    const instructor = document.querySelector('[data-purpose="instructor-name"]');
    if (instructor) metadata.author = instructor.textContent.trim();
  }
  
  // Generic thumbnail extraction
  if (!metadata.thumbnail) {
    const firstImage = document.querySelector('article img, main img, .content img, img[width][height]');
    if (firstImage && firstImage.src && !firstImage.src.includes('icon') && 
        !firstImage.src.includes('logo') && firstImage.naturalWidth > 200) {
      metadata.thumbnail = firstImage.src;
    }
  }
  
  return metadata;
}

// Extract YouTube thumbnail
function extractYouTubeThumbnail() {
  const urlParams = new URLSearchParams(window.location.search);
  const videoId = urlParams.get('v');
  if (videoId) {
    return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  }
  return '';
}

// Extract YouTube video duration
function extractYouTubeDuration() {
  const durationElement = document.querySelector('.ytp-time-duration');
  if (durationElement) {
    return durationElement.textContent;
  }
  return '';
}

// Extract YouTube author/channel
function extractYouTubeAuthor() {
  const channelName = document.querySelector('#channel-name a, #owner-name a, ytd-channel-name a');
  if (channelName) {
    return channelName.textContent.trim();
  }
  return '';
}
