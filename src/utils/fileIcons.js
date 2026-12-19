// File extension to icon mapping
// Using react-icons/fa for all icons

export const getFileIcon = (filePath, category) => {
  if (!filePath) return null;
  
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (!ext) return null;

  // Category-aware icon mapping
  const iconMap = {
    // Learning category
    learning: {
      'pdf': 'FaFilePdf',
      'epub': 'FaBook',
      'mobi': 'FaBook',
      'azw': 'FaBook',
      'azw3': 'FaBook',
      'doc': 'FaFileWord',
      'docx': 'FaFileWord',
      'ppt': 'FaFilePowerpoint',
      'pptx': 'FaFilePowerpoint',
      'txt': 'FaFileAlt',
      'md': 'FaFileAlt',
      'zip': 'FaFileArchive',
      'rar': 'FaFileArchive',
      '7z': 'FaFileArchive',
    },
    
    // Movie category
    movie: {
      'mp4': 'FaVideo',
      'mkv': 'FaVideo',
      'avi': 'FaVideo',
      'mov': 'FaFilm',
      'webm': 'FaFilm',
      'flv': 'FaFilm',
      'wmv': 'FaVideo',
      'm4v': 'FaVideo',
      'mp3': 'FaMusic',
      'wav': 'FaMusic',
      'flac': 'FaMusic',
      'aac': 'FaMusic',
    },
    
    // Book category
    book: {
      'epub': 'FaBookOpen',
      'mobi': 'FaBookOpen',
      'azw': 'FaBookOpen',
      'azw3': 'FaBookOpen',
      'pdf': 'FaFileContract',
      'txt': 'FaFileAlt',
      'doc': 'FaFileWord',
      'docx': 'FaFileWord',
    },
    
    // Article category
    article: {
      'pdf': 'FaFilePdf',
      'doc': 'FaFileWord',
      'docx': 'FaFileWord',
      'txt': 'FaFileAlt',
      'md': 'FaFileAlt',
      'html': 'FaFileCode',
      'htm': 'FaFileCode',
    },
    
    // Default/Other category
    other: {
      'pdf': 'FaFilePdf',
      'doc': 'FaFileWord',
      'docx': 'FaFileWord',
      'xls': 'FaFileExcel',
      'xlsx': 'FaFileExcel',
      'ppt': 'FaFilePowerpoint',
      'pptx': 'FaFilePowerpoint',
      'zip': 'FaFileArchive',
      'rar': 'FaFileArchive',
      'jpg': 'FaFileImage',
      'jpeg': 'FaFileImage',
      'png': 'FaFileImage',
      'gif': 'FaFileImage',
      'mp4': 'FaFileVideo',
      'mp3': 'FaFileAudio',
      'txt': 'FaFileAlt',
    }
  };

  // Get category-specific icon or fallback to other
  const categoryLower = category?.toLowerCase() || 'other';
  const categoryIcons = iconMap[categoryLower] || iconMap.other;
  
  return categoryIcons[ext] || 'FaFile';
};

export const getIconColor = (category) => {
  const colorMap = {
    learning: '#6366f1', // Indigo
    movie: '#ef4444', // Red
    book: '#f59e0b', // Amber
    article: '#10b981', // Green
    other: '#6b7280', // Gray
  };
  
  return colorMap[category?.toLowerCase()] || colorMap.other;
};

export const getIconBackgroundColor = (category) => {
  const bgMap = {
    learning: '#eef2ff', // Indigo light
    movie: '#fee2e2', // Red light
    book: '#fef3c7', // Amber light
    article: '#d1fae5', // Green light
    other: '#f3f4f6', // Gray light
  };
  
  return bgMap[category?.toLowerCase()] || bgMap.other;
};

// Check if file has a known extension
export const isKnownFileType = (filePath) => {
  if (!filePath) return false;
  
  const ext = filePath.split('.').pop()?.toLowerCase();
  const allExtensions = [
    // Documents
    'pdf', 'doc', 'docx', 'txt', 'md', 'epub', 'mobi', 'azw', 'azw3',
    // Presentations
    'ppt', 'pptx',
    // Spreadsheets
    'xls', 'xlsx',
    // Archives
    'zip', 'rar', '7z',
    // Videos
    'mp4', 'mkv', 'avi', 'mov', 'webm', 'flv', 'wmv', 'm4v',
    // Audio
    'mp3', 'wav', 'flac', 'aac', 'ogg',
    // Images
    'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
    // Code
    'html', 'htm', 'css', 'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'cpp', 'c',
  ];
  
  return allExtensions.includes(ext);
};

// Get file extension from path
export const getFileExtension = (filePath) => {
  if (!filePath) return '';
  return filePath.split('.').pop()?.toLowerCase() || '';
};

// Check if it's a URL vs file path
export const isURL = (path) => {
  if (!path) return false;
  return path.startsWith('http://') || path.startsWith('https://');
};
