import React from 'react';

// Fallback eye icon component
const EyeIcon = ({ showPassword, className = "w-5 h-5" }) => {
  try {
    const { Eye, EyeOff } = require('lucide-react');
    return showPassword ? <EyeOff className={className} /> : <Eye className={className} />;
  } catch (error) {
    // Fallback to simple text if lucide-react fails
    return (
      <span className={className}>
        {showPassword ? <i class="ri-eye-off-fill"></i> : <i class="ri-eye-fill"></i>}
      </span>
    );
  }
};

export default EyeIcon;
