import { BookOpen, Clapperboard, FileText, GraduationCap, Shapes } from 'lucide-react';

export const CATEGORIES = [
  { id: 'learning', label: 'Learning', icon: GraduationCap, color: '#1f977f' },
  { id: 'movie', label: 'Movies', icon: Clapperboard, color: '#a24a78' },
  { id: 'book', label: 'Books', icon: BookOpen, color: '#c2742c' },
  { id: 'article', label: 'Articles', icon: FileText, color: '#3f7fc4' },
  { id: 'other', label: 'Other', icon: Shapes, color: '#64736e' },
];

export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[4];

export const STATUSES = [
  { id: 'want_to_start', label: 'To start' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
];

export const getStatus = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0];

export const tagsOf = (resource) => (resource.tags ? resource.tags.split(',').map((t) => t.trim()).filter(Boolean) : []);

/** "youtube.com" for links, "PDF" for files. */
export const sourceLabel = (source) => {
  if (!source) return '';
  if (/^(https?:|www\.)/i.test(source)) {
    try {
      return new URL(/^www/i.test(source) ? `https://${source}` : source).hostname.replace(/^www\./, '');
    } catch {
      return 'Link';
    }
  }
  const extension = /\.(\w{2,5})"?$/.exec(source)?.[1];
  return extension ? extension.toUpperCase() : 'File';
};
