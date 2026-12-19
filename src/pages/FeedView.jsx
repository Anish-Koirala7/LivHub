import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Settings as SettingsIcon, Moon, Sun, PlayCircle, Folder, Trash2, CheckSquare, Square, BarChart3, Keyboard, StickyNote } from 'lucide-react';
import SearchBar from '../components/SearchBar';
import CategoryFilter from '../components/CategoryFilter';
import ResourceCard from '../components/ResourceCard';
import AddResourceModal from '../components/AddResourceModal';
import AdvancedFilters from '../components/AdvancedFilters';
import Button from '../components/Button';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import KeyboardShortcuts from '../components/KeyboardShortcuts';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { SkeletonGrid } from '../components/SkeletonLoader';
import { EmptyResources, EmptySearchResults } from '../components/EmptyState';
import Tooltip from '../components/Tooltip';

const FeedView = ({ theme, toggleTheme }) => {
  const navigate = useNavigate();
  const searchInputRef = useRef(null);
  const toast = useToast();
  const [resources, setResources] = useState([]);
  const [filteredResources, setFilteredResources] = useState([]);
  const [continueLearning, setContinueLearning] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [loading, setLoading] = useState(true);
  const [advancedFilters, setAdvancedFilters] = useState(null);
  const [allTags, setAllTags] = useState([]);
  const [selectedResources, setSelectedResources] = useState([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onNewResource: () => setShowAddModal(true),
    onFocusSearch: () => searchInputRef.current?.focus(),
    onOpenSettings: () => {},
    onShowHelp: () => setShowShortcutsHelp(true),
    setSelectedCategory: setSelectedCategory
  });

  useEffect(() => {
    loadResources();
    loadContinueLearning();
  }, []);

  useEffect(() => {
    filterResources();
  }, [resources, searchQuery, selectedCategory, advancedFilters]);

  const loadResources = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getAllResources();
      setResources(data);
      
      // Extract unique tags
      const tags = new Set();
      data.forEach(resource => {
        if (resource.tags) {
          resource.tags.split(',').forEach(tag => tags.add(tag.trim()));
        }
      });
      setAllTags(Array.from(tags).filter(t => t));
    } catch (error) {
      console.error('Error loading resources:', error);
    }
    setLoading(false);
  };

  const loadContinueLearning = async () => {
    try {
      const data = await window.electronAPI.getContinueLearning(3);
      setContinueLearning(data || []);
    } catch (error) {
      console.error('Error loading continue learning:', error);
    }
  };

  const filterResources = () => {
    let filtered = [...resources];

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(r => r.category === selectedCategory);
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(r => 
        r.title.toLowerCase().includes(query) ||
        (r.notes && r.notes.toLowerCase().includes(query)) ||
        (r.tags && r.tags.toLowerCase().includes(query))
      );
    }

    // Apply advanced filters
    if (advancedFilters) {
      // Status filter
      if (advancedFilters.statuses.length > 0) {
        filtered = filtered.filter(r => advancedFilters.statuses.includes(r.status));
      }

      // Tags filter (OR logic)
      if (advancedFilters.tags.length > 0) {
        filtered = filtered.filter(r => {
          if (!r.tags) return false;
          const resourceTags = r.tags.split(',').map(t => t.trim());
          return advancedFilters.tags.some(tag => resourceTags.includes(tag));
        });
      }

      // Rating filter
      if (advancedFilters.rating > 0) {
        filtered = filtered.filter(r => (r.rating || 0) >= advancedFilters.rating);
      }

      // Date range filter
      if (advancedFilters.dateRange.start) {
        const startDate = new Date(advancedFilters.dateRange.start);
        filtered = filtered.filter(r => new Date(r.date_added) >= startDate);
      }
      if (advancedFilters.dateRange.end) {
        const endDate = new Date(advancedFilters.dateRange.end);
        endDate.setHours(23, 59, 59, 999);
        filtered = filtered.filter(r => new Date(r.date_added) <= endDate);
      }

      // Sort
      switch (advancedFilters.sortBy) {
        case 'date_added_desc':
          filtered.sort((a, b) => new Date(b.date_added) - new Date(a.date_added));
          break;
        case 'date_added_asc':
          filtered.sort((a, b) => new Date(a.date_added) - new Date(b.date_added));
          break;
        case 'title_asc':
          filtered.sort((a, b) => a.title.localeCompare(b.title));
          break;
        case 'title_desc':
          filtered.sort((a, b) => b.title.localeCompare(a.title));
          break;
        case 'progress_desc':
          filtered.sort((a, b) => (b.progress || 0) - (a.progress || 0));
          break;
        case 'progress_asc':
          filtered.sort((a, b) => (a.progress || 0) - (b.progress || 0));
          break;
        case 'rating_desc':
          filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
          break;
        case 'rating_asc':
          filtered.sort((a, b) => (a.rating || 0) - (b.rating || 0));
          break;
      }
    }

    setFilteredResources(filtered);
  };

  const handleDeleteResource = async (id) => {
    setConfirmDelete(id);
  };

  const confirmDeleteResource = async () => {
    try {
      await window.electronAPI.deleteResource(confirmDelete);
      loadResources();
      toast.success('Resource deleted successfully');
    } catch (error) {
      console.error('Error deleting resource:', error);
      toast.error('Failed to delete resource');
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      const resource = resources.find(r => r.id === id);
      await window.electronAPI.updateResource(id, {
        status,
        progress: status === 'completed' ? 100 : resource.progress
      });
      loadResources();
      loadContinueLearning();
      toast.success(`Status updated to ${status.replace('_', ' ')}`);
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Failed to update status');
    }
  };

  const handleResourceAdded = () => {
    setShowAddModal(false);
    loadResources();
    toast.success('Resource added successfully');
  };

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const items = Array.from(e.dataTransfer.items);
    const files = Array.from(e.dataTransfer.files);
    
    if (files.length === 0) return;

    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < files.length; i++) {
      try {
        const file = files[i];
        const title = file.name.replace(/\.[^/.]+$/, ''); // Remove extension
        const extension = file.name.split('.').pop().toLowerCase();
        
        // Detect category based on file extension
        let category = 'other';
        if (['mp4', 'avi', 'mkv', 'mov', 'webm', 'flv'].includes(extension)) {
          category = 'movie';
        } else if (['pdf', 'epub', 'mobi', 'azw', 'azw3'].includes(extension)) {
          category = 'book';
        } else if (['txt', 'md', 'doc', 'docx', 'rtf'].includes(extension)) {
          category = 'article';
        }

        // Try to get the file path from multiple sources
        let source_path = null;
        
        // Method 1: Try file.path (Electron specific)
        if (file.path) {
          source_path = file.path;
        }
        // Method 2: Try webkitGetAsEntry (for directory structure)
        else if (items[i] && items[i].webkitGetAsEntry) {
          const entry = items[i].webkitGetAsEntry();
          if (entry && entry.fullPath) {
            source_path = entry.fullPath;
          }
        }
        
        // If we still don't have a path, this might be a web browser or restricted context
        if (!source_path) {
          console.error('Cannot get file path for:', file.name);
          console.log('File object:', file);
          console.log('Available properties:', Object.keys(file));
          errorCount++;
          continue;
        }
        
        console.log('Adding file:', title, 'from path:', source_path);
        
        await window.electronAPI.createResource({
          title,
          type: 'file',
          source_type: 'local',
          source_path,
          category,
          status: 'want_to_start'
        });
        
        successCount++;
      } catch (error) {
        console.error('Error adding file:', files[i]?.name, error);
        errorCount++;
      }
    }
    
    loadResources();
    
    if (successCount > 0) {
      toast.success(`Added ${successCount} file${successCount > 1 ? 's' : ''} successfully`);
    }
    if (errorCount > 0) {
      toast.warning(`Could not add ${errorCount} file${errorCount > 1 ? 's' : ''}. Check console for details.`);
    }
  };

  // Batch operations
  const handleToggleSelection = (id) => {
    setSelectedResources(prev =>
      prev.includes(id) ? prev.filter(rid => rid !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedResources(filteredResources.map(r => r.id));
  };

  const handleDeselectAll = () => {
    setSelectedResources([]);
  };

  const handleBulkDelete = async () => {
    if (selectedResources.length === 0) return;
    
    if (!confirm(`Delete ${selectedResources.length} resources? This cannot be undone.`)) {
      return;
    }

    try {
      for (const id of selectedResources) {
        await window.electronAPI.deleteResource(id);
      }
      setSelectedResources([]);
      setSelectionMode(false);
      loadResources();
    } catch (error) {
      console.error('Error bulk deleting:', error);
      alert('Failed to delete some resources');
    }
  };

  const handleBulkStatusChange = async (status) => {
    if (selectedResources.length === 0) return;

    try {
      for (const id of selectedResources) {
        const resource = resources.find(r => r.id === id);
        await window.electronAPI.updateResource(id, {
          status,
          progress: status === 'completed' ? 100 : resource.progress
        });
      }
      setSelectedResources([]);
      setSelectionMode(false);
      loadResources();
      loadContinueLearning();
    } catch (error) {
      console.error('Error bulk updating status:', error);
      alert('Failed to update some resources');
    }
  };

  return (
    <div 
      className="min-h-screen bg-gray-50 dark:bg-gray-900 relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag and Drop Overlay */}
      {isDragging && (
        <div className="fixed inset-0 bg-primary-500/20 backdrop-blur-sm z-50 flex items-center justify-center pointer-events-none">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-12 text-center">
            <div className="text-6xl mb-4">📁</div>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Drop files here
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              Add files to your library
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-[100]">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              ResourceHub
            </h1>
            <div className="flex items-center gap-2">
              <Tooltip text="Notes vault (Ctrl+Shift+N)" position="bottom">
                <button
                  onClick={() => navigate('/notes')}
                  aria-label="Notes vault"
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <StickyNote className="w-5 h-5" />
                </button>
              </Tooltip>
              <Tooltip text="Collections (Ctrl+Shift+C)" position="bottom">
                <button
                  onClick={() => navigate('/collections')}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <Folder className="w-5 h-5" />
                </button>
              </Tooltip>
              <Tooltip text={theme === 'light' ? 'Dark mode' : 'Light mode'} position="bottom">
                <button
                  onClick={toggleTheme}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                </button>
              </Tooltip>
              <Tooltip text="Dashboard (Ctrl+D)" position="bottom">
                <button
                  onClick={() => navigate('/dashboard')}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <BarChart3 className="w-5 h-5" />
                </button>
              </Tooltip>
              <Tooltip text="Settings" position="bottom">
                <button
                  onClick={() => navigate('/settings')}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <SettingsIcon className="w-5 h-5" />
                </button>
              </Tooltip>
            </div>
          </div>

          <div className="flex gap-4 items-center">
            <SearchBar 
              ref={searchInputRef}
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search resources..."
            />
            <AdvancedFilters
              onApplyFilters={setAdvancedFilters}
              allTags={allTags}
            />
            <Tooltip text="Keyboard shortcuts (?)" position="bottom">
              <button
                onClick={() => setShowShortcutsHelp(true)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <Keyboard className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </Tooltip>
            <button
              onClick={() => {
                setSelectionMode(!selectionMode);
                setSelectedResources([]);
              }}
              className={`px-4 py-2 rounded-lg border transition-colors ${
                selectionMode
                  ? 'bg-primary-100 dark:bg-primary-900 border-primary-500 text-primary-700 dark:text-primary-300'
                  : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
              title="Select multiple resources"
            >
              {selectionMode ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
            </button>
            <Tooltip text="Add new resource (Ctrl+N)" position="bottom">
              <button
                onClick={() => setShowAddModal(true)}
                className="btn-primary flex items-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-5 h-5" />
                Add New
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      {/* Batch Operations Toolbar */}
      {selectionMode && selectedResources.length > 0 && (
        <div className="sticky top-16 z-[90] bg-primary-600 text-white shadow-lg">
          <div className="max-w-7xl mx-auto px-6 py-3">
            <div className="flex items-center justify-between">
              <span className="font-medium">
                {selectedResources.length} selected
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={handleSelectAll}
                  className="text-sm"
                >
                  Select All ({filteredResources.length})
                </Button>
                <Button
                  variant="secondary"
                  onClick={handleDeselectAll}
                  className="text-sm"
                >
                  Deselect All
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleBulkStatusChange('want_to_start')}
                  className="text-sm"
                >
                  Mark Want to Start
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleBulkStatusChange('in_progress')}
                  className="text-sm"
                >
                  Mark In Progress
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleBulkStatusChange('completed')}
                  className="text-sm"
                >
                  Mark Completed
                </Button>
                <Button
                  onClick={handleBulkDelete}
                  className="text-sm bg-red-600 hover:bg-red-700 flex items-center gap-1"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div className="max-w-7xl mx-auto px-6 py-4">
        <CategoryFilter 
          selected={selectedCategory}
          onChange={setSelectedCategory}
        />
      </div>

      {/* Continue Learning Section */}
      {continueLearning.length > 0 && selectedCategory === 'all' && !searchQuery && (
        <div className="max-w-7xl mx-auto px-6 pb-4">
          <div className="card p-6">
            <div className="flex items-center gap-2 mb-4">
              <PlayCircle className="w-5 h-5 text-primary-500" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                Continue Learning
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {continueLearning.map((resource) => (
                <div key={resource.id} className="relative">
                  {selectionMode && (
                    <div className="absolute top-4 left-4 z-10">
                      <input
                        type="checkbox"
                        checked={selectedResources.includes(resource.id)}
                        onChange={() => handleToggleSelection(resource.id)}
                        className="w-6 h-6 rounded border-2 border-gray-300 dark:border-gray-600 cursor-pointer"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                  <ResourceCard
                    resource={resource}
                    onDelete={handleDeleteResource}
                    onUpdateStatus={handleUpdateStatus}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Resources Grid */}
      <main className="max-w-7xl mx-auto px-6 pb-8">
        {loading ? (
          <SkeletonGrid count={6} />
        ) : filteredResources.length === 0 ? (
          searchQuery || selectedCategory !== 'all' ? (
            <EmptySearchResults 
              searchQuery={searchQuery || selectedCategory}
              onClearSearch={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setAdvancedFilters(null);
              }}
            />
          ) : (
            <EmptyResources onAddResource={() => setShowAddModal(true)} />
          )
        ) : (
          <>
            <div className="mb-4 text-sm text-gray-600 dark:text-gray-400">
              Showing {filteredResources.length} of {resources.length} resources
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredResources.map((resource) => (
                <div key={resource.id} className="relative">
                  {selectionMode && (
                    <div className="absolute top-4 left-4 z-10">
                      <input
                        type="checkbox"
                        checked={selectedResources.includes(resource.id)}
                        onChange={() => handleToggleSelection(resource.id)}
                        className="w-6 h-6 rounded border-2 border-gray-300 dark:border-gray-600 cursor-pointer"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                  <ResourceCard
                    resource={resource}
                    onDelete={handleDeleteResource}
                    onUpdateStatus={handleUpdateStatus}
                  />
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {/* Add Resource Modal */}
      {showAddModal && (
        <AddResourceModal
          onClose={() => setShowAddModal(false)}
          onSuccess={handleResourceAdded}
        />
      )}

      {/* Keyboard Shortcuts Help */}
      {showShortcutsHelp && (
        <KeyboardShortcuts onClose={() => setShowShortcutsHelp(false)} />
      )}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={confirmDeleteResource}
        title="Delete Resource?"
        message="This action cannot be undone. The resource will be permanently deleted from your library. Its notes stay in your notes vault."
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
};

export default FeedView;
