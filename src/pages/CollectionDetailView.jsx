import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Folder, FolderMinus, Pencil, Play, Plus } from 'lucide-react';
import Modal from '../components/Modal';
import ResourceGrid from '../components/ResourceGrid';
import { EmptyState, Page } from '../components/Page';
import { CollectionForm } from './CollectionsView';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { plural } from '../utils/format';

const AddDialog = ({ collection, onClose }) => {
  const { refresh } = useApp();
  const [all, setAll] = useState([]);
  const [query, setQuery] = useState('');
  useEffect(() => { window.electronAPI.getAllResources().then(setAll); }, []);
  const inside = new Set(collection.resources.map((r) => r.id));
  const shown = all.filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 100);
  return (
    <Modal title={`Add to ${collection.name}`} onClose={onClose} footer={<button className="btn-primary" onClick={onClose}>Done</button>}>
      <input autoFocus className="input mb-3" aria-label="Find a resource" placeholder="Find a resource" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="h-80 overflow-y-auto">
        {shown.map((r) => {
          const added = inside.has(r.id);
          return (
            <li key={r.id}>
              <button
                className="menu-item"
                aria-pressed={added}
                onClick={async () => {
                  if (added) await window.electronAPI.removeResourceFromCollection(collection.id, r.id);
                  else await window.electronAPI.addResourceToCollection(collection.id, r.id);
                  refresh();
                }}
              >
                <span className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border ${added ? 'border-primary-600 bg-primary-600 text-white' : 'border-gray-400'}`}>{added && <Check className="h-3.5 w-3.5" />}</span>
                <span className="truncate">{r.title}</span>
              </button>
            </li>
          );
        })}
        {!shown.length && <li className="hint p-4 text-center">Nothing matches.</li>}
      </ul>
    </Modal>
  );
};

const CollectionDetailView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { version, refresh } = useApp();
  const [collection, setCollection] = useState(null);
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    window.electronAPI.getCollectionById(Number(id)).then((data) => {
      if (data) setCollection(data);
      else navigate('/collections', { replace: true });
    });
  }, [id, version]);

  if (!collection) return null;
  const { resources } = collection;
  const done = resources.filter((r) => r.status === 'completed').length;
  const next = resources.find((r) => r.status === 'in_progress') || resources.find((r) => r.status !== 'completed');

  return (
    <div>
      <div className="mx-auto max-w-6xl px-8 pt-6"><button className="btn-quiet -ml-3" onClick={() => navigate('/collections')}><ArrowLeft className="h-4 w-4" />Collections</button></div>
      <Page
        title={<span className="flex items-center gap-3"><Folder className="h-7 w-7 flex-shrink-0" style={{ color: collection.color }} />{collection.name}</span>}
        subtitle={resources.length ? `${plural(resources.length, 'resource')}, ${done} completed` : undefined}
        actions={(
          <>
            <button className="btn-secondary" onClick={() => setDialog('edit')}><Pencil className="h-4 w-4" />Edit</button>
            <button className="btn-secondary" onClick={() => setDialog('add')}><Plus className="h-4 w-4" />Add resources</button>
            {next && <button className="btn-primary" onClick={() => navigate(`/learn/${next.id}`)}><Play className="h-4 w-4" />{done || next.status === 'in_progress' ? 'Continue' : 'Start'}</button>}
          </>
        )}
      >
        {collection.description && !/^https?:/.test(collection.description) && <p className="-mt-2 mb-6 max-w-prose text-gray-600 dark:text-gray-300">{collection.description}</p>}
        {resources.length === 0 ? (
          <EmptyState icon={Folder} title="This collection is empty" action={<button className="btn-primary" onClick={() => setDialog('add')}>Add resources</button>} />
        ) : (
          <ResourceGrid
            resources={resources}
            extraActions={[{
              label: 'Remove from collection',
              icon: FolderMinus,
              onClick: async (resource) => {
                await window.electronAPI.removeResourceFromCollection(collection.id, resource.id);
                refresh();
                toast.success('Removed from this collection');
              },
            }]}
          />
        )}
        {dialog === 'edit' && <CollectionForm collection={collection} onClose={() => setDialog(null)} onSaved={refresh} />}
        {dialog === 'add' && <AddDialog collection={collection} onClose={() => setDialog(null)} />}
      </Page>
    </div>
  );
};

export default CollectionDetailView;
