import React from 'react';
import { getStatus } from '../utils/categories';
import { formatRelative } from '../utils/format';

const describe = ({ event_type: type, event_data: data }) => {
  if (type === 'created') return 'Added to your library';
  if (type === 'completed') return 'Completed';
  const parts = [];
  if (data?.status) parts.push(type === 'started' ? 'Started' : `Status: ${getStatus(data.status).label.toLowerCase()}`);
  if (data?.progress !== undefined) parts.push(`Progress ${data.progress}%`);
  if (data?.rating) parts.push(`Rated ${data.rating} of 5`);
  if (data?.notes_updated) parts.push('Quick note changed');
  return parts.join(', ') || 'Edited';
};

const ResourceTimeline = ({ history }) => {
  if (!history.length) return <p className="hint">Nothing yet.</p>;
  return (
    <ol className="space-y-3 border-l border-gray-300 pl-5 dark:border-gray-700">
      {history.slice(0, 50).map((event) => (
        <li key={event.id} className="relative text-sm">
          <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-gray-50 bg-primary-500 dark:border-gray-900" />
          {describe(event)}
          <span className="ml-2 text-gray-500 dark:text-gray-400">{formatRelative(event.timestamp)}</span>
        </li>
      ))}
    </ol>
  );
};

export default ResourceTimeline;
