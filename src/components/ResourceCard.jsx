import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Check, Trash2, BookOpen, Film, Book, FileText, Folder, Image as ImageIcon } from 'lucide-react';

const ResourceCard = ({ resource, onDelete, onUpdateStatus }) => {
  const navigate = useNavigate();
  const [imageError, setImageError] = useState(false);

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'learning':
        return <BookOpen className="w-5 h-5" />;
      case 'movie':
        return <Film className="w-5 h-5" />;
      case 'book':
        return <Book className="w-5 h-5" />;
      case 'article':
        return <FileText className="w-5 h-5" />;
      default:
        return <Folder className="w-5 h-5" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'text-green-600 bg-green-100 dark:bg-green-900 dark:text-green-300';
      case 'in_progress':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900 dark:text-blue-300';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed':
        return 'Completed';
      case 'in_progress':
        return 'In Progress';
      case 'want_to_start':
        return 'Want to Start';
      default:
        return status;
    }
  };

  const handleOpen = () => {
    if (resource.source_path) {
      window.electronAPI.openExternal(resource.source_path);
    }
  };

  const handleMarkComplete = (e) => {
    e.stopPropagation();
    onUpdateStatus(resource.id, 'completed');
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this resource?')) {
      onDelete(resource.id);
    }
  };

  const tags = resource.tags ? resource.tags.split(',').filter(t => t) : [];

  return (
    <div 
      className="card p-6 cursor-pointer hover:-translate-y-1"
      onClick={() => navigate(`/resource/${resource.id}`)}
    >
      {/* Thumbnail */}
      {resource.thumbnail_url && !imageError && (
        <div className="mb-4 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
          <img 
            src={resource.thumbnail_url} 
            alt={resource.title}
            className="w-full h-40 object-cover"
            loading="lazy"
            onError={() => setImageError(true)}
          />
        </div>
      )}
      
      {/* Placeholder if no thumbnail */}
      {(!resource.thumbnail_url || imageError) && (
        <div className="mb-4 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700 h-40 flex items-center justify-center">
          <ImageIcon className="w-12 h-12 text-gray-400" />
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-start gap-3 flex-1">
          <div className="text-primary-500 mt-1">
            {getCategoryIcon(resource.category)}
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
              {resource.title}
            </h3>
            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <span className="capitalize">{resource.category}</span>
              <span>•</span>
              <span>{resource.source_type || 'Manual'}</span>
              <span>•</span>
              <span>{new Date(resource.date_added).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(resource.status)}`}>
          {getStatusText(resource.status)}
        </span>
      </div>

      {/* Progress Bar (if in progress) */}
      {resource.status === 'in_progress' && (
        <div className="mb-4">
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-gray-600 dark:text-gray-400">Progress</span>
            <span className="font-medium text-gray-900 dark:text-gray-100">{resource.progress}%</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div 
              className="bg-primary-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${resource.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {tags.slice(0, 5).map((tag, index) => (
            <span 
              key={index}
              className="px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs rounded-md"
            >
              #{tag.trim()}
            </span>
          ))}
          {tags.length > 5 && (
            <span className="px-2 py-1 text-gray-500 text-xs">
              +{tags.length - 5} more
            </span>
          )}
        </div>
      )}

      {/* Notes Preview */}
      {resource.notes && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2">
          {resource.notes}
        </p>
      )}

      {/* Actions */}
      <div className="flex gap-2 pt-4 border-t border-gray-100 dark:border-gray-700">
        {resource.source_path && (
          <button 
            onClick={(e) => { e.stopPropagation(); handleOpen(); }}
            className="btn-primary flex items-center gap-2 flex-1"
          >
            <Play className="w-4 h-4" />
            Open
          </button>
        )}
        {resource.status !== 'completed' && (
          <button 
            onClick={handleMarkComplete}
            className="btn-secondary flex items-center gap-2 flex-1"
          >
            <Check className="w-4 h-4" />
            Complete
          </button>
        )}
        <button 
          onClick={handleDelete}
          className="btn-secondary p-2 hover:bg-red-100 dark:hover:bg-red-900 hover:text-red-600 dark:hover:text-red-400"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default ResourceCard;
