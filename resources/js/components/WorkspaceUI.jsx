import {useTranslation} from '../i18n/LocaleProvider.jsx';
import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { PageHead, Stat } from './UI.jsx';

// Shared workspace primitives. Keep colors and sizing in workspace-standards.css.
export function WorkspaceAction({ to, icon: Icon, endIcon: EndIcon, variant = 'primary', children, className = '', ...props }) {
    const content = <>{Icon && <Icon size={16} aria-hidden="true"/>}{children}{EndIcon && <EndIcon size={16} aria-hidden="true"/>}</>;
    const classes = `btn ${variant === 'secondary' ? 'ghost' : variant} ${className}`.trim();
    return to ? <Link to={to} className={classes} {...props}>{content}</Link> : <button type="button" className={classes} {...props}>{content}</button>;
}
export function WorkspaceHeader({ title, description, children }) {
    return <PageHead title={title} sub={description}>{children}</PageHead>;
}
export function WorkspaceStats({ items }) {
    return <div className={items.length === 4 ? "workspace-stats workspace-stats-four" : "workspace-stats"}>{items.map(item => <Stat key={item.label} {...item}/>)}</div>;
}
export function WorkspaceBreadcrumb({ items }) {
    const {t} = useTranslation();
    return <nav className="workspace-breadcrumb" aria-label={t("Breadcrumb")}>{items.map((item, index) => <React.Fragment key={item.to || item.label}>{index > 0 && <ChevronRight size={14} aria-hidden="true"/>}{item.to ? <Link to={item.to}>{item.icon && <item.icon size={15} aria-hidden="true"/>}{item.label}</Link> : <span aria-current={index === items.length - 1 ? 'page' : undefined}>{item.label}</span>}</React.Fragment>)}</nav>;
}
