# ResourceHub

A beautiful desktop application for managing all your learning resources, movies, books, and media in one place.

## 🚀 Features

- **Unified Feed**: Browse all your resources in a beautiful, card-based layout
- **Smart Filtering**: Filter by category (Learning, Movies, Books, Articles, Other)
- **Instant Search**: Find any resource quickly
- **Progress Tracking**: Track your progress on courses, books, and more
- **Notes & Tags**: Add personal notes and organize with tags
- **Dark Mode**: Beautiful light and dark themes
- **Local Storage**: All data stored locally in SQLite database
- **Export/Import**: Backup and restore your data

## 💻 Tech Stack

- **Electron** - Desktop application framework
- **React** - UI framework
- **TailwindCSS** - Styling
- **SQLite** - Local database
- **Vite** - Build tool

## 📦 Installation

### Prerequisites
- Node.js (v18 or later)
- npm (comes with Node.js)

### Setup

1. Install dependencies:
```bash
npm install
```

2. Run in development mode:
```bash
npm run dev
```

3. Build for production:
```bash
npm run build
```

4. Package as Windows executable:
```bash
npm run package:win
```

## 🎯 Usage

### Adding Resources
1. Click the "+ Add New" button
2. Fill in the resource details (title, category, URL/file path)
3. Add tags and notes (optional)
4. Click "Add Resource"

### Managing Resources
- **View Details**: Click on any resource card
- **Track Progress**: Use the progress slider in detail view
- **Mark Complete**: Click the "Mark as Completed" button
- **Delete**: Click the trash icon

### Organizing
- **Search**: Use the search bar to find resources by title, notes, or tags
- **Filter**: Click category tabs to filter by type
- **Tags**: Add tags when creating resources for better organization

## 📁 Project Structure

```
ResourceHub/
├── electron/           # Electron main process
│   ├── main.js        # App entry point
│   ├── preload.js     # IPC bridge
│   └── database.js    # SQLite operations
├── src/               # React source code
│   ├── components/    # Reusable UI components
│   ├── pages/         # Main views
│   ├── App.jsx        # Main app component
│   └── index.jsx      # React entry point
├── public/            # Static assets
└── package.json       # Dependencies and scripts
```

## 🎨 Customization

### Themes
Switch between light and dark mode using the moon/sun icon in the header or in Settings.

### Categories
The app supports these categories:
- 📚 Learning (courses, tutorials)
- 🎬 Movies
- 📖 Books
- 📰 Articles
- 🎨 Other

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
