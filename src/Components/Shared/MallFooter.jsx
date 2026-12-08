import React from 'react';
import SingleCartLogo from './SingleCartLogo';

const MallFooter = () => {
  return (
    <footer className="mall-footer">
      <div className="mall-footer-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <SingleCartLogo size={34} />
          <div>
            <strong style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>SingleCart</strong>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Next-Gen Multi-Tenant Virtual Mall Platform
            </p>
          </div>
        </div>

        <div className="footer-right-group">
          <div className="footer-copy">
            <span>&copy; {new Date().getFullYear()} SingleCart Digital Mall Inc. Friction-free shopping.</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default MallFooter;



