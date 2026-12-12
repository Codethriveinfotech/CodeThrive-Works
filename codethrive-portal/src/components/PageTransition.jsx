import React from 'react';

// Smooth CSS fade-in page container with zero opacity-0 lock risk
const PageTransition = ({ children }) => {
  return (
    <div className="page-transition-smooth" style={{ width: '100%', minHeight: '100%' }}>
      {children}
    </div>
  );
};

export default PageTransition;
