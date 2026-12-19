import { useEffect, useState } from 'react';
import { profile } from '../data/profile';

const fmt = () =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: profile.location.timeZone,
  }).format(new Date());

/** Live local time in the owner's time zone, refreshed every 15s. */
export default function LocalTime({ className = '' }) {
  const [time, setTime] = useState(fmt);
  useEffect(() => {
    const id = setInterval(() => setTime(fmt()), 15000);
    return () => clearInterval(id);
  }, []);
  return (
    <time className={`tabular-nums ${className}`} aria-label={`Local time in ${profile.location.city}: ${time}`}>
      {time}
    </time>
  );
}
