// Client-side image validation utilities

export const validateImageFile = (file) => {
  const errors = [];
  
  // Check if file exists
  if (!file) {
    return { valid: false, errors: ['No file provided'] };
  }
  
  // Check file size (max 2MB)
  const maxSize = 2 * 1024 * 1024; // 2MB in bytes
  if (file.size > maxSize) {
    errors.push(`File size (${formatFileSize(file.size)}) exceeds 2MB limit`);
  }
  
  // Check file type
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  
  if (!allowedTypes.includes(file.type)) {
    // Also check by extension as fallback
    const fileName = file.name || '';
    const hasValidExt = allowedExtensions.some(ext => 
      fileName.toLowerCase().endsWith(ext)
    );
    
    if (!hasValidExt) {
      errors.push('Invalid file type. Allowed: JPG, PNG, WebP, GIF');
    }
  }
  
  return {
    valid: errors.length === 0,
    errors: errors.length > 0 ? errors : null
  };
};

export const validateImagePath = (filePath) => {
  if (!filePath) {
    return { valid: false, errors: ['No file path provided'] };
  }
  
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  const ext = filePath.split('.').pop()?.toLowerCase();
  
  if (!ext || !allowedExtensions.includes(`.${ext}`)) {
    return {
      valid: false,
      errors: ['Invalid file extension. Allowed: JPG, PNG, WebP, GIF']
    };
  }
  
  return { valid: true, errors: null };
};

export const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
};

export const getImageDimensions = (file) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        width: img.width,
        height: img.height,
        aspectRatio: img.width / img.height
      });
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };
    
    img.src = objectUrl;
  });
};

export const createImagePreview = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file provided'));
      return;
    }
    
    const reader = new FileReader();
    
    reader.onload = (e) => {
      resolve(e.target.result);
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    reader.readAsDataURL(file);
  });
};

export const isValidImageFormat = (fileName) => {
  if (!fileName) return false;
  
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  const ext = fileName.split('.').pop()?.toLowerCase();
  
  return ext && allowedExtensions.includes(`.${ext}`);
};
