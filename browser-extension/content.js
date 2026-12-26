// Runs in the open page when the user saves it. The last value is the result.
(() => {
  const meta = (...names) => {
    for (const name of names) {
      const value = document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content?.trim();
      if (value) return value;
    }
    return '';
  };
  // Video sites change the page without reloading, which leaves old details behind
  const video = location.hostname.endsWith('youtube.com') && new URLSearchParams(location.search).get('v');
  const title = document.title.replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '');
  const picture = video ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : meta('og:image', 'twitter:image');

  return {
    url: location.href,
    title: (video ? title : meta('og:title', 'twitter:title')) || title || location.hostname,
    description: video ? '' : meta('og:description', 'twitter:description', 'description'),
    thumbnail_url: picture ? new URL(picture, location.href).href : '',
    site: meta('og:site_name'),
  };
})();
