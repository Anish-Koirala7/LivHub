import React, { forwardRef } from 'react';
import { Search } from 'lucide-react';

const SearchBar = forwardRef(({ value, onChange, placeholder = "Search resources..." }, ref) => {
  return (
    <div className="relative flex-1">
      <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pl-12 pr-4"
      />
    </div>
  );
});

SearchBar.displayName = 'SearchBar';

export default SearchBar;
