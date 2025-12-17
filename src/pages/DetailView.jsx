import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  ExternalLink, 
  Edit, 
  Trash2, 
  Check, 
  Copy,
  BookOpen,
  Film,
  Book,
  FileText,
  Folder
} from 'lucide-react';
import Button from '../components/Button';

const DetailView = ({ theme, toggleTheme }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [resource, setResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editedNotes, setEditedNotes] = useState('');
  const [editedProgress, setEditedProgress] = useState(0);

  useEffect(() => {
    loadResource();
  }, [id]);

  const loadResource = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getResourceById(parseInt(id));
      setResource(data);
      setEditedNotes(data.notes || '');
      setEditedProgress(data.progress || 0);
    } catch (error) {
      console.error('Error loading resource:', error);
    }
    setLoading(false);
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'learning':
        return <BookOpen className="w-6 h-6" />;
      case 'movie':
        return <Film className="w-6 h-6" />;
      case 'book':
        return <Book className="w-6 h-6" />;
      case 'article':
        return <FileText className="w-6 h-6" />;
      default:
        return <Folder className="w-6 h-6" />;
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

  const handleOpenExternal = () => {
    if (resource.source_path) {
      window.electronAPI.openExternal(resource.source_path);
    }
  };

  const handleCopyLink = () => {
    if (resource.source_path) {
      navigator.clipboard.writeText(resource.source_path);
      alert('Link copied to clipboard!');
    }
  };

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this resource?')) {
      try {
        await window.electronAPI.deleteResource(resource.id);
        navigate('/');
      } catch (error) {
        console.error('Error deleting resource:', error);
      }
    }
  };

  const handleMarkComplete = async () => {
    try {
      await window.electronAPI.updateResource(resource.id, {
        ...resource,
        status: 'completed',
        progress: 100
      });
      loadResource();
    } catch (error) {
      console.error('Error updating resource:', error);
    }
  };

  const handleSaveEdits = async () => {
    try {
      await window.electronAPI.updateResource(resource.id, {
        ...resource,
        notes: editedNotes,
        progress: editedProgress
      });
      setEditing(false);
      loadResource();
    } catch (error) {
      console.error('Error updating resource:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            Resource not found
          </h2>
          <Button onClick={() => navigate('/')}>
            <ArrowLeft className="w-4 h-4 inline mr-2" />
            Back to Feed
          </Button>
        </div>
      </div>
    );
  }

  const tags = resource.tags ? resource.tags.split(',').filter(t => t) : [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            >
              <ArrowLeft className="w-5 h-5" />
              Back to Feed
            </button>
            <div className="flex items-center gap-2">
              <Button variant="danger" onClick={handleDelete} className="flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                Delete
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="card p-8">
          {/* Title Section */}
          <div className="flex items-start gap-4 mb-6">
            <div className="text-primary-500 mt-1">
              {getCategoryIcon(resource.category)}
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
                {resource.title}
              </h1>
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                <span className="capitalize">{resource.category}</span>
                <span>•</span>
                <span>{resource.source_type || 'Manual'}</span>
                <span>•</span>
                <span>Added {new Date(resource.date_added).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <hr className="border-gray-200 dark:border-gray-700 mb-6" />

          {/* Progress Section */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                📊 Progress
              </h2>
              {!editing && (
                <Button variant="secondary" onClick={() => setEditing(true)} className="text-sm">
                  <Edit className="w-4 h-4 inline mr-1" />
                  Edit
                </Button>
              )}
            </div>
            {editing ? (
              <div>
                <input
                  type="range"
                  value={editedProgress}
                  onChange={(e) => setEditedProgress(parseInt(e.target.value))}
                  min="0"
                  max="100"
                  className="w-full mb-2"
                />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">
                    {editedProgress}%
                  </span>
                </div>
              </div>
            ) : (
              <div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-4 mb-2">
                  <div 
                    className="bg-primary-500 h-4 rounded-full transition-all duration-300"
                    style={{ width: `${resource.progress}%` }}
                  />
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  {resource.progress}% complete
                </div>
              </div>
            )}
          </div>

          <hr className="border-gray-200 dark:border-gray-700 mb-6" />

          {/* Details Section */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
              📋 Details
            </h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Status</dt>
                <dd className="text-base font-medium text-gray-900 dark:text-gray-100">
                  {getStatusText(resource.status)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Category</dt>
                <dd className="text-base font-medium text-gray-900 dark:text-gray-100 capitalize">
                  {resource.category}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-500 dark:text-gray-400">Last Updated</dt>
                <dd className="text-base font-medium text-gray-900 dark:text-gray-100">
                  {new Date(resource.date_modified).toLocaleDateString()}
                </dd>
              </div>
              {resource.date_completed && (
                <div>
                  <dt className="text-sm text-gray-500 dark:text-gray-400">Completed On</dt>
                  <dd className="text-base font-medium text-gray-900 dark:text-gray-100">
                    {new Date(resource.date_completed).toLocaleDateString()}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <>
              <hr className="border-gray-200 dark:border-gray-700 mb-6" />
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                  🏷️ Tags
                </h2>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag, index) => (
                    <span 
                      key={index}
                      className="px-3 py-1 bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 rounded-full text-sm"
                    >
                      #{tag.trim()}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Link */}
          {resource.source_path && (
            <>
              <hr className="border-gray-200 dark:border-gray-700 mb-6" />
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
                  🔗 Link
                </h2>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-gray-100 dark:bg-gray-700 px-4 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-300 overflow-x-auto">
                    {resource.source_path}
                  </div>
                  <Button variant="secondary" onClick={handleCopyLink}>
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button onClick={handleOpenExternal} className="flex items-center gap-2">
                    <ExternalLink className="w-4 h-4" />
                    Open
                  </Button>
                </div>
              </div>
            </>
          )}

          {/* Notes */}
          <hr className="border-gray-200 dark:border-gray-700 mb-6" />
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3">
              📝 My Notes
            </h2>
            {editing ? (
              <textarea
                value={editedNotes}
                onChange={(e) => setEditedNotes(e.target.value)}
                rows={6}
                className="textarea mb-3"
                placeholder="Add your notes here..."
              />
            ) : (
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-3 min-h-[100px]">
                {resource.notes ? (
                  <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {resource.notes}
                  </p>
                ) : (
                  <p className="text-gray-400 dark:text-gray-500 italic">
                    No notes yet. Click Edit to add notes.
                  </p>
                )}
              </div>
            )}
            {editing && (
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setEditing(false)} className="flex-1">
                  Cancel
                </Button>
                <Button onClick={handleSaveEdits} className="flex-1">
                  Save Changes
                </Button>
              </div>
            )}
          </div>

          {/* Actions */}
          {!editing && resource.status !== 'completed' && (
            <>
              <hr className="border-gray-200 dark:border-gray-700 my-6" />
              <Button 
                variant="success" 
                onClick={handleMarkComplete}
                className="w-full flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" />
                Mark as Completed
              </Button>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default DetailView;
