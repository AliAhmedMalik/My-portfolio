/**
 * Shared chapter header used by the three skill categories: number, oversized name, focus line.
 * Each category passes its own colours / extra content, keeping one consistent system.
 */
export default function SkillCategory({ id, no, name, focus, children, aside, className = '', nameClassName = '' }) {
  return (
    <div id={id} data-chapter={no} className={`skill-chapter relative section-y container-x ${className}`}>
      <div className="label mb-8 flex items-center justify-between opacity-70">
        <span>({no}) — Skill category</span>
        {aside}
      </div>
      <h3 className={`chapter-name display text-[clamp(4rem,17vw,17rem)] leading-[0.8] ${nameClassName}`} aria-label={name}>
        {name.split('').map((c, i) => (
          <span key={i} className="chapter-char inline-block" aria-hidden="true">
            {c}
          </span>
        ))}
      </h3>
      <p className="mt-6 max-w-[38ch] text-[clamp(1.1rem,1.6vw,1.45rem)] leading-snug opacity-80 md:ml-[33%]">{focus}</p>
      <div className="mt-16 md:mt-24">{children}</div>
    </div>
  );
}
