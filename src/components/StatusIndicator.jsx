import { profile } from '../data/profile';

/** Pulsing availability dot + label (driven by profile.availability). */
export default function StatusIndicator({ className = '', short = false }) {
  const { open, label, busyLabel } = profile.availability;
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className={`status-dot shrink-0 ${open ? 'text-lime' : 'text-accent'}`} aria-hidden="true" />
      <span>{short ? (open ? 'Available' : 'Busy') : open ? label : busyLabel}</span>
    </span>
  );
}
