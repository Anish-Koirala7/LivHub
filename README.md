# ResourceHub

A beautiful desktop application for managing all your learning resources, movies, books, and media in one place. Includes a browser extension for one-click saving from any webpage!

## 🚀 Features

### Desktop App
- **Unified Feed**: Browse all your resources in a beautiful, card-based layout
- **Smart Filtering**: Filter by category (Learning, Movies, Books, Articles, Other)
- **Advanced Filters**: Multi-select status, tags, ratings with powerful sorting
- **Instant Search**: Find any resource quickly with real-time search
- **Progress Tracking**: Track your progress on courses, books, and more
- **Learning Workspace**: Watch, read or browse a resource with your notes beside it, in one window
- **In-App Viewer**: Websites, YouTube, PDFs, videos, audio, images and text files open inside the app
- **Notes Vault**: Rich-text notes linked to resources, plus PDFs, images and photos of handwritten pages
- **Import & Export Notes**: Import Markdown, text, HTML, PDF and images; export to Markdown or PDF
- **Tags & Quick Notes**: Organize with tags and add a short note to any resource
- **Collections**: Organize resources into custom playlists/folders
- **Smart Recommendations**: Get similar resources based on tags and interests
- **Activity Dashboard**: Visualize your progress with charts and analytics
- **Goals & Reminders**: Set learning goals with desktop notifications
- **Resource Timeline**: Track all changes and activities
- **Dark Mode**: Beautiful light and dark themes
- **Local Storage**: All data stored locally in SQLite database
- **Export/Import**: Backup and restore your data
- **Keyboard Shortcuts**: Power user shortcuts for faster navigation
- **Drag & Drop**: Drop files directly to import them
- **File Watcher**: Auto-import files from monitored folders

### Browser Extension
- 🚀 **One-click save** from any webpage
- 🎯 **Auto-detect** resource type (Video, Course, Article, Book)
- 🖼️ **Auto-fetch metadata** (title, description, thumbnail)
- 📁 **Smart categorization** based on URL patterns
- 🏷️ **Tag management** for easy organization
- 🔗 **Context menu** - Right-click any link to save
- 🔔 **Desktop notifications** when resources are saved
- 🎥 **Enhanced support** for YouTube, Udemy, Vimeo, Medium, GitHub

## 💻 Tech Stack

### Desktop Application
- **Electron 28.1.0** - Desktop application framework
- **React 18.2.0** - UI framework with hooks
- **React Router 6.21.1** - Client-side routing
- **TailwindCSS 3.4.0** - Utility-first CSS styling
- **SQLite (SQL.js)** - In-memory local database
- **Recharts 2.10.3** - Data visualization and charts
- **Chokidar 3.5.3** - File system watcher
- **Vite 5.0.8** - Fast build tool and dev server

### Browser Extension
- **Manifest V3** - Modern Chrome extension API
- **Service Worker** - Background task processing
- **Content Scripts** - Page metadata extraction
- **Chrome APIs** - Context menus, storage, tabs

## 📦 Installation

### Prerequisites
- Node.js (v18 or later)
- npm (comes with Node.js)

### Desktop App Setup

1. Clone or download the repository

2. Install dependencies:
```bash
npm install
```

3. Run in development mode:
```bash
npm run dev
```

4. Build for production:
```bash
npm run build
```

5. Package as Windows executable:
```bash
npm run package:win
```

### Browser Extension Installation

#### Chrome / Edge / Brave

1. Make sure the desktop app is running
2. Open your browser and navigate to:
   - Chrome: `chrome://extensions/`
   - Edge: `edge://extensions/`
   - Brave: `brave://extensions/`
3. Enable **Developer mode** (toggle in top-right corner)
4. Click **Load unpacked**
5. Select the `browser-extension` folder from your ResourceHub directory
6. The ResourceHub icon should appear in your toolbar!

#### Firefox (Manual)

1. Navigate to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select the `manifest.json` file from the `browser-extension` folder

**Note:** The desktop app must be running for the extension to work (it connects to `http://localhost:3001`)

## 🎯 Usage

### Desktop App

#### Learning and Taking Notes
- Click **Open** on a card to open its workspace: the resource on the left, its notes on the right. Drag the divider, or use the layout buttons to show only one side.
- Notes save as you type. Paste or drop images into a note; Ctrl+click a link to open it.
- **Import** accepts Markdown, text, HTML, PDF and images (or drop files on the notes list). For Notion, export as *Markdown & CSV*, unzip it, then import the `.md` files.
- The **camera** button combines photos of paper notes into one PDF.
- **Notes vault** (Ctrl+Shift+N) searches every note. Deleting a resource keeps its notes there.
- Settings > Export Data writes note files to a `-files` folder beside the JSON backup. Keep the two together.

