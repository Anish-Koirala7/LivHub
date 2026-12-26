import React, { useEffect, useState } from 'react';
import { getCategory, sourceLabel } from '../utils/categories';

/** A resource's picture, or a tile in its category colour. */
const Cover = ({ resource, className = '' }) => {
  const sources = [
    resource.custom_thumbnail && `rhfile://thumbnail/${resource.custom_thumbnail.split('/').pop()}`,
    resource.thumbnail_url,
  ].filter(Boolean);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => setAttempt(0), [resource.custom_thumbnail, resource.thumbnail_url]);
  const { icon: Icon, color } = getCategory(resource.category);

  if (sources[attempt]) {
    return (
      <div className={`overflow-hidden bg-gray-200 dark:bg-gray-700 ${className}`}>
        <img src={sources[attempt]} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setAttempt(attempt + 1)} className="h-full w-full object-cover" />
      </div>
    );
  }
  return (
    <div className={`flex items-center justify-center overflow-hidden ${className}`} style={{ backgroundColor: `${color}26` }}>
      <div className="flex flex-col items-center gap-2" style={{ color }}>
        <Icon className="h-9 w-9" strokeWidth={1.5} />
        <span className="max-w-[12rem] truncate text-xs font-semibold text-gray-700 dark:text-gray-200">{sourceLabel(resource.source_path)}</span>
      </div>
    </div>
  );
};

export default Cover;
