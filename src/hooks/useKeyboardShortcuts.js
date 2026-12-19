import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export const useKeyboardShortcuts = ({ 
  onNewResource, 
  onFocusSearch, 
  onOpenSettings,
  onShowHelp,
  setSelectedCategory 
}) => {
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore shortcuts when typing in input fields
      const isInputFocused = 
        document.activeElement.tagName === 'INPUT' ||
        document.activeElement.tagName === 'TEXTAREA' ||
        document.activeElement.isContentEditable;

      // Ctrl+N - New resource
      if (e.ctrlKey && e.key === 'n' && !isInputFocused) {
        e.preventDefault();
        onNewResource?.();
      }

      // Ctrl+F - Focus search
      if (e.ctrlKey && e.key === 'f') {
        e.preventDefault();
        onFocusSearch?.();
      }

      // Ctrl+K - Command palette (focus search for now)
      if (e.ctrlKey && e.key === 'k') {
        e.preventDefault();
        onFocusSearch?.();
      }

      // Ctrl+, - Settings
      if (e.ctrlKey && e.key === ',') {
        e.preventDefault();
        onOpenSettings?.();
        navigate('/settings');
      }

      // Ctrl+D - Dashboard
      if (e.ctrlKey && e.key === 'd' && !isInputFocused) {
        e.preventDefault();
        navigate('/dashboard');
      }

      // Ctrl+Shift+C - Collections (Ctrl+C conflicts with browser copy)
      if (e.ctrlKey && e.shiftKey && e.key === 'C' && !isInputFocused) {
        e.preventDefault();
        navigate('/collections');
      }

      // Ctrl+Shift+N - Notes vault
      if (e.ctrlKey && e.shiftKey && e.key === 'N' && !isInputFocused) {
        e.preventDefault();
        navigate('/notes');
      }

      // Ctrl+1-5 - Category filters
      if (e.ctrlKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        const categoryMap = {
          '1': 'all',
          '2': 'learning',
          '3': 'movie',
          '4': 'book',
          '5': 'article'
        };
        setSelectedCategory?.(categoryMap[e.key]);
        navigate('/');
      }

      // / - Focus search (alternative)
      if (e.key === '/' && !isInputFocused) {
        e.preventDefault();
        onFocusSearch?.();
      }

      // ? - Show help
      if (e.key === '?' && !isInputFocused) {
        e.preventDefault();
        onShowHelp?.();
      }

      // Esc - Close modals (handled by individual components)
      // Delete - Delete selected (handled by individual components)
      // Enter - Open selected (handled by individual components)
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, onNewResource, onFocusSearch, onOpenSettings, onShowHelp, setSelectedCategory]);
};
