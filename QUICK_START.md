# 🚀 Quick Start Guide - ResourceHub

## Step 1: Install Dependencies

Open your terminal in the ResourceHub folder and run:

```bash
npm install
```

This will install all required packages (React, Electron, TailwindCSS, etc.). It may take a few minutes.

## Step 2: Start the Application

After installation completes, run:

```bash
npm run dev
```

This will:
1. Start the Vite development server
2. Launch the Electron app
3. Open the ResourceHub window

## Step 3: Start Using ResourceHub!

### Add Your First Resource

1. Click the **"+ Add New"** button in the top right
2. Fill in the details:
   - **Title**: e.g., "JavaScript Course"
   - **Category**: Choose from Learning, Movies, Books, etc.
   - **Source Type**: URL, Local File, or Manual
   - **URL/Path**: Paste a YouTube link, Udemy course, or select a file
   - **Tags**: Add tags like "javascript, programming" (optional)
   - **Status**: Want to Start / In Progress / Completed
   - **Notes**: Add any personal notes (optional)
3. Click **"Add Resource"**

### Browse and Filter

- Use the **search bar** to find resources
- Click **category tabs** to filter (All, Learning, Movies, Books, etc.)
- Click any **resource card** to view full details

### Track Progress

1. Click on a resource card to open detail view
2. Click **"Edit"** in the Progress section
3. Drag the **progress slider** (0-100%)
4. Click **"Save Changes"**

### Organize with Tags

- Add tags when creating resources: "javascript, react, tutorial"
- Tags help you find related content
- View all tags in the resource detail view

## Keyboard Tips

- **Search**: Click the search bar or just start typing
- **Navigate**: Click cards to view details, use "Back to Feed" to return
- **Theme**: Click moon/sun icon to toggle dark/light mode

## Settings

Click the **⚙️ Settings** icon to:
- Toggle between Light and Dark themes
- View statistics (total resources, in progress, completed)
- Export your data as backup (JSON file)
- Import data from a backup

## Tips for Best Experience

### Organizing Learning Resources
- Add courses with "learning" category
- Use tags: platform name, technology, skill level
- Track progress as you complete sections
- Add notes about key takeaways

### Managing Movies & Books
- Add movies/books you want to watch/read
- Use "want_to_start" status for watchlist
- Mark as completed when finished
- Add ratings and notes

### Quick Actions
- **Open**: Opens the URL in browser or file in default app
- **Mark Complete**: Instantly marks resource as done
- **Delete**: Removes the resource (with confirmation)

## Common Issues

### Port Already in Use
If you see "Port 5173 is already in use":
- Close any other Vite/dev servers running
- Or change the port in `vite.config.js`

### Database Errors
If you encounter database issues:
- Check that `%APPDATA%/ResourceHub/` folder exists
- The app will create `resources.db` automatically

### Electron Won't Start
- Make sure Node.js v18+ is installed
- Run `npm install` again
- Try `npm run dev:vite` first, then `npm run dev:electron` separately

## Building for Production

When you're ready to create a standalone .exe:

```bash
npm run package:win
```

This creates an installer in the `release/` folder.

## Need Help?

Check the main README.md for more detailed documentation!

---

**Happy organizing! 📚🎬📖**
