import React, { useRef } from 'react';
import { formatTime } from '../utils/format';

const MediaViewer = ({ kind, url, resume, api, onPosition, onError }) => {
  const media = useRef(null);
  const Tag = kind;

  if (api) {
    api.current = {
      capture: async () => media.current && {
        unit: 'time', value: Math.floor(media.current.currentTime), label: formatTime(media.current.currentTime),
      },
      jump: (moment) => {
        media.current.currentTime = Number(moment.value);
        media.current.play().catch(() => {});
      },
      startOver: () => { media.current.currentTime = 0; },
    };
  }

  const report = () => {
    const { currentTime, duration } = media.current;
    // Finished means there is nothing to return to
    const finished = duration && currentTime > duration - 5;
    onPosition?.(finished ? null : { unit: 'time', value: Math.floor(currentTime), total: Math.floor(duration) || undefined });
  };

  return (
    <div className={kind === 'video' ? 'h-full bg-black' : 'h-full flex items-center justify-center p-8'}>
      <Tag
        ref={media}
        src={url}
        controls
        onLoadedMetadata={() => {
          if (resume?.unit === 'time' && resume.value < media.current.duration - 5) media.current.currentTime = resume.value;
        }}
        onTimeUpdate={report}
        onError={onError}
        className={kind === 'video' ? 'w-full h-full' : 'w-full max-w-xl'}
      />
    </div>
  );
};

export default MediaViewer;
