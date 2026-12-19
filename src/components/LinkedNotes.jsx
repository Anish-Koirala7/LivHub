import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StickyNote } from 'lucide-react';
import Button from './Button';
import { formatNoteDate } from '../utils/viewer';

/** The notes that belong to a resource, for its details page. */
const LinkedNotes = ({ resourceId }) => {
  const navigate = useNavigate();
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    window.electronAPI.getNotes({ resourceId })
      .then(setNotes)
      .catch((error) => console.error('Error loading notes:', error));
  }, [resourceId]);

  return (
    <div className="card p-8 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">📒 Notes ({notes.length})</h2>
        <Button onClick={() => navigate(`/learn/${resourceId}`)} className="flex items-center gap-2">
          <StickyNote className="w-4 h-4" />
          Learn & take notes
        </Button>
      </div>
      {notes.length === 0 ? (
        <p className="text-gray-500 dark:text-gray-400">No notes yet. Open the workspace to write or import some.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
          {notes.map((note) => (
            <li key={note.id}>
              <button
                onClick={() => navigate(`/learn/${resourceId}?note=${note.id}`)}
                className="w-full flex items-center justify-between gap-4 py-3 text-left hover:text-primary-600 dark:hover:text-primary-300"
              >
                <span className="truncate font-medium">{note.title}</span>
                <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                  {note.kind === 'note' ? '' : `${note.kind.toUpperCase()} · `}{formatNoteDate(note.date_modified)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default LinkedNotes;
