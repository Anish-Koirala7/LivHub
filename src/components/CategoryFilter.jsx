import React from 'react';
import { BookOpen, Film, Book, FileText, Folder } from 'lucide-react';

const categories = [
  { id: 'all', label: 'All', icon: null },
  { id: 'learning', label: 'Learning', icon: BookOpen },
  { id: 'movie', label: 'Movies', icon: Film },
  { id: 'book', label: 'Books', icon: Book },
  { id: 'article', label: 'Articles', icon: FileText },
  { id: 'other', label: 'Other', icon: Folder },
];

const CategoryFilter = ({ selected, onChange }) => {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
      {categories.map((category) => {
        const Icon = category.icon;
        const isSelected = selected === category.id;
        
        return (
          <button
            key={category.id}
            onClick={() => onChange(category.id)}
            className={`
              flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap
              ${isSelected 
                ? 'bg-primary-500 text-white shadow-md' 
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }
            `}
          >
            {Icon && <Icon className="w-4 h-4" />}
            <span>{category.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default CategoryFilter;
