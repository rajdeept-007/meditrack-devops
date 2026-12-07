import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SearchContext = createContext({
  globalSearch: '',
  setGlobalSearch: () => {},
});

export function SearchProvider({ children }) {
  const [globalSearch, setGlobalSearch] = useState('');
  const location = useLocation();

  // Clear global search when switching routes
  useEffect(() => {
    setGlobalSearch('');
  }, [location.pathname]);

  return (
    <SearchContext.Provider value={{ globalSearch, setGlobalSearch }}>
      {children}
    </SearchContext.Provider>
  );
}

export function useGlobalSearch() {
  return useContext(SearchContext);
}
