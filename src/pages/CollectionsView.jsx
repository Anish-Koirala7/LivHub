import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Folder, ListVideo, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import Menu from '../components/Menu';
import Modal from '../components/Modal';
import { EmptyState, Page } from '../components/Page';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { plural } from '../utils/format';

const COLORS = [
  ['#1f977f', 'Green'], ['#3f7fc4', 'Blue'], ['#6d63c9', 'Violet'], ['#a24a78', 'Plum'],
  ['#dc2626', 'Red'], ['#c2742c', 'Orange'], ['#a68a1f', 'Olive'], ['#64736e', 'Grey'],
];

export const CollectionForm = ({ collection, onClose, onSaved }) => {
  const toast = useToast();
  const [form, setForm] = useState({
    name: collection?.name || '', description: collection?.description || '', color: collection?.color || COLORS[0][0],
  });
  const save = async (e) => {
    e.preventDefault();
    const data = { ...form, name: form.name.trim() };
    if (!data.name) return;
    try {
      if (collection) await window.electronAPI.updateCollection(collection.id, data);
      else await window.electronAPI.createCollection(data.name, data.description, data.color);
      onSaved();
      onClose();
    } catch (error) {
      console.error('Error saving collection:', error);
      toast.error('The collection could not be saved');
    }
  };
  return (
    <Modal
      title={collection ? 'Edit collection' : 'New collection'}
      size="max-w-md"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button form="collection-form" className="btn-primary" disabled={!form.name.trim()}>{collection ? 'Save changes' : 'Create collection'}</button>
        </>
      )}
    >
      <form id="collection-form" onSubmit={save} className="space-y-4">
        <div><label className="label" htmlFor="c-name">Name</label><input id="c-name" autoFocus className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="c-about">Description</label><textarea id="c-about" rows={2} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        <fieldset>
          <legend className="label">Colour</legend>
          <div className="flex gap-2">
            {COLORS.map(([value, name]) => (
              <button key={value} type="button" title={name} aria-label={name} aria-pressed={form.color === value} onClick={() => setForm({ ...form, color: value })} className={`h-8 w-8 rounded-full ${form.color === value ? 'ring-2 ring-gray-900 ring-offset-2 dark:ring-white dark:ring-offset-gray-800' : ''}`} style={{ backgroundColor: value }} />
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
};

const CollectionsView = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { version, refresh, confirm, openImport } = useApp();
  const [collections, setCollections] = useState(null);
  const [editing, setEditing] = useState(null); // {} = new

  useEffect(() => {
    window.electronAPI.getAllCollections().then(setCollections).catch((error) => {
      console.error('Error loading collections:', error);
      setCollections([]);
    });
  }, [version]);

  const remove = async (collection) => {
    const sure = await confirm({ title: 'Delete this collection?', message: `"${collection.name}" will be deleted. The resources in it stay in your library.`, action: 'Delete' });
    if (!sure) return;
    await window.electronAPI.deleteCollection(collection.id);
    toast.success('Collection deleted');
    refresh();
  };

  if (!collections) return null;
  return (
    <Page
      title="Collections"
      subtitle="Group resources into courses, topics or playlists"
      actions={(
        <>
          <button className="btn-secondary" onClick={() => openImport('playlist')}><ListVideo className="h-4 w-4" />Import playlist</button>
          <button className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" />New collection</button>
        </>
      )}
    >
      {collections.length === 0 ? (
        <EmptyState icon={Folder} title="No collections yet" action={<button className="btn-primary" onClick={() => setEditing({})}>Create a collection</button>}>
          Put everything for one course or topic together, whatever kind of resource it is.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
          {collections.map((c) => (
            <li key={c.id} className="card relative flex items-start gap-1 p-4 transition-shadow hover:shadow-lift">
              <button className="flex min-w-0 flex-1 items-start gap-3 text-left" onClick={() => navigate(`/collection/${c.id}`)}>
                <span className="rounded-lg p-2.5" style={{ backgroundColor: `${c.color}26`, color: c.color }}><Folder className="h-5 w-5" /></span>
                <span className="min-w-0">
                  <span className="line-clamp-2 font-semibold leading-snug">{c.name}</span>
                  <span className="hint block">{plural(c.resource_count, 'resource')}</span>
                  {c.description && !/^https?:/.test(c.description) && <span className="hint mt-1 line-clamp-2">{c.description}</span>}
                </span>
              </button>
              <Menu label={`More actions for ${c.name}`} icon={MoreHorizontal} items={[{ label: 'Edit', icon: Pencil, onClick: () => setEditing(c) }, { label: 'Delete', icon: Trash2, danger: true, onClick: () => remove(c) }]} />
            </li>
          ))}
        </ul>
      )}
      {editing && <CollectionForm collection={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={refresh} />}
    </Page>
  );
};

export default CollectionsView;
