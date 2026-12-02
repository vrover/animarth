import type {ButtonHTMLAttributes, ReactNode} from 'react';

export function Button({variant = 'primary', className = '', type = 'button', ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?: 'primary' | 'secondary' | 'ghost'}) {
  return <button type={type} className={`button button--${variant} ${className}`} {...props} />;
}

export function Badge({children}: {children: ReactNode}) {
  return <span className="badge">{children}</span>;
}

export function PageHeader({title, description, action}: {title: string; description: string; action?: ReactNode}) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export function EmptyState({icon, title, children}: {icon: ReactNode; title: string; children: ReactNode}) {
  return <section className="panel empty-state"><div className="empty-icon" aria-hidden="true">{icon}</div><h2>{title}</h2>{children}</section>;
}
