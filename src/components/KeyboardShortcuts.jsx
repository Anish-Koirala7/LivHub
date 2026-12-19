import React, { useEffect, useState } from 'react';
import { X, Keyboard } from 'lucide-react';

const KeyboardShortcuts = ({ onClose }) => {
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

  const shortcuts = [
    { key: 'Ctrl+N', action: 'Add new resource', category: 'General' },
    { key: 'Ctrl+F', action: 'Focus search bar', category: 'General' },
    { key: 'Ctrl+K', action: 'Open command palette', category: 'General' },
    { key: 'Ctrl+,', action: 'Open settings', category: 'General' },
    { key: 'Esc', action: 'Close modal/dialog', category: 'General' },
    { key: '/', action: 'Focus search (alternative)', category: 'General' },
    { key: 'Ctrl+1', action: 'Show All resources', category: 'Navigation' },
    { key: 'Ctrl+2', action: 'Show Learning resources', category: 'Navigation' },
    { key: 'Ctrl+3', action: 'Show Movies', category: 'Navigation' },
    { key: 'Ctrl+4', action: 'Show Books', category: 'Navigation' },
    { key: 'Ctrl+5', action: 'Show Articles', category: 'Navigation' },
    { key: 'Ctrl+D', action: 'Open dashboard', category: 'Navigation' },
    { key: 'Ctrl+Shift+C', action: 'View collections', category: 'Navigation' },
    { key: 'Ctrl+Shift+N', action: 'Open notes vault', category: 'Navigation' },
    { key: 'Delete', action: 'Delete selected resource', category: 'Actions' },
    { key: 'Enter', action: 'Open selected resource', category: 'Actions' },
    { key: '?', action: 'Show this help dialog', category: 'Help' },
  ];

  const groupedShortcuts = shortcuts.reduce((acc, shortcut) => {
    if (!acc[shortcut.category]) {
      acc[shortcut.category] = [];
    }
    acc[shortcut.category].push(shortcut);
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-3">
            <Keyboard className="w-6 h-6 text-indigo-600" />
            <h2 className="text-2xl font-bold text-gray-900">Keyboard Shortcuts</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Shortcuts List */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {Object.entries(groupedShortcuts).map(([category, shortcuts]) => (
            <div key={category} className="mb-6 last:mb-0">
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                {category}
              </h3>
              <div className="space-y-2">
                {shortcuts.map((shortcut, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-gray-50"
                  >
                    <span className="text-gray-700">{shortcut.action}</span>
                    <kbd className="px-3 py-1 bg-gray-100 border border-gray-300 rounded text-sm font-mono text-gray-800">
                      {shortcut.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t text-center text-sm text-gray-600">
          Press <kbd className="px-2 py-1 bg-white border border-gray-300 rounded text-xs">?</kbd> or{' '}
          <kbd className="px-2 py-1 bg-white border border-gray-300 rounded text-xs">Esc</kbd> to close this dialog
        </div>
      </div>
    </div>
  );
};

export default KeyboardShortcuts;
