/** SQLite timestamps are UTC without a timezone marker. */
export const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value) =>
  parseDate(value)?.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) ?? '';

export const formatRelative = (value) => {
  const date = parseDate(value);
  if (!date) return '';
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  if (minutes < 2880) return 'yesterday';
  if (minutes < 10080) return `${Math.floor(minutes / 1440)} days ago`;
  return formatDate(value);
};

/** 3725 -> "1:02:05" */
export const formatTime = (seconds) => {
  const total = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** The saved place in a resource, in words: "12:30", "Page 14". */
export const describeResume = (resume) => {
  if (!resume) return null;
  if (resume.unit === 'time') return formatTime(resume.value);
  if (resume.unit === 'page') return `Page ${resume.value}${resume.total ? ` of ${resume.total}` : ''}`;
  if (resume.unit === 'cfi') return resume.label || 'Your last page';
  if (resume.unit === 'web') return resume.value ? formatTime(resume.value) : 'Your last page';
  return null;
};

export const parseResume = (resource) => {
  try {
    return resource?.resume ? JSON.parse(resource.resume) : null;
  } catch {
    return null;
  }
};
