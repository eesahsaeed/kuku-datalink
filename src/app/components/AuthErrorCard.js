import React from 'react';

export default function AuthErrorCard({ message }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 9,
        width: '100%',
        marginBottom: 14,
        padding: '10px 12px',
        border: '1px solid #FECACA',
        borderRadius: 12,
        backgroundColor: '#FEF2F2',
        color: '#B91C1C',
        fontSize: 13,
        fontWeight: 600,
        lineHeight: 1.4,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          width: 18,
          height: 18,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
          border: '1px solid currentColor',
          borderRadius: '50%',
          fontSize: 11,
          fontWeight: 800,
        }}
      >
        !
      </span>
      <span>{message}</span>
    </div>
  );
}
