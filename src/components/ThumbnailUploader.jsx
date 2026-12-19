import React, { useState, useEffect } from 'react';
import { FaImage, FaTrash, FaUpload, FaCheck, FaExclamationTriangle } from 'react-icons/fa';
import { validateImagePath, formatFileSize } from '../utils/imageValidation';

const ThumbnailUploader = ({ resource, onUploadSuccess, onRemoveSuccess }) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [preview, setPreview] = useState(null);
  const [currentThumbnailPath, setCurrentThumbnailPath] = useState(null);

  // Load current thumbnail path on mount and when resource changes
  useEffect(() => {
    if (resource?.custom_thumbnail) {
      // Use custom thumbnail:// protocol
      setCurrentThumbnailPath(`thumbnail://${resource.custom_thumbnail}`);
    } else {
      setCurrentThumbnailPath(null);
    }
  }, [resource?.custom_thumbnail]);

  const handleSelectImage = async () => {
    try {
      setError(null);
      
      // Open file dialog
      const filePath = await window.electronAPI.selectImage();
      
      if (!filePath) {
        return; // User canceled
      }

      // Validate file path
      const validation = validateImagePath(filePath);
      if (!validation.valid) {
        setError(validation.errors[0]);
        return;
      }

      setUploading(true);

      // Upload thumbnail
      const result = await window.electronAPI.uploadThumbnail(resource.id, filePath);

      if (result.success) {
        // Show temporary success preview using custom protocol
        setPreview(`thumbnail://${result.path}`);
        setTimeout(() => setPreview(null), 2000); // Clear preview after 2s
        
        if (onUploadSuccess) {
          onUploadSuccess(result.path);
        }
      } else {
        setError(result.error || 'Failed to upload thumbnail');
      }
    } catch (err) {
      console.error('Error uploading thumbnail:', err);
      setError(err.message || 'An error occurred while uploading');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveThumbnail = async () => {
    if (!resource.custom_thumbnail) {
      return;
    }

    if (!confirm('Remove custom thumbnail? The resource will show the default icon.')) {
      return;
    }

    try {
      setError(null);
      setUploading(true);

      const result = await window.electronAPI.removeThumbnail(resource.id);

      if (result.success) {
        if (onRemoveSuccess) {
          onRemoveSuccess();
        }
      } else {
        setError(result.error || 'Failed to remove thumbnail');
      }
    } catch (err) {
      console.error('Error removing thumbnail:', err);
      setError(err.message || 'An error occurred while removing');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Custom Thumbnail
        </label>
        {resource.custom_thumbnail && (
          <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
            <FaCheck size={12} />
            Custom thumbnail set
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSelectImage}
          disabled={uploading}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {uploading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Uploading...</span>
            </>
          ) : (
            <>
              <FaUpload size={16} />
              <span>{resource.custom_thumbnail ? 'Change' : 'Upload'} Thumbnail</span>
            </>
          )}
        </button>

        {resource.custom_thumbnail && (
          <button
            type="button"
            onClick={handleRemoveThumbnail}
            disabled={uploading}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title="Remove custom thumbnail"
          >
            <FaTrash size={16} />
          </button>
        )}
      </div>

      {/* Current Thumbnail Preview */}
      {currentThumbnailPath && !preview && (
        <div className="w-full h-40 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden border-2 border-gray-300 dark:border-gray-600">
          <img
            src={currentThumbnailPath}
            alt="Current thumbnail"
            className="w-full h-full object-cover"
            onError={(e) => {
              console.error('Failed to load current thumbnail');
              e.target.style.display = 'none';
            }}
          />
        </div>
      )}

      {/* Temporary Upload Success Preview */}
      {preview && (
        <div className="relative w-full h-40 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden border-2 border-green-500">
          <img
            src={preview}
            alt="Preview"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-green-500 bg-opacity-20 flex items-center justify-center">
            <div className="bg-green-600 text-white px-3 py-1 rounded-full text-sm flex items-center gap-2">
              <FaCheck />
              Uploaded!
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <FaExclamationTriangle className="text-red-600 dark:text-red-400 mt-0.5" size={16} />
          <div className="flex-1">
            <p className="text-sm text-red-800 dark:text-red-200 font-medium">Error</p>
            <p className="text-xs text-red-700 dark:text-red-300 mt-1">{error}</p>
          </div>
        </div>
      )}

      <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
        <p>• Supported formats: JPG, PNG, WebP, GIF</p>
        <p>• Maximum file size: 2MB</p>
        <p>• Recommended dimensions: 400x300px or similar aspect ratio</p>
      </div>
    </div>
  );
};

export default ThumbnailUploader;
