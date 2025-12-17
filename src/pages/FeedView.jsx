import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Settings as SettingsIcon, Moon, Sun, PlayCircle, Folder } from 'lucide-react';
import SearchBar from '../components/SearchBar';
import CategoryFilter from '../components/CategoryFilter';
import ResourceCard from '../components/ResourceCard';
import AddResourceModal from '../components/AddResourceModal';

const FeedView = ({ theme, toggleTheme }) => {
  const navigate = useNavigate();
  const [resources, setResources] = useState([]);
  const [filteredResources, setFilteredResources] = useState([]);
  const [continueLearning, setContinueLearning] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadResources();
    loadContinueLearning();
  }, []);

  useEffect(() => {
    filterResources();
  }, [resources, searchQuery, selectedCategory]);

  const loadResources = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getAllResources();
      setResources(data);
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

    setFilteredResources(filtered);
  };

  const handleDeleteResource = async (id) => {
    try {
      await window.electronAPI.deleteResource(id);
      loadResources();
    } catch (error) {
      console.error('Error deleting resource:', error);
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
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status');
    }
  };

  const handleResourceAdded = () => {
    setShowAddModal(false);
    loadResources();
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              ResourceHub
            </h1>
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate('/collections')}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                title="Collections"
              >
                <Folder className="w-5 h-5" />
              </button>
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>
              <button
                onClick={() => navigate('/settings')}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <SettingsIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex gap-4 items-center">
            <SearchBar 
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search resources..."
            />
            <button
              onClick={() => setShowAddModal(true)}
              className="btn-primary flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-5 h-5" />
              Add New
            </button>
          </div>
        </div>
      </header>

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
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  onDelete={handleDeleteResource}
                  onUpdateStatus={handleUpdateStatus}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Resources Grid */}
      <main className="max-w-7xl mx-auto px-6 pb-8">
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
            <p className="mt-4 text-gray-600 dark:text-gray-400">Loading resources...</p>
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">📚</div>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
              {searchQuery || selectedCategory !== 'all' 
                ? 'No resources found' 
                : 'No resources yet'}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {searchQuery || selectedCategory !== 'all'
                ? 'Try adjusting your filters or search query'
                : 'Start by adding your first resource'}
            </p>
            {!searchQuery && selectedCategory === 'all' && (
              <button
                onClick={() => setShowAddModal(true)}
                className="btn-primary inline-flex items-center gap-2"
              >
                <Plus className="w-5 h-5" />
                Add Your First Resource
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mb-4 text-sm text-gray-600 dark:text-gray-400">
              Showing {filteredResources.length} of {resources.length} resources
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredResources.map((resource) => (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  onDelete={handleDeleteResource}
                  onUpdateStatus={handleUpdateStatus}
                />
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
    </div>
  );
};

export default FeedView;
