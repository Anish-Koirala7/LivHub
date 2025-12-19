import React from 'react';
import { Clock, Plus, Edit, CheckCircle, PlayCircle, Star } from 'lucide-react';

const ResourceTimeline = ({ history }) => {
  const getIcon = (eventType) => {
    switch (eventType) {
      case 'created':
        return <Plus className="w-4 h-4" />;
      case 'started':
        return <PlayCircle className="w-4 h-4" />;
      case 'progress':
        return <Edit className="w-4 h-4" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4" />;
      case 'edited':
        return <Edit className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getColor = (eventType) => {
    switch (eventType) {
      case 'created':
        return 'bg-blue-500';
      case 'started':
        return 'bg-yellow-500';
      case 'progress':
        return 'bg-purple-500';
      case 'completed':
        return 'bg-green-500';
      case 'edited':
        return 'bg-gray-500';
      default:
        return 'bg-gray-400';
    }
  };

  const getTitle = (eventType, eventData) => {
    switch (eventType) {
      case 'created':
        return 'Resource Created';
      case 'started':
        return 'Started Learning';
      case 'progress':
        return 'Progress Updated';
      case 'completed':
        return 'Completed!';
      case 'edited':
        return 'Resource Edited';
      default:
        return 'Activity';
    }
  };

  const getDescription = (eventType, eventData) => {
    if (!eventData) return null;
    
    const parts = [];
    if (eventData.status) {
      parts.push(`Status: ${eventData.status.replace('_', ' ')}`);
    }
    if (eventData.progress !== undefined) {
      parts.push(`Progress: ${eventData.progress}%`);
    }
    if (eventData.rating !== undefined) {
      parts.push(`Rated ${eventData.rating} stars`);
    }
    if (eventData.notes_updated) {
      parts.push('Notes updated');
    }
    if (eventData.title) {
      parts.push(`Created as: ${eventData.title}`);
    }
    if (eventData.category) {
      parts.push(`Category: ${eventData.category}`);
    }
    
    return parts.length > 0 ? parts.join(' • ') : null;
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  };

  if (!history || history.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 dark:text-gray-400">
        <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>No activity history yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {history.map((event, index) => (
        <div key={event.id} className="flex gap-4">
          {/* Timeline line and icon */}
          <div className="flex flex-col items-center">
            <div
              className={`${getColor(
                event.event_type
              )} w-8 h-8 rounded-full flex items-center justify-center text-white flex-shrink-0`}
            >
              {getIcon(event.event_type)}
            </div>
            {index < history.length - 1 && (
              <div className="w-0.5 flex-1 bg-gray-200 dark:bg-gray-700 mt-2"></div>
            )}
          </div>

          {/* Event content */}
          <div className="flex-1 pb-6">
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                    {getTitle(event.event_type, event.event_data)}
                  </h4>
                  {getDescription(event.event_type, event.event_data) && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      {getDescription(event.event_type, event.event_data)}
                    </p>
                  )}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-500 ml-4 whitespace-nowrap">
                  {formatDate(event.timestamp)}
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ResourceTimeline;
