import React, { useState, useEffect } from 'react';
import FileIcon from './FileIcon';

const ThumbnailDisplay = ({ resource, size = 'medium', className = '' }) => {
  const [imageError, setImageError] = useState(false);
  const [customThumbnailPath, setCustomThumbnailPath] = useState(null);

  // Size mapping for different use cases
  const sizeClasses = {
    small: 'w-20 h-20',
    medium: 'w-40 h-32',
    large: 'w-full h-48',
    xlarge: 'w-full h-64',
  };

  useEffect(() => {
    // Reset error state when resource changes
    setImageError(false);
    
    // Get absolute path for custom thumbnail if it exists
    if (resource?.custom_thumbnail) {
      console.log('Custom thumbnail detected:', resource.custom_thumbnail);
      // Use custom thumbnail:// protocol instead of file://
      const thumbnailUrl = `thumbnail://${resource.custom_thumbnail}`;
      console.log('Setting thumbnail URL:', thumbnailUrl);
      setCustomThumbnailPath(thumbnailUrl);
    } else {
      console.log('No custom thumbnail for resource');
      setCustomThumbnailPath(null);
    }
  }, [resource, resource?.custom_thumbnail]);

  // Priority 1: Custom uploaded thumbnail
  if (resource?.custom_thumbnail && customThumbnailPath && !imageError) {
    return (
      <div className={`${sizeClasses[size]} ${className} overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800`}>
        <img
          src={customThumbnailPath}
          alt={resource.title || 'Resource thumbnail'}
          className="w-full h-full object-cover"
          onError={() => {
            console.log('Custom thumbnail failed to load, falling back to URL or icon');
            setImageError(true);
          }}
          loading="lazy"
        />
      </div>
    );
  }

  // Priority 2: Auto-fetched thumbnail URL
  if (resource?.thumbnail_url && !imageError) {
    return (
      <div className={`${sizeClasses[size]} ${className} overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800`}>
        <img
          src={resource.thumbnail_url}
          alt={resource.title || 'Resource thumbnail'}
          className="w-full h-full object-cover"
          onError={() => {
            console.log('URL thumbnail failed to load, falling back to icon');
            setImageError(true);
          }}
          loading="lazy"
        />
      </div>
    );
  }

  // Priority 3: File extension icon (fallback)
  const filePath = resource?.source_path || resource?.url || '';
  const category = resource?.category || 'other';

  return (
    <div className={`${sizeClasses[size]} ${className} overflow-hidden rounded-lg`}>
      <FileIcon
        filePath={filePath}
        category={category}
        className="w-full h-full"
      />
    </div>
  );
};

export default ThumbnailDisplay;
