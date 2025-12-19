import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Folder } from 'lucide-react';
import Button from '../components/Button';
import ResourceCard from '../components/ResourceCard';

const CollectionDetailView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [collection, setCollection] = useState(null);
  const [allResources, setAllResources] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);

  // Handle Esc to go back to collections list
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !showAddModal) {
        navigate('/collections');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, showAddModal]);

  useEffect(() => {
    loadCollection();
    loadAllResources();
  }, [id]);

  const loadCollection = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getCollectionById(parseInt(id));
      if (data) {
        setCollection(data);
      } else {
        navigate('/collections');
      }
    } catch (error) {
      console.error('Error loading collection:', error);
      navigate('/collections');
    }
    setLoading(false);
  };

  const loadAllResources = async () => {
    try {
      const data = await window.electronAPI.getAllResources();
      setAllResources(data || []);
    } catch (error) {
      console.error('Error loading resources:', error);
    }
  };

  const handleAddResource = async (resourceId) => {
    try {
      await window.electronAPI.addResourceToCollection(parseInt(id), resourceId);
      loadCollection();
      setShowAddModal(false);
    } catch (error) {
      console.error('Error adding resource:', error);
    }
  };

  const handleRemoveResource = async (resourceId) => {
    if (confirm('Remove this resource from the collection?')) {
      try {
        await window.electronAPI.removeResourceFromCollection(parseInt(id), resourceId);
        loadCollection();
      } catch (error) {
        console.error('Error removing resource:', error);
      }
    }
  };

  const availableResources = allResources.filter(
    (resource) => !collection?.resources?.some((r) => r.id === resource.id)
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4 mb-4">
            <button
              onClick={() => navigate('/collections')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div 
              className="w-12 h-12 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: collection.color + '20' }}
            >
              <Folder className="w-6 h-6" style={{ color: collection.color }} />
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                {collection.name}
              </h1>
              {collection.description && (
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  {collection.description}
                </p>
              )}
            </div>
            <Button onClick={() => setShowAddModal(true)} className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Add Resource
            </Button>
          </div>
          <div className="text-sm text-gray-500 dark:text-gray-400">
            {collection.resources?.length || 0} resource{collection.resources?.length !== 1 ? 's' : ''}
          </div>
        </div>
      </header>

      {/* Resources */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {collection.resources?.length === 0 ? (
          <div className="text-center py-12">
            <Folder className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
              No resources in this collection
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Add resources to start building your collection
            </p>
            <Button onClick={() => setShowAddModal(true)}>
              <Plus className="w-5 h-5 inline mr-2" />
              Add Resource
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {collection.resources.map((resource) => (
              <div key={resource.id} className="relative">
                <ResourceCard
                  resource={resource}
                  onDelete={async (id) => {
                    await window.electronAPI.deleteResource(id);
                    loadCollection();
                  }}
                  onUpdateStatus={async (id, status) => {
                    await window.electronAPI.updateResource(id, { status });
                    loadCollection();
                  }}
                />
                <button
                  onClick={() => handleRemoveResource(resource.id)}
                  className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                  title="Remove from collection"
                >
                  <ArrowLeft className="w-4 h-4 rotate-90" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Add Resource Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                Add Resource to Collection
              </h2>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {availableResources.length === 0 ? (
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  All resources are already in this collection
                </div>
              ) : (
                <div className="space-y-2">
                  {availableResources.map((resource) => (
                    <button
                      key={resource.id}
                      onClick={() => handleAddResource(resource.id)}
                      className="w-full text-left p-4 bg-gray-50 dark:bg-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                    >
                      <div className="font-medium text-gray-900 dark:text-gray-100">
                        {resource.title}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {resource.category} • {resource.status}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 dark:border-gray-700">
              <Button
                variant="secondary"
                onClick={() => setShowAddModal(false)}
                className="w-full"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CollectionDetailView;
