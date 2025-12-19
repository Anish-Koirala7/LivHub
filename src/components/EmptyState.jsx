import React from 'react';
import { FileQuestion, FolderOpen, Search, Inbox } from 'lucide-react';
import Button from './Button';

const EmptyState = ({ 
  icon: Icon = Inbox, 
  title, 
  message, 
  actionLabel, 
  onAction,
  secondaryActionLabel,
  onSecondaryAction 
}) => {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-24 h-24 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-6">
        <Icon className="w-12 h-12 text-gray-400 dark:text-gray-600" />
      </div>
      
      <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
        {title}
      </h3>
      
      <p className="text-gray-600 dark:text-gray-400 mb-8 max-w-md">
        {message}
      </p>
      
      {actionLabel && onAction && (
        <div className="flex gap-3">
          <Button onClick={onAction} variant="primary">
            {actionLabel}
          </Button>
          {secondaryActionLabel && onSecondaryAction && (
            <Button onClick={onSecondaryAction} variant="secondary">
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export const EmptyResources = ({ onAddResource }) => (
  <EmptyState
    icon={Inbox}
    title="No resources yet"
    message="Start building your learning library by adding your first resource. You can add articles, videos, courses, books, and more!"
    actionLabel="Add Resource"
    onAction={onAddResource}
  />
);

export const EmptySearchResults = ({ searchQuery, onClearSearch }) => (
  <EmptyState
    icon={Search}
    title="No results found"
    message={`We couldn't find any resources matching "${searchQuery}". Try different keywords or clear your search.`}
    actionLabel="Clear Search"
    onAction={onClearSearch}
  />
);

export const EmptyCollections = ({ onCreateCollection }) => (
  <EmptyState
    icon={FolderOpen}
    title="No collections yet"
    message="Organize your resources by creating collections. Group related content together for easier access."
    actionLabel="Create Collection"
    onAction={onCreateCollection}
  />
);

export const EmptyCollectionResources = ({ collectionName, onAddResource, onBrowseAll }) => (
  <EmptyState
    icon={FileQuestion}
    title="Collection is empty"
    message={`"${collectionName}" doesn't have any resources yet. Add resources from your library or browse all resources.`}
    actionLabel="Add from Library"
    onAction={onAddResource}
    secondaryActionLabel="Browse All"
    onSecondaryAction={onBrowseAll}
  />
);

export default EmptyState;
