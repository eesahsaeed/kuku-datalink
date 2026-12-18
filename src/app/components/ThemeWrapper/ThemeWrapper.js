import React, { useEffect } from 'react';
import { ThemeContext, themes } from 'contexts/ThemeContext';

export default function ThemeContextWrapper(props) {
  useEffect(() => {
    document.documentElement.style.colorScheme = 'light';
    document.documentElement.classList.remove('dark');
    document.body.classList.add('white-content');
    document.body.classList.remove('dark');
  }, []);

  return (
    <ThemeContext.Provider value={{ theme: themes.light, changeTheme: () => {} }}>
      {props.children}
    </ThemeContext.Provider>
  );
}
