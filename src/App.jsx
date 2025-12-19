import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import FeedView from './pages/FeedView';
import DetailView from './pages/DetailView';
import SettingsView from './pages/SettingsView';
import CollectionsView from './pages/CollectionsView';
import CollectionDetailView from './pages/CollectionDetailView';
import DashboardView from './pages/DashboardView';

function App() {
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    // Load theme from settings
    if (window.electronAPI) {
      window.electronAPI.getSetting('theme').then(savedTheme => {
        if (savedTheme) {
          setTheme(savedTheme);
          document.documentElement.classList.toggle('dark', savedTheme === 'dark');
        }
      });
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
    if (window.electronAPI) {
      window.electronAPI.setSetting('theme', newTheme);
    }
  };

  return (
    <Router>
      <div className="min-h-screen">
        <Routes>
          <Route path="/" element={<FeedView theme={theme} toggleTheme={toggleTheme} />} />
          <Route path="/resource/:id" element={<DetailView theme={theme} toggleTheme={toggleTheme} />} />
          <Route path="/dashboard" element={<DashboardView theme={theme} toggleTheme={toggleTheme} />} />
          <Route path="/settings" element={<SettingsView theme={theme} toggleTheme={toggleTheme} />} />
          <Route path="/collections" element={<CollectionsView theme={theme} toggleTheme={toggleTheme} />} />
          <Route path="/collection/:id" element={<CollectionDetailView theme={theme} toggleTheme={toggleTheme} />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
