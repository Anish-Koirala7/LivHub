import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import NotesPanel from '../components/NotesPanel';

/** Every note in one place, whichever resource it belongs to. */
const NotesView = () => {
  const navigate = useNavigate();
  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      <header className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <button onClick={() => navigate('/')} className="icon-button" title="Back to feed" aria-label="Back to feed">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Notes vault</h1>
      </header>
      <div className="flex flex-1 min-h-0">
        <NotesPanel split />
      </div>
    </div>
  );
};

export default NotesView;
