import React, { useState, useEffect } from 'react';
import { FolderOpen, FileType, AlertCircle, CheckCircle } from 'lucide-react';
import Button from './Button';

const FileWatcherSettings = () => {
  const [enabled, setEnabled] = useState(true);
  const [fileTypes, setFileTypes] = useState([]);
  const [lastDetected, setLastDetected] = useState(null);

  const availableTypes = [
    { ext: '.pdf', label: 'PDF Documents', icon: '📄' },
    { ext: '.mp4', label: 'MP4 Videos', icon: '🎥' },
    { ext: '.mkv', label: 'MKV Videos', icon: '🎬' },
    { ext: '.avi', label: 'AVI Videos', icon: '🎞️' },
    { ext: '.mov', label: 'MOV Videos', icon: '📹' },
    { ext: '.epub', label: 'EPUB Books', icon: '📚' },
  ];

  useEffect(() => {
    loadSettings();
    setupFileDetectionListener();
  }, []);

  const loadSettings = async () => {
    try {
      const watchEnabled = await window.electronAPI.getSetting('file_watching_enabled');
      const types = await window.electronAPI.getSetting('auto_import_types');
      
      setEnabled(watchEnabled !== 'false');
      setFileTypes(types ? JSON.parse(types) : ['.pdf', '.mp4', '.mkv', '.avi', '.mov', '.epub']);
    } catch (error) {
      console.error('Error loading file watcher settings:', error);
    }
  };

  const setupFileDetectionListener = () => {
    window.electronAPI.onFileDetected((data) => {
      setLastDetected(data);
      showImportDialog(data);
    });
  };

  const showImportDialog = async (fileData) => {
    const shouldImport = confirm(
      `New file detected!\n\n` +
      `File: ${fileData.fileName}\n` +
      `Size: ${fileData.size}\n` +
      `Type: ${fileData.category}\n\n` +
      `Would you like to add this to your resources?`
    );

    if (shouldImport) {
      try {
        await window.electronAPI.createResource({
          title: fileData.fileName,
          type: fileData.type,
          source_type: 'local',
          source_path: fileData.filePath,
          category: fileData.category,
          status: 'want_to_start',
          progress: 0,
          tags: ['Auto-Imported'],
        });
        
        await window.electronAPI.showNotification(
          'Resource Added',
          `${fileData.fileName} has been added to your library`
        );
      } catch (error) {
        console.error('Error importing file:', error);
        alert('Failed to import file');
      }
    }
  };

  const handleToggleEnabled = async () => {
    const newState = !enabled;
    setEnabled(newState);
    
    try {
      await window.electronAPI.setSetting('file_watching_enabled', newState.toString());
      
      if (newState) {
        await window.electronAPI.startFileWatcher();
        await window.electronAPI.showNotification(
          'File Watching Enabled',
          'Watching Downloads folder for new files'
        );
      } else {
        await window.electronAPI.stopFileWatcher();
      }
    } catch (error) {
      console.error('Error toggling file watcher:', error);
    }
  };

  const handleToggleType = async (ext) => {
    const newTypes = fileTypes.includes(ext)
      ? fileTypes.filter(t => t !== ext)
      : [...fileTypes, ext];
    
    setFileTypes(newTypes);
    
    try {
      await window.electronAPI.setSetting('auto_import_types', JSON.stringify(newTypes));
      await window.electronAPI.setAutoImportTypes(newTypes);
    } catch (error) {
      console.error('Error updating file types:', error);
    }
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <FolderOpen className="w-6 h-6 text-primary-500" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            File System Integration
          </h2>
        </div>
        <button
          onClick={handleToggleEnabled}
          className={`
            relative inline-flex h-6 w-11 items-center rounded-full transition-colors
            ${enabled ? 'bg-primary-500' : 'bg-gray-300 dark:bg-gray-600'}
          `}
        >
          <span
            className={`
              inline-block h-4 w-4 transform rounded-full bg-white transition-transform
              ${enabled ? 'translate-x-6' : 'translate-x-1'}
            `}
          />
        </button>
      </div>

      {enabled ? (
        <>
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-700 dark:text-blue-300">
              <p className="font-medium mb-1">Auto-import is active</p>
              <p>
                Watching your Downloads folder for new files. When a matching file type is
                detected, you'll be asked if you want to add it to your library.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                <FileType className="w-5 h-5" />
                Auto-Import File Types
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {availableTypes.map((type) => (
                  <button
                    key={type.ext}
                    onClick={() => handleToggleType(type.ext)}
                    className={`
                      p-4 rounded-lg border-2 text-left transition-all
                      ${fileTypes.includes(type.ext)
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                        : 'border-gray-300 dark:border-gray-600 hover:border-primary-300'
                      }
                    `}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{type.icon}</span>
                      <div className="flex-1">
                        <div className="font-medium text-gray-900 dark:text-gray-100">
                          {type.label}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {type.ext}
                        </div>
                      </div>
                      {fileTypes.includes(type.ext) && (
                        <CheckCircle className="w-5 h-5 text-primary-500" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {lastDetected && (
              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                  <CheckCircle className="w-5 h-5" />
                  <div className="text-sm">
                    <span className="font-medium">Last detected:</span> {lastDetected.fileName}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="text-center py-8">
          <FolderOpen className="w-16 h-16 mx-auto mb-4 text-gray-400" />
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            File watching is disabled. Enable it to automatically detect new files in your Downloads folder.
          </p>
          <Button onClick={handleToggleEnabled}>Enable File Watching</Button>
        </div>
      )}
    </div>
  );
};

export default FileWatcherSettings;
