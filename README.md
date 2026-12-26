# ResourceHub

One place to learn. Save courses, videos, books, articles and files, then open them inside the app with your notes beside them. Everything is stored on your computer.

## Features

**Learning**
- Websites, YouTube, PDF, EPUB, video, audio, images and text open inside the app, next to your notes.
- It remembers where you stopped: the video time, the PDF page or the place in a book.
- Links in your notes lead back to an exact moment or page.
- Highlight text in PDFs and books in four colours, and collect the highlights in a note.

**Notes**
- Rich-text notes linked to resources, with images, tables and checklists. Type `/` for every option.
- Link notes to each other with `[[`. Each note shows which notes link to it.
- Import Notion `.zip` exports, Word, Markdown, text, HTML, PDF and images. Export to Markdown or PDF.
- Photos of paper notes become one PDF. The text inside PDFs, scans and photos can be searched. Printed text works best; handwriting often does not.

**Library**
- Search everything with `Ctrl+K`: resources, notes, highlights and collections.
- Import YouTube playlists and browser bookmarks, or drop files on the library.
- Collections, tags, ratings, filters, goals and a progress page.
- Automatic backups that include notes, highlights, files, collections, goals and pictures.
- A browser extension that saves pages and links.

## Install

You need Node.js 22.12 or later.

```bash
npm install
npm run dev
```

On Windows you can also double-click `start.bat`. The first start downloads Electron if it is missing.

### Browser extension

1. Open `chrome://extensions`, `edge://extensions` or `brave://extensions`.
2. Turn on **Developer mode** and choose **Load unpacked**.
3. Select the `browser-extension` folder.
4. The first time you save a page, ResourceHub asks whether to allow the extension. Choose **Allow**.

ResourceHub must be running when you save. After updating the app, press **Reload** on the extension's card.

## Using it

### Learn and take notes
- Click a card to open it beside its notes. Drag the divider, or show only one side.
- While a video or PDF is open, press `Alt+T` in a note to insert the current time or page. Click it later to go back there.
- Notes save as you type.

### Highlight
- Select text in a PDF or EPUB and choose a colour. Click a highlight to change its colour or remove it.
- **Add to note** puts the text in the open note with a link back to its place. If no note is open, one is made for that resource.
- The marker button above the page lists all highlights and can add them all to a note.
- Scanned PDFs have no selectable text, so they cannot be highlighted.

### Write
- Type `/` at the start of a line or after a space, then keep typing to filter. Use the arrows and `Enter`, or click.
- Type `[[` and part of a title to link a note, or to create a new one. Links follow when a note is renamed.

### Import
- **Notes from Notion:** in Notion, export as *Markdown & CSV*, then import the `.zip` on the Notes page.
- **YouTube playlist:** Library > Import. The playlist becomes a collection. Import it again to add new videos.
- **Bookmarks:** export them from your browser as an HTML file, then use Library > Import.

### Backups
- A backup is made every week and the newest five are kept. Change this in Settings.
- For safety against a broken disk, choose a backup folder on another drive or in a synced folder.
- Restoring adds what is missing. It does not remove or duplicate anything.

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl+K` | Search everything (`/` also works outside a note) |
| `Ctrl+F` | Search the library, or find in a PDF |
| `Ctrl+N` | Add a resource |
| `Alt+T` | Insert the current time or page into a note |
| `/` in a note | Headings, lists, tables and more |
| `[[` in a note | Link to another note |
| `Ctrl+Shift+L` / `N` / `C` | Library / Notes / Collections |
| `Ctrl+D` | Progress |
| `Ctrl+,` | Settings |
| `?` | Show all shortcuts |

## Your data

- The library is in `%APPDATA%/resourcehub/resources.db`, with notes and pictures beside it.
- Nothing is uploaded. The app goes online only to open your links and fetch their titles and pictures.
- The extension server listens only on this computer (port 3001) and accepts only extensions you allowed.

## Project structure

```
electron/            Main process
  main.js            Window and app commands
  preload.js         What the pages may call
  database.js        SQLite storage
  notesManager.js    Note files, import and export
  backup.js          Backups and restore
  importers.js       Bookmarks and playlists
  ocr.js             Text recognition
  viewer.js          Serves files to the viewers and limits websites
  extensionServer.js Receives saves from the browser extension
src/
  pages/             One file per page
  viewers/           PDF, EPUB, media and website viewers
  components/        Shared interface parts
  context/           Dialogs, theme and messages
  utils/             Helpers
browser-extension/   The browser extension
```

Scripts: `npm run dev` starts the app for development, and `npm run build` builds the pages.

## Problems

- **The extension says ResourceHub is not running:** open the app. Only one copy can use port 3001.
- **The extension was blocked by mistake:** save again and choose **Allow**.
- **A video file does not play:** some formats, such as many `.avi` and `.mkv` files, cannot be played inside the app. Use "Open in default app".

## License

MIT
