const KINDS = {
  pdf: ['pdf'],
  video: ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'ogv'],
  audio: ['mp3', 'm4a', 'wav', 'ogg', 'flac'],
  image: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'],
  text: ['txt', 'md'],
};

/** Work out how a resource can be shown inside the app. */
export const getViewer = (source) => {
  const path = (source || '').trim();
  if (!path) return { kind: 'none' };
  if (/^https?:\/\//i.test(path)) return { kind: 'web', url: path };
  if (/^www\./i.test(path)) return { kind: 'web', url: `https://${path}` };
  const extension = path.replace(/"$/, '').split('.').pop().toLowerCase();
  const kind = Object.keys(KINDS).find((k) => KINDS[k].includes(extension));
  return { kind: kind || 'unsupported', extension };
};

/** SQLite timestamps are UTC without a timezone marker. */
export const formatNoteDate = (timestamp) => {
  if (!timestamp) return '';
  const date = new Date(`${timestamp.replace(' ', 'T')}Z`);
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
