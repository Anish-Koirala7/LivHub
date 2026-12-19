import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Check, Trash2, BookOpen, Film, Book, FileText, Folder, Image as ImageIcon, Calendar, Star } from 'lucide-react';
import ThumbnailDisplay from './ThumbnailDisplay';

const ResourceCard = ({ resource, onDelete, onUpdateStatus }) => {
  const navigate = useNavigate();
  const [showPreview, setShowPreview] = useState(false);
  const titleRef = useRef(null);
  const cardRef = useRef(null);
  const [blurHeight, setBlurHeight] = useState(50); // Default 50% if calculation fails

  // Calculate dynamic blur height based on title bottom position
  useEffect(() => {
    const calculateBlurHeight = () => {
      if (titleRef.current && cardRef.current) {
        // Force a reflow to ensure measurements are accurate
        cardRef.current.offsetHeight;
        
        const cardHeight = cardRef.current.offsetHeight; // Should be 400px
        const cardRect = cardRef.current.getBoundingClientRect();
        const titleRect = titleRef.current.getBoundingClientRect();
        
        // Calculate title top relative to card (to cover the title area too)
        const titleTopRelative = titleRect.top - cardRect.top;
        const titleTopFromBottom = cardHeight - titleTopRelative - 10;
        const tenPixelsAbove = 0; // 10px above title top
        const fadeStartPoint = titleTopFromBottom + tenPixelsAbove; // Start fading from 10px above title
        const blurPercentage = (titleTopFromBottom / cardHeight) * 100;
        const fadeStartPercentage = (fadeStartPoint / (25+cardHeight)) * 100;
        
        console.log('Card Height:', cardHeight);
        console.log('Title Top from Card Top:', titleTopRelative);
        console.log('Title Top from Card Bottom:', titleTopFromBottom);
        console.log('Blur Percentage:', blurPercentage);
        console.log('Fade Start Percentage (10px above):', fadeStartPercentage);
        
        setBlurHeight(Math.max(10, Math.min(blurPercentage, 90))); // Min 15%, max 90%
      }
    };

    // Run calculation after layout is complete
    const timer = setTimeout(calculateBlurHeight, 10);
    
    return () => clearTimeout(timer);
  }, [resource.title, resource.status, resource.tags, resource.progress]); // Recalculate when content changes

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'learning':
        return <BookOpen className="w-5 h-5" />;
      case 'movie':
        return <Film className="w-5 h-5" />;
      case 'book':
        return <Book className="w-5 h-5" />;
      case 'article':
        return <FileText className="w-5 h-5" />;
      default:
        return <Folder className="w-5 h-5" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'text-green-600 bg-green-100 dark:bg-green-900 dark:text-green-300';
      case 'in_progress':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900 dark:text-blue-300';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed':
        return 'Completed';
      case 'in_progress':
        return 'In Progress';
      case 'want_to_start':
        return 'Want to Start';
      default:
        return status;
    }
  };

  const handleOpen = () => {
    if (resource.source_path) {
      window.electronAPI.openExternal(resource.source_path);
    }
  };

  const handleMarkComplete = (e) => {
    e.stopPropagation();
    onUpdateStatus(resource.id, 'completed');
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    onDelete(resource.id);
  };

  const tags = resource.tags ? resource.tags.split(',').filter(t => t) : [];

  return (
    <div 
      ref={cardRef}
      className="relative overflow-hidden rounded-xl cursor-pointer hover:-translate-y-1 transition-all duration-300 hover:shadow-2xl group h-[400px]"
      onClick={() => navigate(`/resource/${resource.id}`)}
      onMouseEnter={() => setShowPreview(true)}
      onMouseLeave={() => setShowPreview(false)}
    >
      {/* Background Thumbnail - Full Card */}
      <div className="absolute inset-0 w-full h-full z-0">
        <ThumbnailDisplay 
          resource={resource} 
          size="xlarge"
          className="w-full h-full"
        />
      </div>

      {/* Dynamic Progressive Blur & Darkness Layers */}
      {/* Layer 1: 0-10% - Blur 20px, Darkness 80% → 74% */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[20px]" 
        style={{
          height: `${Math.min(10, blurHeight)}%`,
          background: 'linear-gradient(to top, rgba(0,0,0,0.80), rgba(0,0,0,0.74))'
        }} 
      />
      
      {/* Layer 2: 0-20% - Blur 17px, Darkness 80% → 68% */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[17px]" 
        style={{
          height: `${Math.min(20, blurHeight)}%`,
          background: 'linear-gradient(to top, rgba(0,0,0,0.80), rgba(0,0,0,0.68))'
        }} 
      />
      
      {/* Layer 3: 0-30% - Blur 14px, Darkness 80% → 62% */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[14px]" 
        style={{
          height: `${Math.min(30, blurHeight)}%`,
          background: 'linear-gradient(to top, rgba(0,0,0,0.80), rgba(0,0,0,0.62))'
        }} 
      />
      
      {/* Layer 4: 0-40% - Blur 11px, Darkness 80% → 56% */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[11px]" 
        style={{
          height: `${Math.min(40, blurHeight)}%`,
          background: 'linear-gradient(to top, rgba(0,0,0,0.80), rgba(0,0,0,0.56))'
        }} 
      />
      
      {/* Layer 5: Dynamic height to title top - Blur 8px */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[8px]" 
        style={{
          height: `${blurHeight}%`,
          background: `linear-gradient(to top, rgba(0,0,0,0.80), rgba(0,0,0,${Math.max(0.20, 0.80 - (blurHeight * 0.006))}))`
        }} 
      />
      
      {/* Additional Fading Layers - Starting from 10px above title top */}
      {/* Calculate fade starting point: 10px above title = blurHeight + (10/cardHeight)*100 = blurHeight + 2.5% */}
      
      {/* Layer 6: Start fade at 10px above title - Blur 5px */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[5px]" 
        style={{
          height: `${Math.min(blurHeight + 2.5, 85)}%`,
          background: `linear-gradient(to top, rgba(0,0,0,${Math.max(0.15, 0.80 - (blurHeight * 0.006))}), rgba(0,0,0,0.08))`
        }} 
      />
      
      {/* Layer 7: Continue fade - Blur 3px */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[3px]" 
        style={{
          height: `${Math.min(blurHeight + 5, 90)}%`,
          background: `linear-gradient(to top, rgba(0,0,0,0.08), rgba(0,0,0,0.03))`
        }} 
      />
      
      {/* Layer 8: Final fade - Blur 1px, fading to transparent */}
      <div 
        className="absolute bottom-0 left-0 right-0 z-10 backdrop-blur-[1px]" 
        style={{
          height: `${Math.min(blurHeight + 7.5, 95)}%`,
          background: `linear-gradient(to top, rgba(0,0,0,0.03), transparent)`
        }} 
      />
      
      {/* Top Status Badge */}
      <div className="absolute top-4 right-4 z-20">
        <span className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow-lg backdrop-blur-sm ${getStatusColor(resource.status)} bg-opacity-95`}>
          {getStatusText(resource.status)}
        </span>
      </div>

      {/* Category Icon - Top Left */}
      <div className="absolute top-4 left-4 z-20">
        <div className="text-white bg-black/40 backdrop-blur-sm p-2 rounded-lg shadow-lg">
          {getCategoryIcon(resource.category)}
        </div>
      </div>

      {/* Hover Preview Tooltip */}
      {showPreview && resource.notes && (
        <div className="absolute -top-2 left-0 right-0 bg-gray-900 text-white text-sm p-4 rounded-lg shadow-xl z-50 transform -translate-y-full animate-fade-in max-w-md">
          <div className="flex items-center gap-2 mb-2">
            {resource.rating > 0 && (
              <div className="flex items-center gap-1">
                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                <span className="text-yellow-400">{resource.rating}/5</span>
              </div>
            )}
            {resource.date_added && (
              <div className="flex items-center gap-1 text-gray-400">
                <Calendar className="w-4 h-4" />
                <span className="text-xs">{new Date(resource.date_added).toLocaleDateString()}</span>
              </div>
            )}
          </div>
          <p className="line-clamp-3">{resource.notes}</p>
          <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-0 h-0 border-8 border-transparent border-t-gray-900" />
        </div>
      )}

      {/* Content Overlay - Bottom Section */}
      <div className="absolute bottom-0 left-0 right-0 p-6 z-20">
        {/* Title */}
        <h3 ref={titleRef} className="text-xl font-bold text-white mb-2 line-clamp-2 drop-shadow-lg">
          {resource.title}
        </h3>

        {/* Metadata */}
        <div className="flex items-center gap-2 text-sm text-gray-200 mb-3 drop-shadow-md">
          <span className="capitalize">{resource.category}</span>
          <span>•</span>
          <span>{resource.source_type || 'extension'}</span>
          <span>•</span>
          <span>{new Date(resource.date_added).toLocaleDateString()}</span>
        </div>

        {/* Progress Bar (if in progress) */}
        {resource.status === 'in_progress' && (
          <div className="mb-3">
            <div className="flex items-center justify-between text-sm mb-1">
              <span className="text-gray-200 drop-shadow-md">Progress</span>
              <span className="font-semibold text-white drop-shadow-md">{resource.progress}%</span>
            </div>
            <div className="w-full bg-white/20 backdrop-blur-sm rounded-full h-2 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300 shadow-lg"
                style={{ width: `${resource.progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {tags.slice(0, 3).map((tag, index) => (
              <span 
                key={index}
                className="px-2 py-1 bg-white/20 backdrop-blur-sm text-white text-xs rounded-md font-medium shadow-md"
              >
                #{tag.trim()}
              </span>
            ))}
            {tags.length > 3 && (
              <span className="px-2 py-1 text-gray-200 text-xs font-medium">
                +{tags.length - 3} more
              </span>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          {resource.source_path && (
            <button 
              onClick={(e) => { e.stopPropagation(); handleOpen(); }}
              className="flex items-center gap-2 px-4 py-2 bg-white text-gray-900 rounded-lg font-semibold hover:bg-gray-100 transition-all shadow-lg flex-1 justify-center"
            >
              <Play className="w-4 h-4" />
              Open
            </button>
          )}
          {resource.status !== 'completed' && (
            <button 
              onClick={handleMarkComplete}
              className="flex items-center gap-2 px-4 py-2 bg-white/20 backdrop-blur-sm text-white rounded-lg font-semibold hover:bg-white/30 transition-all shadow-lg flex-1 justify-center"
            >
              <Check className="w-4 h-4" />
              Complete
            </button>
          )}
          <button 
            onClick={handleDelete}
            className="p-2 bg-red-500/80 backdrop-blur-sm text-white rounded-lg hover:bg-red-600 transition-all shadow-lg"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResourceCard;
