import { useRef } from 'react';
import { gsap, SplitText } from '../utils/motion';
import { useGsap } from '../hooks/useGsap';

/**
 * Editorial section heading: "(02) — Label" index line + an oversized title whose
 * characters rise out of line masks when scrolled into view (GSAP SplitText).
 * `title` may be a string or an array of lines; wrap a line in { text, outline: true } to outline it.
 */
export default function SectionHeading({ id, index, label, aside, title, as: Tag = 'h2', className = '', titleClassName = '' }) {
  const root = useRef(null);
  const lines = (Array.isArray(title) ? title : [title]).map((l) => (typeof l === 'string' ? { text: l } : l));

  useGsap(
    ({ reduced }) => {
      if (reduced) return;
      gsap.from('.sh-meta > *', {
        autoAlpha: 0,
        y: 14,
        duration: 0.9,
        stagger: 0.08,
        scrollTrigger: { trigger: root.current, start: 'top 85%', once: true },
      });
      gsap.utils.toArray('.sh-line', root.current).forEach((line, i) => {
        SplitText.create(line, {
          type: 'chars',
          mask: 'chars',
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.chars, {
              yPercent: 115,
              duration: 1.2,
              stagger: 0.025,
              delay: i * 0.08,
              ease: 'expo.out',
              scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
            }),
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={className}>
      {(index || label || aside) && (
        <div className="sh-meta label mb-6 flex items-center justify-between gap-4 opacity-70 md:mb-10">
          <span>
            {index && <span className="mr-3">({index})</span>}
            {label}
          </span>
          {aside && <span className="text-right">{aside}</span>}
        </div>
      )}
      <Tag id={id} className={`display text-[clamp(3.25rem,12.5vw,13rem)] ${titleClassName}`}>
        {lines.map((l, i) => (
          <span key={i} className={`sh-line block ${l.outline ? 'text-outline' : ''} ${l.className ?? ''}`}>
            {l.text}
          </span>
        ))}
      </Tag>
    </div>
  );
}
