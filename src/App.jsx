import React from 'react';
// Hash routing also works when the packaged app is loaded from a file
import { HashRouter, Outlet, Route, Routes } from 'react-router-dom';
import LibraryView from './pages/LibraryView';
import DetailView from './pages/DetailView';
import SettingsView from './pages/SettingsView';
import CollectionsView from './pages/CollectionsView';
import CollectionDetailView from './pages/CollectionDetailView';
import DashboardView from './pages/DashboardView';
import WorkspaceView from './pages/WorkspaceView';
import NotesView from './pages/NotesView';
import Sidebar from './components/Sidebar';
import { AppProvider } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';

const Shell = () => (
  <div className="flex h-screen">
    <Sidebar />
    <main className="min-w-0 flex-1 overflow-y-auto"><Outlet /></main>
  </div>
);

const App = () => (
  <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <ToastProvider>
      <AppProvider>
        <Routes>
          <Route path="/learn/:id" element={<WorkspaceView />} />
          <Route element={<Shell />}>
            <Route path="/" element={<LibraryView />} />
            <Route path="/resource/:id" element={<DetailView />} />
            <Route path="/notes" element={<NotesView />} />
            <Route path="/collections" element={<CollectionsView />} />
            <Route path="/collection/:id" element={<CollectionDetailView />} />
            <Route path="/dashboard" element={<DashboardView />} />
            <Route path="/settings" element={<SettingsView />} />
          </Route>
        </Routes>
      </AppProvider>
    </ToastProvider>
  </HashRouter>
);

export default App;
