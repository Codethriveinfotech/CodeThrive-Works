import React from 'react';

/**
 * Shared executive hero header banner rendered at the top of portal pages
 * for a cohesive, sleek enterprise glass look.
 */
const PageHero = ({
  icon: Icon,
  tone = 'indigo',
  title,
  subtitle,
  badge,
  actions,
  children,
}) => (
  <div className={`exec-page-hero tone-${tone}`}>
    <div className="exec-hero-left">
      <div className="exec-hero-title-row">
        {Icon && (
          <div className={`exec-hero-icon tone-${tone}`}>
            <Icon size={21} />
          </div>
        )}
        <div className="exec-hero-text">
          <div className="exec-hero-heading-line">
            <h1 className="exec-hero-title">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="exec-hero-subtitle">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>

    {actions && <div className="exec-hero-actions">{actions}</div>}
  </div>
);

export default PageHero;
