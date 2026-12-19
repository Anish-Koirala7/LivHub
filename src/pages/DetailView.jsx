import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit, Trash2, ExternalLink, Copy, Check, Calendar, Clock, Tag, Star, Sparkles, History } from 'lucide-react';
import Button from '../components/Button';
import EditResourceModal from '../components/EditResourceModal';
import ResourceCard from '../components/ResourceCard';
import LinkedNotes from '../components/LinkedNotes';
import ResourceTimeline from '../components/ResourceTimeline';
import ThumbnailDisplay from '../components/ThumbnailDisplay';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { SkeletonDetail } from '../components/SkeletonLoader';

const DetailView = ({ theme, toggleTheme }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [resource, setResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [progress, setProgress] = useState(0);
  const [rating, setRating] = useState(0);
  const [recommendations, setRecommendations] = useState([]);
  const [history, setHistory] = useState([]);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  // Handle Esc to go back to feed (only if no modal is open)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !showEditModal) {
        navigate('/');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, showEditModal]);

  useEffect(() => {
    loadResource();
    loadRecommendations();
    loadHistory();
  }, [id]);

  const loadResource = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getResourceById(parseInt(id));
      if (data) {
        setResource(data);
        setNotes(data.notes || '');
        setProgress(data.progress || 0);
        setRating(data.rating || 0);
      } else {
        navigate('/');
      }
    } catch (error) {
      console.error('Error loading resource:', error);
      navigate('/');
    }
    setLoading(false);
  };

  const loadRecommendations = async () => {
    try {
      const recs = await window.electronAPI.getRecommendations(parseInt(id), 4);
      setRecommendations(recs || []);
    } catch (error) {
      console.error('Error loading recommendations:', error);
    }
  };

  const loadHistory = async () => {
    try {
      const hist = await window.electronAPI.getResourceHistory(parseInt(id));
      setHistory(hist || []);
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };

  const handleDelete = () => {
    setShowConfirmDelete(true);
  };

  const confirmDelete = async () => {
    try {
      await window.electronAPI.deleteResource(parseInt(id));
      toast.success('Resource deleted successfully');
      navigate('/');
    } catch (error) {
      console.error('Error deleting resource:', error);
      toast.error('Failed to delete resource');
    }
  };

  const handleCopyLink = () => {
    if (resource.source_path) {
      navigator.clipboard.writeText(resource.source_path);
      setCopied(true);
      toast.success('Link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenExternal = async () => {
    if (resource.source_path) {
      const result = await window.electronAPI.openSource(resource.source_path);
      if (!result.success) toast.error(result.error);
    }
  };

  const handleSaveNotes = async () => {
    try {
      await window.electronAPI.updateResource(parseInt(id), {
        notes
      });
      setResource({ ...resource, notes });
      setEditingNotes(false);
      loadHistory();
      toast.success('Notes saved successfully');
    } catch (error) {
      console.error('Error saving notes:', error);
      toast.error('Failed to save notes');
    }
  };

  const handleProgressChange = async (newProgress) => {
    setProgress(newProgress);
    try {
      const newStatus = newProgress === 100 ? 'completed' : newProgress > 0 ? 'in_progress' : 'want_to_start';
      await window.electronAPI.updateResource(parseInt(id), {
        progress: newProgress,
        status: newStatus
      });
      setResource({ ...resource, progress: newProgress, status: newStatus });
      loadHistory();
    } catch (error) {
      console.error('Error updating progress:', error);
      alert('Failed to update progress');
    }
  };

  const handleRatingChange = async (newRating) => {
    setRating(newRating);
    try {
      await window.electronAPI.updateResource(parseInt(id), {
        rating: newRating
      });
      setResource({ ...resource, rating: newRating });
      loadHistory();
    } catch (error) {
      console.error('Error updating rating:', error);
      alert('Failed to update rating');
    }
  };

  const handleResourceUpdated = () => {
    setShowEditModal(false);
    loadResource();
    toast.success('Resource updated successfully');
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

  const getCategoryIcon = (category) => {
    const icons = {
      learning: '📚',
      movie: '🎬',
      book: '📖',
      article: '📰',
      other: '🎨'
    };
    return icons[category] || '📁';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <SkeletonDetail />
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">Resource Not Found</h2>
          <Button onClick={() => navigate('/')}>Back to Feed</Button>
        </div>
      </div>
    );
  }

  const tags = resource.tags ? resource.tags.split(',').filter(t => t) : [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              Back to Feed
            </button>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => setShowEditModal(true)}
                className="flex items-center gap-2"
              >
                <Edit className="w-4 h-4" />
                Edit
              </Button>
              <Button
                variant="danger"
                onClick={handleDelete}
                className="flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-8">
        {/* Title and Basic Info */}
        <div className="card p-8 mb-6">
          {/* Thumbnail Section */}
          <div className="mb-6">
            <ThumbnailDisplay 
              resource={resource} 
              size="large"
              className="max-w-2xl mx-auto"
            />
          </div>

          <div className="flex items-start gap-4 mb-6">
            <div className="text-6xl">{getCategoryIcon(resource.category)}</div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">
                {resource.title}
              </h1>
              <div className="flex items-center gap-4 flex-wrap">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(resource.status)}`}>
                  {getStatusText(resource.status)}
                </span>
                <span className="text-gray-600 dark:text-gray-400 capitalize">
                  {resource.category}
                </span>
                {resource.source_type && (
                  <span className="text-gray-600 dark:text-gray-400 capitalize">
                    {resource.source_type}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Rating */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Your Rating
            </label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => handleRatingChange(star)}
                  className="focus:outline-none transition-colors"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= rating
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'text-gray-300 dark:text-gray-600'
                    }`}
                  />
                </button>
              ))}
              {rating > 0 && (
                <span className="ml-2 text-gray-600 dark:text-gray-400">
                  {rating}/5
                </span>
              )}
            </div>
          </div>

          {/* Progress */}
          {resource.status !== 'want_to_start' && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Progress
                </label>
                <span className="text-lg font-bold text-primary-500">{progress}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={progress}
                onChange={(e) => handleProgressChange(parseInt(e.target.value))}
                className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary-500"
              />
              <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                <span>0%</span>
                <span>50%</span>
                <span>100%</span>
              </div>
            </div>
          )}

          {/* Source Link */}
          {resource.source_path && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Source
              </label>
              <div className="flex gap-2">
                <div className="flex-1 bg-gray-100 dark:bg-gray-700 rounded-lg px-4 py-3 text-sm text-gray-900 dark:text-gray-100 overflow-x-auto">
                  {resource.source_path}
                </div>
                <Button
                  variant="secondary"
                  onClick={handleCopyLink}
                  className="flex items-center gap-2"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied!' : 'Copy'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleOpenExternal}
                  className="flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open outside app
                </Button>
              </div>
            </div>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Tags
              </label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 rounded-full text-sm"
                  >
                    <Tag className="w-3 h-3" />
                    {tag.trim()}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Dates */}
          <div className="grid grid-cols-2 gap-4 pt-6 border-t border-gray-200 dark:border-gray-700">
            <div>
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 mb-1">
                <Calendar className="w-4 h-4" />
                <span className="text-sm">Added</span>
              </div>
              <div className="text-gray-900 dark:text-gray-100 font-medium">
                {new Date(resource.date_added).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 mb-1">
                <Clock className="w-4 h-4" />
                <span className="text-sm">Last Modified</span>
              </div>
              <div className="text-gray-900 dark:text-gray-100 font-medium">
                {new Date(resource.date_modified).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </div>
            </div>
          </div>
        </div>

        <LinkedNotes resourceId={parseInt(id)} />

        {/* Quick Note Section */}
        <div className="card p-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              📝 Quick note
            </h2>
            {!editingNotes && (
              <Button
                variant="secondary"
                onClick={() => setEditingNotes(true)}
                className="flex items-center gap-2"
              >
                <Edit className="w-4 h-4" />
                Edit
              </Button>
            )}
          </div>

          {editingNotes ? (
            <div>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="textarea min-h-[200px]"
                placeholder="Add your notes here..."
              />
              <div className="flex gap-2 mt-4">
                <Button onClick={handleSaveNotes}>Save Notes</Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setNotes(resource.notes || '');
                    setEditingNotes(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
              {resource.notes || (
                <div className="text-gray-500 dark:text-gray-400 italic">
                  A short description or reminder. Use Notes above for full study notes.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Activity Timeline Section */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-6">
            <History className="w-5 h-5 text-primary-500" />
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Activity Timeline</h2>
          </div>
          <ResourceTimeline history={history} />
        </div>

        {/* Recommendations Section */}
        {recommendations.length > 0 && (
          <div className="card p-6">
            <div className="flex items-center gap-2 mb-6">
              <Sparkles className="w-5 h-5 text-primary-500" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                Similar Resources You Might Like
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recommendations.map((rec) => (
                <ResourceCard
                  key={rec.id}
                  resource={rec}
                  onDelete={async () => {
                    await window.electronAPI.deleteResource(rec.id);
                    loadRecommendations();
                  }}
                  onUpdateStatus={async (id, status) => {
                    await window.electronAPI.updateResource(id, { status });
                    loadRecommendations();
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Edit Modal */}
      {showEditModal && (
        <EditResourceModal
          resource={resource}
          onClose={() => setShowEditModal(false)}
          onSuccess={handleResourceUpdated}
        />
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={showConfirmDelete}
        onClose={() => setShowConfirmDelete(false)}
        onConfirm={confirmDelete}
        title="Delete Resource?"
        message="This action cannot be undone. The resource will be permanently deleted from your library. Its notes stay in your notes vault."
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
};

export default DetailView;
