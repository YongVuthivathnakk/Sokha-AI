import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

export function Brand({ small = false }: { small?: boolean }) {
  // A lotus: Sokha (សុខ) means peace and well-being. The gaps between petals are cut out with a
  // mask, so the blue background shows through in both themes (no outline colour to keep in sync).
  const mask = "lotus" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return <span className={`brand ${small ? "brand-small" : ""}`} aria-label="Sokha"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><g fill="white" stroke="black" strokeWidth="1.1" strokeLinejoin="round"><path d="M12 17.4C7.2 18.2 3 15.9 1.8 11.6c4-.2 7.8 1.9 10.2 5.8Z" /><path d="M12 17.4c4.8.8 9-1.5 10.2-5.8-4-.2-7.8 1.9-10.2 5.8Z" /><path d="M12 17.4C7.4 16 5.6 11.6 6.2 6.6c3.6 1.8 5.8 5.6 5.8 10.8Z" /><path d="M12 17.4c4.6-1.4 6.4-5.8 5.8-10.8-3.6 1.8-5.8 5.6-5.8 10.8Z" /><path d="M12 2.6c3.4 3.6 3.8 9.6 0 14.8-3.8-5.2-3.4-11.2 0-14.8Z" /></g><path d="M5.6 20.6c4.2 1.3 8.6 1.3 12.8 0" stroke="white" strokeWidth="1.9" strokeLinecap="round" /></mask><rect width="24" height="24" fill="white" mask={`url(#${mask})`} /></svg></span>;
}

export function IconButton({ label, children, className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button type="button" aria-label={label} title={label} className={`icon-button ${className}`} {...props}>{children}</button>;
}

export function Popover({ label, trigger, children, className = "", align = "left", side = "bottom", triggerClass = "", onOpen }: { label: string; trigger: ReactNode; children: ReactNode | ((close: () => void) => ReactNode); className?: string; align?: "left" | "right"; side?: "top" | "bottom"; triggerClass?: string; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", escape); };
  }, [open]);
  return <div ref={root} className={`popover-anchor ${className}`}>
    <button ref={button} type="button" aria-label={label} aria-expanded={open} aria-controls={open ? id : undefined} className={triggerClass} onClick={() => { setOpen(!open); if (!open) onOpen?.(); }} onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setTimeout(() => root.current?.querySelector<HTMLButtonElement>(".popover button")?.focus(), 0); } }}>{trigger}</button>
    {open && <div id={id} className={`popover popover-${align} popover-${side}`} aria-label={label} onKeyDown={event => {
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled), input"));
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }}>{typeof children === "function" ? children(() => setOpen(false)) : children}</div>}
  </div>;
}

export function MenuItem({ children, danger = false, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { danger?: boolean }) {
  return <button type="button" className={`menu-item ${danger ? "danger" : ""}`} {...props}>{children}</button>;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const node = ref.current;
    const focusables = () => Array.from(node?.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, select, [tabindex="0"]') ?? []);
    const input = node?.querySelector<HTMLElement>("input, textarea");
    (input ?? focusables()[0])?.focus();
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab") {
        const items = focusables();
        const first = items[0]; const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", handle);
    return () => { document.removeEventListener("keydown", handle); previous?.focus(); };
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><div ref={ref} className="modal" role="dialog" aria-modal="true" aria-labelledby={id}><div className="flex items-center justify-between gap-4"><h2 id={id}>{title}</h2><IconButton label="Close dialog" onClick={onClose}><X size={18} /></IconButton></div>{children}</div></div>;
}
