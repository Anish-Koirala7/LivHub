const KINDS = {
  pdf: ['pdf'],
  epub: ['epub'],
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

/** Guess a category for a local file. */
export const categoryForFile = (path) => {
  const { kind } = getViewer(path);
  if (kind === 'video') return 'movie';
  if (kind === 'pdf' || kind === 'epub' || /\.(mobi|azw3?)$/i.test(path)) return 'book';
  if (kind === 'text' || /\.(docx?|rtf)$/i.test(path)) return 'article';
  return 'other';
};

export const youtubeId = (url) =>
  /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(url || '')?.[1] || null;

/** The same page, starting at a given second where the site supports it. */
export const atTime = (url, seconds) => {
  if (!youtubeId(url) || !(seconds > 0)) return url;
  const target = new URL(url);
  target.searchParams.set('t', `${Math.floor(seconds)}s`);
  return target.href;
};

const site = (url) => {
  try {
    return new URL(url).hostname.split('.').slice(-2).join('.').replace('youtu.be', 'youtube.com');
  } catch {
    return null;
  }
};
export const sameSite = (a, b) => Boolean(site(a)) && site(a) === site(b);
