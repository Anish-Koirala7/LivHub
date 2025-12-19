import React, { useState, useEffect } from 'react';
import { X, SlidersHorizontal, Calendar, Tag as TagIcon, Star, TrendingUp } from 'lucide-react';
import Button from './Button';

const AdvancedFilters = ({ onApplyFilters, allTags = [] }) => {
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    statuses: [],
    tags: [],
    rating: 0,
    dateRange: {
      start: '',
      end: ''
    },
    sortBy: 'date_added_desc'
  });

  const statusOptions = [
    { value: 'want_to_start', label: 'Want to Start', color: 'gray' },
    { value: 'in_progress', label: 'In Progress', color: 'blue' },
    { value: 'completed', label: 'Completed', color: 'green' }
  ];

  const sortOptions = [
    { value: 'date_added_desc', label: 'Date Added (Newest)' },
    { value: 'date_added_asc', label: 'Date Added (Oldest)' },
    { value: 'title_asc', label: 'Title (A-Z)' },
    { value: 'title_desc', label: 'Title (Z-A)' },
    { value: 'progress_desc', label: 'Progress (High to Low)' },
    { value: 'progress_asc', label: 'Progress (Low to High)' },
    { value: 'rating_desc', label: 'Rating (High to Low)' },
    { value: 'rating_asc', label: 'Rating (Low to High)' }
  ];

  const ratingOptions = [
    { value: 0, label: 'All Ratings' },
    { value: 1, label: '⭐ 1+ stars' },
    { value: 2, label: '⭐⭐ 2+ stars' },
    { value: 3, label: '⭐⭐⭐ 3+ stars' },
    { value: 4, label: '⭐⭐⭐⭐ 4+ stars' },
    { value: 5, label: '⭐⭐⭐⭐⭐ 5 stars' }
  ];

  const handleStatusToggle = (status) => {
    setFilters(prev => ({
      ...prev,
      statuses: prev.statuses.includes(status)
        ? prev.statuses.filter(s => s !== status)
        : [...prev.statuses, status]
    }));
  };

  const handleTagToggle = (tag) => {
    setFilters(prev => ({
      ...prev,
      tags: prev.tags.includes(tag)
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag]
    }));
  };

  const handleClearFilters = () => {
    const clearedFilters = {
      statuses: [],
      tags: [],
      rating: 0,
      dateRange: { start: '', end: '' },
      sortBy: 'date_added_desc'
    };
    setFilters(clearedFilters);
    onApplyFilters(clearedFilters);
  };

  const handleApply = () => {
    onApplyFilters(filters);
    setShowFilters(false);
  };

  const activeFilterCount = 
    filters.statuses.length + 
    filters.tags.length + 
    (filters.rating > 0 ? 1 : 0) + 
    (filters.dateRange.start || filters.dateRange.end ? 1 : 0);

  return (
    <div className="relative">
      {/* Filter Button */}
      <button
        onClick={() => setShowFilters(!showFilters)}
        className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
      >
        <SlidersHorizontal className="w-5 h-5" />
        <span>Filters</span>
        {activeFilterCount > 0 && (
          <span className="px-2 py-0.5 bg-primary-500 text-white text-xs rounded-full">
            {activeFilterCount}
          </span>
        )}
      </button>

      {/* Filter Panel */}
      {showFilters && (
        <div className="absolute right-0 top-full mt-2 w-96 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 z-50 max-h-[600px] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Advanced Filters
            </h3>
            <button
              onClick={() => setShowFilters(false)}
              className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 space-y-6">
            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Status
              </label>
              <div className="space-y-2">
                {statusOptions.map(option => (
                  <label key={option.value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.statuses.includes(option.value)}
                      onChange={() => handleStatusToggle(option.value)}
                      className="w-4 h-4 rounded"
                    />
                    <span className={`text-sm px-2 py-1 rounded bg-${option.color}-100 dark:bg-${option.color}-900 text-${option.color}-700 dark:text-${option.color}-300`}>
                      {option.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Tags Filter */}
            {allTags.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  <TagIcon className="w-4 h-4 inline mr-1" />
                  Tags (OR logic)
                </label>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {allTags.map(tag => (
                    <button
                      key={tag}
                      onClick={() => handleTagToggle(tag)}
                      className={`px-3 py-1 rounded-full text-sm transition-colors ${
                        filters.tags.includes(tag)
                          ? 'bg-primary-500 text-white'
                          : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Rating Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <Star className="w-4 h-4 inline mr-1" />
                Minimum Rating
              </label>
              <select
                value={filters.rating}
                onChange={(e) => setFilters({ ...filters, rating: parseInt(e.target.value) })}
                className="input"
              >
                {ratingOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Range Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <Calendar className="w-4 h-4 inline mr-1" />
                Date Added Range
              </label>
              <div className="space-y-2">
                <input
                  type="date"
                  value={filters.dateRange.start}
                  onChange={(e) => setFilters({
                    ...filters,
                    dateRange: { ...filters.dateRange, start: e.target.value }
                  })}
                  className="input"
                  placeholder="Start date"
                />
                <input
                  type="date"
                  value={filters.dateRange.end}
                  onChange={(e) => setFilters({
                    ...filters,
                    dateRange: { ...filters.dateRange, end: e.target.value }
                  })}
                  className="input"
                  placeholder="End date"
                />
              </div>
            </div>

            {/* Sort By */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <TrendingUp className="w-4 h-4 inline mr-1" />
                Sort By
              </label>
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
                className="input"
              >
                {sortOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Active Filters Display */}
            {activeFilterCount > 0 && (
              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Active Filters ({activeFilterCount})
                  </span>
                  <button
                    onClick={handleClearFilters}
                    className="text-sm text-red-600 hover:text-red-700 dark:text-red-400"
                  >
                    Clear All
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {filters.statuses.map(status => (
                    <span key={status} className="px-2 py-1 bg-gray-200 dark:bg-gray-700 rounded text-xs">
                      {statusOptions.find(s => s.value === status)?.label}
                    </span>
                  ))}
                  {filters.tags.map(tag => (
                    <span key={tag} className="px-2 py-1 bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300 rounded text-xs">
                      #{tag}
                    </span>
                  ))}
                  {filters.rating > 0 && (
                    <span className="px-2 py-1 bg-yellow-100 dark:bg-yellow-900 text-yellow-700 dark:text-yellow-300 rounded text-xs">
                      {filters.rating}+ ⭐
                    </span>
                  )}
                  {(filters.dateRange.start || filters.dateRange.end) && (
                    <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded text-xs">
                      📅 {filters.dateRange.start || '...'} - {filters.dateRange.end || '...'}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 p-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              variant="secondary"
              onClick={() => setShowFilters(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleApply}
              className="flex-1"
            >
              Apply Filters
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedFilters;
