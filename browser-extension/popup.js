const $ = (id) => document.getElementById(id);
let tags = [];
let thumbnail = '';

function showMessage(text, isError = false) {
  $('message').textContent = text;
  $('message').className = isError ? 'error' : '';
}

function addTag(text) {
  const tag = text.trim().replace(/,+$/, '');
  if (tag && !tags.includes(tag)) tags.push(tag);
  renderTags();
}

function renderTags() {
  $('tags').replaceChildren(...tags.map((tag) => {
    const chip = document.createElement('span');
    chip.className = 'tag';
    chip.textContent = tag; // page text, so never as HTML
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${tag}`);
    remove.addEventListener('click', () => { tags = tags.filter((t) => t !== tag); renderTags(); });
    chip.append(remove);
    return chip;
  }));
}

$('tag').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ',') return;
  e.preventDefault();
  addTag(e.target.value);
  e.target.value = '';
});

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  addTag($('tag').value);
  $('tag').value = '';
  $('save').disabled = true;
  showMessage('Saving… ResourceHub may ask you to allow this the first time.');
  const result = await saveToApp({
    title: $('title').value.trim(),
    url: $('url').value.trim(),
    category: $('category').value,
    description: $('description').value.trim(),
    thumbnail_url: thumbnail,
    tags,
  });
  showMessage(result.message, !result.success);
  if (result.success) setTimeout(() => window.close(), 1500);
  else $('save').disabled = false;
});

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const [running, page] = await Promise.all([isAppRunning(), readPage(tab)]);
  $('title').value = page.title;
  $('url').value = page.url;
  $('description').value = page.description;
  thumbnail = page.thumbnail_url;
  if (page.site) addTag(page.site);
  $('save').disabled = !running;
  if (!running) showMessage('ResourceHub is not running. Open it, then open this again.', true);
})();
