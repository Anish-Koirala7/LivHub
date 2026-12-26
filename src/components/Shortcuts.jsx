import React from 'react';
import Modal from './Modal';

const GROUPS = {
  Everywhere: [
    ['Ctrl+K or /', 'Search everything'], ['Ctrl+N', 'Add a resource'], ['?', 'Show this list'],
  ],
  'Go to': [
    ['Ctrl+Shift+L', 'Library'], ['Ctrl+Shift+N', 'Notes vault'], ['Ctrl+Shift+C', 'Collections'], ['Ctrl+D', 'Progress'], ['Ctrl+,', 'Settings'],
  ],
  'While learning': [
    ['/', 'In a note: headings, lists, tables and more'], ['[[', 'In a note: link to another note'],
    ['Alt+T', 'Insert the current time or page into your note'], ['Ctrl+F', 'Find in a PDF (click the PDF first)'], ['← →', 'Turn pages in a book'],
  ],
};

const Shortcuts = ({ onClose }) => (
  <Modal title="Keyboard shortcuts" onClose={onClose}>
    {Object.entries(GROUPS).map(([name, rows]) => (
      <section key={name} className="mb-5 last:mb-0">
        <h3 className="mb-1 text-sm font-semibold text-gray-500 dark:text-gray-400">{name}</h3>
        <dl>
          {rows.map(([key, action]) => (
            <div key={key} className="flex items-center justify-between gap-4 py-1.5 text-sm">
              <dt>{action}</dt>
              <dd><kbd className="rounded-md border border-gray-300 bg-gray-100 px-2 py-0.5 font-sans text-xs font-medium dark:border-gray-600 dark:bg-gray-700">{key}</kbd></dd>
            </div>
          ))}
        </dl>
      </section>
    ))}
  </Modal>
);

export default Shortcuts;
