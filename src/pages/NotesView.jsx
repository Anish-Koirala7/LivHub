import React from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import NotesPanel from '../components/NotesPanel';

/** Every note in one place, whichever resource it belongs to. */
const NotesView = () => {
  const [params] = useSearchParams();
  const { key } = useLocation();
  return <div className="flex h-full"><NotesPanel split initialNoteId={Number(params.get('note')) || null} openKey={key} /></div>;
};

export default NotesView;
