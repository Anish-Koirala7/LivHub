import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Sun, Moon, Download, Upload, Trash2, Info } from 'lucide-react';
import Button from '../components/Button';
import GoalsManager from '../components/GoalsManager';
import FileWatcherSettings from '../components/FileWatcherSettings';

const SettingsView = ({ theme, toggleTheme }) => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [appVersion, setAppVersion] = useState('1.0.0');

  // Handle Esc to go back to feed
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        navigate('/');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  useEffect(() => {
    loadStats();
    loadAppVersion();
  }, []);

  const loadStats = async () => {
    try {
      const data = await window.electronAPI.getStatistics();
      setStats(data);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const loadAppVersion = async () => {
    try {
      const version = await window.electronAPI.getAppVersion();
      setAppVersion(version);
    } catch (error) {
      console.error('Error loading app version:', error);
    }
  };

  const handleExport = async () => {
    try {
      const result = await window.electronAPI.exportData();
      if (result.success) {
        alert(`Data exported successfully to:\n${result.path}`);
      } else {
        alert('Export cancelled');
      }
    } catch (error) {
      console.error('Error exporting data:', error);
      alert('Failed to export data');
    }
  };

  const handleImport = async () => {
    if (confirm('Importing data will add to your existing resources. Continue?')) {
      try {
        const result = await window.electronAPI.importData();
        if (result.success) {
          alert('Data imported successfully!');
          loadStats();
        } else {
          alert('Import cancelled');
        }
      } catch (error) {
        console.error('Error importing data:', error);
        alert('Failed to import data');
      }
    }
  };

  const handleClearData = async () => {
    const confirmed = confirm(
      '⚠️ WARNING: This will delete ALL your resources permanently!\n\nThis action cannot be undone. Are you absolutely sure?'
    );
    
    if (confirmed) {
      const doubleConfirm = confirm('Are you REALLY sure? Type YES in the next prompt to confirm.');
      if (doubleConfirm) {
        // In a real implementation, you'd add a clearAllData IPC handler
        alert('Clear data feature not yet implemented');
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Feed
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-6 py-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-8">
          ⚙️ Settings
        </h1>

        {/* Appearance Section */}
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
            Appearance
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Theme
              </label>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    if (theme !== 'light') toggleTheme();
                  }}
                  className={`
                    flex items-center gap-3 px-6 py-3 rounded-lg border-2 transition-all flex-1
                    ${theme === 'light' 
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900' 
                      : 'border-gray-300 dark:border-gray-600 hover:border-primary-300'
                    }
                  `}
                >
                  <Sun className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-medium text-gray-900 dark:text-gray-100">Light</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Bright and clear</div>
                  </div>
                </button>
                
                <button
                  onClick={() => {
                    if (theme !== 'dark') toggleTheme();
                  }}
                  className={`
                    flex items-center gap-3 px-6 py-3 rounded-lg border-2 transition-all flex-1
                    ${theme === 'dark' 
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900' 
                      : 'border-gray-300 dark:border-gray-600 hover:border-primary-300'
                    }
                  `}
                >
                  <Moon className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-medium text-gray-900 dark:text-gray-100">Dark</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">Easy on the eyes</div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Goals Section */}
        <div className="mb-6">
          <GoalsManager />
        </div>

        {/* File Watcher Section */}
        <div className="mb-6">
          <FileWatcherSettings />
        </div>

        {/* Data Management Section */}
        <div className="card p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
            🗃️ Data Management
          </h2>
          
          {stats && (
            <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-primary-500">{stats.total}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Total Resources</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-blue-500">{stats.inProgress}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">In Progress</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-500">{stats.completed}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Completed</div>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex gap-3">
              <Button 
                variant="secondary" 
                onClick={handleExport}
                className="flex-1 flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export All Data
              </Button>
              <Button 
                variant="secondary" 
                onClick={handleImport}
                className="flex-1 flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" />
                Import Data
              </Button>
            </div>
            
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
              <Button 
                variant="danger" 
                onClick={handleClearData}
                className="w-full flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Clear All Data
              </Button>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                ⚠️ This action cannot be undone!
              </p>
            </div>
          </div>
        </div>

        {/* Statistics by Category */}
        {stats && stats.byCategory && stats.byCategory.length > 0 && (
          <div className="card p-6 mb-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
              📊 Resources by Category
            </h2>
            <div className="space-y-3">
              {stats.byCategory.map((cat) => (
                <div key={cat.category}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="capitalize text-gray-700 dark:text-gray-300">
                      {cat.category}
                    </span>
                    <span className="font-medium text-gray-900 dark:text-gray-100">
                      {cat.count}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div 
                      className="bg-primary-500 h-2 rounded-full transition-all"
                      style={{ width: `${(cat.count / stats.total) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* About Section */}
        <div className="card p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
            ℹ️ About
          </h2>
          
          <div className="space-y-3">
            <div>
              <div className="text-2xl font-bold text-primary-500 mb-1">ResourceHub</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Version {appVersion}</div>
            </div>
            
            <p className="text-gray-700 dark:text-gray-300">
              Your personal resource aggregator for managing learning materials, movies, books, and more.
            </p>
            
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Built with ❤️ using Electron + React + TailwindCSS
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SettingsView;
