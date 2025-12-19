import React, { useState, useEffect } from 'react';
import { X, Link as LinkIcon, File, FolderOpen, Sparkles } from 'lucide-react';
import Button from './Button';

const AddResourceModal = ({ onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    title: '',
    category: 'learning',
    source_type: 'url',
    source_path: '',
    tags: '',
    notes: '',
    status: 'want_to_start',
    progress: 0,
    thumbnail_url: '',
  });

  const [loading, setLoading] = useState(false);
  const [fetchingMetadata, setFetchingMetadata] = useState(false);

  // Handle Esc key to close modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFetchMetadata = async () => {
    if (!formData.source_path || formData.source_type !== 'url') return;

    setFetchingMetadata(true);
    try {
      const metadata = await window.electronAPI.fetchMetadata(formData.source_path);
      
      if (metadata) {
        setFormData(prev => ({
          ...prev,
          title: prev.title || metadata.title,
          thumbnail_url: metadata.thumbnail || prev.thumbnail_url,
          notes: prev.notes || metadata.description,
        }));
      }
    } catch (error) {
      console.error('Error fetching metadata:', error);
    }
    setFetchingMetadata(false);
  };

  const handleSelectFile = async () => {
    try {
      const filePath = await window.electronAPI.selectFile();
      if (filePath) {
        setFormData(prev => ({ 
          ...prev, 
          source_path: filePath,
          source_type: 'file'
        }));
      }
    } catch (error) {
      console.error('Error selecting file:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.title.trim()) {
      alert('Please enter a title');
      return;
    }

    setLoading(true);
    try {
      const tagsArray = formData.tags 
        ? formData.tags.split(',').map(t => t.trim()).filter(t => t)
        : [];

      const resourceData = {
        ...formData,
        tags: tagsArray,
        type: formData.category,
      };

      await window.electronAPI.createResource(resourceData);
      onSuccess();
    } catch (error) {
      console.error('Error creating resource:', error);
      alert('Failed to create resource');
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-slide-in">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            ✨ Add New Resource
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Resource Title *
            </label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Complete JavaScript Course"
              className="input"
              required
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Category *
            </label>
            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="input"
              required
            >
              <option value="learning">📚 Learning</option>
              <option value="movie">🎬 Movie</option>
              <option value="book">📖 Book</option>
              <option value="article">📰 Article</option>
              <option value="other">🎨 Other</option>
            </select>
          </div>

          {/* Source Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Source Type
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="source_type"
                  value="url"
                  checked={formData.source_type === 'url'}
                  onChange={handleChange}
                  className="w-4 h-4"
                />
                <span className="text-sm">URL / Link</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="source_type"
                  value="file"
                  checked={formData.source_type === 'file'}
                  onChange={handleChange}
                  className="w-4 h-4"
                />
                <span className="text-sm">Local File</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="source_type"
                  value="manual"
                  checked={formData.source_type === 'manual'}
                  onChange={handleChange}
                  className="w-4 h-4"
                />
                <span className="text-sm">Manual Entry</span>
              </label>
            </div>
          </div>

          {/* Source Path */}
          {formData.source_type !== 'manual' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {formData.source_type === 'url' ? 'URL' : 'File Path'}
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  {formData.source_type === 'url' && (
                    <LinkIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  )}
                  {formData.source_type === 'file' && (
                    <File className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  )}
                  <input
                    type={formData.source_type === 'url' ? 'url' : 'text'}
                    name="source_path"
                    value={formData.source_path}
                    onChange={handleChange}
                    onBlur={formData.source_type === 'url' ? handleFetchMetadata : undefined}
                    placeholder={formData.source_type === 'url' ? 'https://...' : 'Select a file...'}
                    className="input pl-10"
                  />
                </div>
                {formData.source_type === 'file' && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleSelectFile}
                    className="flex items-center gap-2"
                  >
                    <FolderOpen className="w-4 h-4" />
                    Browse
                  </Button>
                )}
                {formData.source_type === 'url' && formData.source_path && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleFetchMetadata}
                    disabled={fetchingMetadata}
                    className="flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    {fetchingMetadata ? 'Fetching...' : 'Auto-fill'}
                  </Button>
                )}
              </div>
              {fetchingMetadata && (
                <p className="text-xs text-primary-600 dark:text-primary-400 mt-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 animate-pulse" />
                  Fetching metadata from URL...
                </p>
              )}
            </div>
          )}

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              name="tags"
              value={formData.tags}
              onChange={handleChange}
              placeholder="javascript, programming, tutorial"
              className="input"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Separate tags with commas
            </p>
          </div>

          {/* Initial Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Initial Status
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="input"
            >
              <option value="want_to_start">Want to Start</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          {/* Progress (if in progress) */}
          {formData.status === 'in_progress' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Progress ({formData.progress}%)
              </label>
              <input
                type="range"
                name="progress"
                value={formData.progress}
                onChange={handleChange}
                min="0"
                max="100"
                className="w-full"
              />
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Notes (optional)
            </label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Add personal notes here..."
              rows={4}
              className="textarea"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              className="flex-1"
            >
              {loading ? 'Adding...' : 'Add Resource'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddResourceModal;