#### Adding Resources
1. Click the "+ Add New" button (or press `Ctrl+N`)
2. Fill in the resource details:
   - **Title**: Resource name
   - **Category**: Learning, Movie, Book, Article, or Other
   - **URL or File**: Link or local file path
   - **Tags**: Comma-separated tags for organization
   - **Notes**: Personal notes or descriptions
3. Click "Add Resource"

**Auto-fetch metadata:** When adding a URL, click "Fetch Details" to automatically extract title, thumbnail, and description from YouTube, Udemy, IMDb, and other supported sites.

#### Managing Resources
- **View Details**: Click on any resource card
- **Track Progress**: Use the progress slider (0-100%)
- **Add Rating**: Click stars to rate (1-5 stars)
- **Edit Notes**: Click edit icon in detail view
- **Mark Status**: Change status (Want to Start, In Progress, Completed)
- **Delete**: Click trash icon (with confirmation)

#### Collections
1. Click the folder icon in header (or press `Ctrl+Shift+C`)
2. Click "Create Collection"
3. Name your collection, add description, choose color
4. Add resources from detail view → "Add to Collection" button
5. View collection to see all resources inside

#### Dashboard & Analytics
- Click chart icon in header (or press `Ctrl+D`)
- View progress over time (line chart)
- See category distribution (pie chart)
- Track completion rates (bar chart)
- Monitor current learning streak

#### Keyboard Shortcuts
Press `?` to see all shortcuts:
- `Ctrl+N` - New resource
- `Ctrl+F` or `/` - Focus search
- `Ctrl+D` - Dashboard
- `Ctrl+K` - Collections
- `Ctrl+1-5` - Quick category filter
- `Esc` - Go back / Close modal

#### Drag & Drop
Drag files directly onto the feed to import them instantly! Supports videos, PDFs, ebooks, and documents.

### Browser Extension

#### Method 1: Extension Popup
1. Navigate to any webpage you want to save
2. Click the ResourceHub extension icon in toolbar
3. Review the auto-filled information (title, URL, category, thumbnail)
4. Add tags if desired
5. Click "Save to ResourceHub"
6. Resource appears in desktop app immediately!

#### Method 2: Context Menu
1. Right-click on any link, video, image, or page
2. Select **"Save to ResourceHub"** from the context menu
3. Resource is automatically saved with detected metadata

#### Supported Websites
Works on **any website**, with enhanced support for:
- 🎥 **YouTube** - Video title, thumbnail, duration
- 📚 **Udemy, Coursera** - Course details, instructor
- 🎬 **Vimeo, Twitch** - Video metadata
- 📖 **Medium, Dev.to** - Article title, description, featured image
- 💻 **GitHub, Stack Overflow** - Repository/question details
- 🎬 **IMDb** - Movie/show info, poster, rating

#### Auto-Categorization
The extension intelligently detects resource type:
- **Learning**: Udemy, Coursera, edX, Khan Academy
- **Movie**: YouTube, Vimeo, Netflix, IMDb
- **Article**: Medium, Dev.to, blogs, news sites
- **Book**: Amazon, Goodreads, PDF/EPUB files
- **Other**: GitHub, documentation, everything else

## 📁 Project Structure

```
ResourceHub/
├── electron/              # Electron main process
│   ├── main.js           # App entry point & window management
│   ├── preload.js        # IPC bridge (contextBridge)
│   ├── database.js       # SQLite operations (800+ lines)
│   ├── metadataFetcher.js # URL metadata extraction
│   ├── fileWatcher.js    # File system monitoring
│   └── extensionServer.js # HTTP server for browser extension
├── src/                  # React source code
│   ├── components/       # 40+ reusable UI components
│   ├── pages/           # Main views (Feed, Detail, Dashboard, Collections)
│   ├── hooks/           # Custom React hooks
│   ├── context/         # React Context (Toast notifications)
│   ├── App.jsx          # Main app component with routing
│   └── index.jsx        # React entry point
├── browser-extension/    # Browser extension
│   ├── manifest.json    # Extension manifest v3
│   ├── background.js    # Service worker
│   ├── content.js       # Metadata extraction
│   ├── popup.html       # Extension UI
│   └── popup.js         # Popup logic
├── public/              # Static assets
└── package.json         # Dependencies and scripts
```

## 🔧 Advanced Features

### File System Watcher
Automatically imports files from monitored folders:
1. Go to Settings
2. Enable "File Watching"
3. Add folders to monitor (e.g., Downloads)
4. Select file types to watch (videos, PDFs, ebooks)
5. Files are auto-detected and you'll get a notification to import

