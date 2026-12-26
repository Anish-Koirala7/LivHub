import React, { useEffect, useRef, useState } from 'react';
import ResourceCard from './ResourceCard';

const STEP = 48;

/** Adds cards as the user scrolls, so a library of thousands stays quick. */
const ResourceGrid = ({ resources, selected, onToggle, extraActions }) => {
  const [limit, setLimit] = useState(STEP);
  const end = useRef(null);
  const more = resources.length > limit;

  useEffect(() => {
    if (!more) return undefined;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setLimit((l) => l + STEP), { rootMargin: '800px' });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [more, limit]);

  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
        {resources.slice(0, limit).map((resource) => (
          <ResourceCard
            key={resource.id}
            resource={resource}
            extraActions={extraActions}
            selected={selected ? selected.includes(resource.id) : undefined}
            onToggle={onToggle}
          />
        ))}
      </div>
      {more && <div ref={end} className="h-10" />}
    </>
  );
};

export default ResourceGrid;
