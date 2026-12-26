import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderOpen, ImagePlus, Star, Trash2 } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, STATUSES, tagsOf } from '../utils/categories';
import { categoryForFile } from '../utils/viewer';

const isLink = (source) => /^(https?:\/\/|www\.)/i.test(source.trim());

/** Adds a resource, or edits one when given. Nothing is saved until Save is pressed. */
const ResourceForm = ({ resource, onClose }) => {
  const { refresh } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    source_path: resource?.source_path || '',
    title: resource?.title || '',
    category: CATEGORIES.some((c) => c.id === resource?.category) ? resource.category : 'learning',
    tags: resource ? tagsOf(resource).join(', ') : '',
    status: resource?.status || 'want_to_start',
    progress: resource?.progress || 0,
    rating: resource?.rating || 0,
    notes: resource?.notes || '',
    thumbnail_url: resource?.thumbnail_url || '',
  });
  const [categoryChosen, setCategoryChosen] = useState(Boolean(resource));
  const [cover, setCover] = useState({ path: null, remove: false });
  const [allTags, setAllTags] = useState([]);
  const [duplicate, setDuplicate] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));

  useEffect(() => { window.electronAPI.getAllTags().then((tags) => setAllTags(tags.map((t) => t.name))); }, []);

  /** Fill in what can be found out about a link or file, without overwriting typing. */
  const inspect = async (value) => {
    const source = value.trim();
    if (!source || source === resource?.source_path) { setDuplicate(null); return; }
    const found = await window.electronAPI.findBySource(source);
    setDuplicate(found && found.id !== resource?.id ? found : null);
    if (!isLink(source)) {
      const name = source.split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
      setForm((f) => ({ ...f, title: f.title || name, category: categoryChosen ? f.category : categoryForFile(source) }));
      return;
    }
    setFetching(true);
    const details = await window.electronAPI.fetchMetadata(/^www/i.test(source) ? `https://${source}` : source).catch(() => null);
    setFetching(false);
    if (!details) return;
    setForm((f) => (f.source_path.trim() !== source ? f : {
      ...f,
      title: f.title || details.title || '',
      thumbnail_url: details.thumbnail || f.thumbnail_url,
      notes: f.notes || details.description || '',
    }));
  };

  const browse = async () => {
    const file = await window.electronAPI.selectFile();
    if (file) { set({ source_path: file }); inspect(file); }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError('Give the resource a title.'); return; }
    setSaving(true);
    setError('');
    const source = form.source_path.trim();
    const unchanged = resource && source === resource.source_path;
    const data = {
      ...form,
      title: form.title.trim(),
      source_path: source,
      source_type: unchanged ? resource.source_type : !source ? 'manual' : isLink(source) ? 'url' : 'file',
      type: form.category,
      progress: Number(form.progress),
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    };
    try {
      let { id } = resource || {};
      if (resource) await window.electronAPI.updateResource(id, data);
      else id = await window.electronAPI.createResource(data);
      if (cover.remove) await window.electronAPI.removeThumbnail(id);
      if (cover.path) {
        const result = await window.electronAPI.uploadThumbnail(id, cover.path);
        if (!result.success) toast.error(`The picture was not saved: ${result.error}`);
      }
      refresh();
      toast.success(resource ? 'Changes saved' : 'Added to your library');
      onClose();
    } catch (problem) {
      console.error('Error saving resource:', problem);
      setError('The resource could not be saved. Please try again.');
      setSaving(false);
    }
  };

  const lastTag = form.tags.split(',').pop().trim().toLowerCase();
  const suggestions = lastTag ? allTags.filter((t) => t.startsWith(lastTag) && t !== lastTag).slice(0, 5) : [];
  const hasCover = cover.path || (resource?.custom_thumbnail && !cover.remove);

  return (
    <Modal
      title={resource ? 'Edit resource' : 'Add a resource'}
      size="max-w-xl"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="resource-form" className="btn-primary" disabled={saving}>{resource ? 'Save changes' : 'Add to library'}</button>
        </>
      )}
    >
      <form id="resource-form" onSubmit={save} className="space-y-5" noValidate>
        <div>
          <label className="label" htmlFor="rf-source">Link or file</label>
          <div className="flex gap-2">
            <input
              id="rf-source"
              autoFocus={!resource}
              className="input"
              placeholder="Paste a web address, or choose a file"
              value={form.source_path}
              onChange={(e) => set({ source_path: e.target.value })}
              onBlur={(e) => inspect(e.target.value)}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text').trim();
                if (isLink(text) && !form.source_path) { e.preventDefault(); set({ source_path: text }); inspect(text); }
              }}
            />
            <button type="button" className="btn-secondary" onClick={browse}><FolderOpen className="h-4 w-4" />Browse</button>
          </div>
          {fetching && <p className="hint mt-1.5">Looking up the title and picture…</p>}
          {duplicate && (
            <p className="mt-1.5 text-sm text-amber-700 dark:text-amber-400">
              Already saved as “{duplicate.title}”.{' '}
              <button type="button" className="font-semibold underline" onClick={() => { onClose(); navigate(`/learn/${duplicate.id}`); }}>Open it</button>
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="rf-title">Title</label>
          <input id="rf-title" className="input" value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </div>

        <fieldset>
          <legend className="label">Category</legend>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map(({ id, label, icon: Icon, color }) => (
              <label
                key={id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium focus-within:ring-2 focus-within:ring-primary-500 ${
                  form.category === id ? 'border-gray-900 bg-gray-100 dark:border-gray-200 dark:bg-gray-700' : 'border-gray-300 dark:border-gray-600'
                }`}
              >
                <input type="radio" name="category" value={id} checked={form.category === id} onChange={() => { setCategoryChosen(true); set({ category: id }); }} className="sr-only" />
                <Icon className="h-4 w-4" style={{ color }} />{label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor="rf-tags">Tags</label>
          <input id="rf-tags" className="input" placeholder="Separate with commas" value={form.tags} onChange={(e) => set({ tags: e.target.value })} />
          {suggestions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {suggestions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="rounded-full bg-gray-100 px-2.5 py-0.5 text-sm hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600"
                  onClick={() => set({ tags: `${[...form.tags.split(',').slice(0, -1).map((t) => t.trim()), tag].join(', ')}, ` })}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="rf-status">Status</label>
            <select id="rf-status" className="input" value={form.status} onChange={(e) => set({ status: e.target.value })}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <span className="label">Rating</span>
            <div className="flex h-[38px] items-center">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={form.rating === n} onClick={() => set({ rating: form.rating === n ? 0 : n })} className="p-0.5">
                  <Star className={`h-6 w-6 ${n <= form.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-gray-600'}`} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {form.status === 'in_progress' && (
          <div>
            <label className="label" htmlFor="rf-progress">Progress: {form.progress}%</label>
            <input id="rf-progress" type="range" min="0" max="100" value={form.progress} onChange={(e) => set({ progress: Number(e.target.value) })} className="w-full accent-primary-600" />
          </div>
        )}

        <div>
          <label className="label" htmlFor="rf-notes">Quick note</label>
          <textarea id="rf-notes" rows={3} className="input resize-y" placeholder="What is this about, or why did you save it?" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={async () => {
              const path = await window.electronAPI.selectImage();
              if (path) setCover({ path, remove: false });
            }}
          >
            <ImagePlus className="h-4 w-4" />{hasCover ? 'Change picture' : 'Choose a picture'}
          </button>
          {hasCover && <button type="button" className="btn-quiet" onClick={() => setCover({ path: null, remove: true })}><Trash2 className="h-4 w-4" />Remove</button>}
          {cover.path && <span className="hint truncate">{cover.path.split(/[\\/]/).pop()}</span>}
        </div>

        {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
      </form>
    </Modal>
  );
};

export default ResourceForm;