### Goals & Tracking
Set learning goals with reminders:
1. Navigate to Settings → Goals
2. Click "Create New Goal"
3. Choose goal type (Complete Resources / Add Resources)
4. Set target and time period (Week / Month / Quarter)
5. Track progress automatically
6. Get desktop notification when goal achieved! 🎉

### Smart Recommendations
- View "Similar Resources" in detail page
- Based on shared tags and category
- "Continue Learning" section shows in-progress items
- Sorted by relevance and rating

### Batch Operations
1. Click checkbox icon in feed header
2. Select multiple resources
3. Bulk actions: Change status, Delete selected
4. Select All / Deselect All buttons

### Timeline & History
Every resource has an activity timeline showing:
- Created date
- Status changes
- Progress updates
- Rating changes
- All edits with timestamps

## 🎨 Customization

### Themes
Switch between light and dark mode using the moon/sun icon in the header or in Settings.

### Categories
The app supports these categories:
- 📚 **Learning** - Courses, tutorials, educational content
- 🎬 **Movies** - Videos, films, shows
- 📖 **Books** - Ebooks, audiobooks, reading material
- 📰 **Articles** - Blog posts, documentation, articles
- 🎨 **Other** - Everything else

### Collections Colors
When creating collections, choose from 8 vibrant colors:
- Indigo, Blue, Green, Yellow, Orange, Red, Pink, Purple

### Settings
Customize your experience in Settings:
- Theme preference (light/dark/system)
- File watching (enable/disable, select folders, file types)
- Browser extension server (enable/disable port 3001)
- Goals and reminders
- Export/import data

## 🔍 Troubleshooting

### Browser Extension Issues

**"Desktop app not running" error:**
1. Make sure ResourceHub desktop app is open and running
2. Check that the HTTP server is running on port 3001
3. Go to Settings → Enable "Browser Extension Support"
4. Try refreshing the webpage and extension

**Extension not detecting metadata:**
- Refresh the page and try again
- Some websites may block metadata extraction
- Manually edit the fields before saving
- Check browser console for errors (F12)

**Extension not appearing:**
- Make sure you loaded from the correct folder
- Check `chrome://extensions/` for errors
- Click "Reload" button on the extension card

### Desktop App Issues

**App won't start:**
- Check if port 3001 is already in use
- Try running `npm run dev` to see error messages
- Delete `resourcehub.db` to reset database

**File watcher not working:**
- Check folder permissions
- Verify folder path is correct
- Enable file watching in Settings
- Restart the app after changing settings

**Images not loading:**
- Check internet connection for URL thumbnails
- Verify image URLs are valid
- Local files need absolute paths

## 🔒 Privacy & Security

- ✅ **All data stored locally** - No cloud, no external servers
- ✅ **No tracking** - No analytics, no telemetry
- ✅ **No account required** - Completely offline-first
- ✅ **Context isolation** - Secure Electron configuration
- ✅ **Extension privacy** - Only connects to your local app
- ✅ **Open source** - Fully transparent codebase

## 📊 Current Status

**Version:** 0.9.7 (53% towards v1.0)  
**Completion:** 53/100 enhancement points  
**Features:** All core features complete, performance optimization pending

For detailed implementation documentation, see the `version1.0 docs` folder.

## 🚀 Roadmap

### Coming Soon
- ⚡ Performance optimization (virtual scrolling, lazy loading)
- 📱 Mobile companion app
- 🔄 Cloud sync (optional)
- 🤖 AI-powered recommendations
- 📅 Calendar integration
- 🔖 Browser bookmarks import

## 📝 License

MIT License - Free to use and modify

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

---

**Built with ❤️ for learners and knowledge collectors**

## 🔒 Data & Privacy

- All data is stored locally on your computer
- No cloud sync or external servers
- Database location: `%APPDATA%/ResourceHub/resources.db`
- Export your data anytime from Settings

## 🛠️ Development

### Available Scripts

- `npm run dev` - Start development mode with hot reload
- `npm run build` - Build React app for production
- `npm run package` - Package app for distribution
- `npm run package:win` - Package for Windows

### Adding Features

1. Create new components in `src/components/`
2. Add new pages in `src/pages/`
3. Update routes in `src/App.jsx`
4. Add database operations in `electron/database.js`
5. Expose to renderer in `electron/preload.js`

## 📝 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🙏 Acknowledgments

Built with:
- [Electron](https://www.electronjs.org/)
- [React](https://react.dev/)
- [TailwindCSS](https://tailwindcss.com/)
- [Lucide Icons](https://lucide.dev/)
- [Better SQLite3](https://github.com/WiseLibs/better-sqlite3)

---

**Enjoy organizing your resources! 🎉**
