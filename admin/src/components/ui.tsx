"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export function Button({ variant = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  return <button className={`button button-${variant} ${className}`} {...props} />;
}

export function Card({ children, className = "", ...props }: HTMLAttributes<HTMLElement> & { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`} {...props}>{children}</section>;
}

export function Badge({ children, status }: { children: ReactNode; status?: string }) {
  return <span className={`badge ${status ? `badge-${status.toLowerCase()}` : ""}`}>{children}</span>;
}

export function Banner({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" | "success" }) {
  return <div className={`banner banner-${tone}`} role={tone === "error" ? "alert" : undefined}>{children}</div>;
}

export function Input({ label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return <label className="field">{label && <span className="field-label">{label}</span>}<input className={`input ${error ? "input-error" : ""}`} {...props} />{error && <span className="field-error">{error}</span>}</label>;
}

export function Textarea({ label, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return <label className="field">{label && <span className="field-label">{label}</span>}<textarea className="input textarea" {...props} /></label>;
}

export function Select({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return <label className="field">{label && <span className="field-label">{label}</span>}<select className="input select" {...props}>{children}</select></label>;
}

export function PageHeading({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="muted">{description}</p>}</div>{actions && <div className="heading-actions">{actions}</div>}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><h2>{title}</h2><p className="muted">{description}</p>{action}</div>;
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const percentage = max ? Math.round((value / max) * 100) : 0;
  return <div className="progress"><span style={{ width: `${percentage}%` }} /></div>;
}

export function Table({ children }: { children: ReactNode }) {
  return <div className="table-wrap"><table>{children}</table></div>;
}
