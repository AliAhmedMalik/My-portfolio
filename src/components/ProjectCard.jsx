import ProjectArtwork from './ProjectArtwork';

/**
 * One project in the Selected Work gallery. The whole card is a button that opens the detail panel.
 */
export default function ProjectCard({ project, onOpen, className = '' }) {
  const { no, title, category, year, description, tech, image, placeholder } = project;
  return (
    <article className={`project-card group relative flex flex-col ${className}`}>
      <button
        type="button"
        onClick={(e) => onOpen(project, e.currentTarget)}
        data-cursor-label="View"
        className="block text-left"
        aria-label={`Open project ${no}: ${title}${placeholder ? ' (placeholder)' : ''}`}
      >
        <div className="project-media relative aspect-[16/10] overflow-hidden bg-ink-3">
          <div className="project-media-inner h-full w-full transition-transform duration-[1.2s] ease-[var(--ease-expo)] group-hover:scale-[1.06]">
            {image ? (
              <img src={image} alt="" loading="lazy" decoding="async" className="project-img h-full w-full scale-110 object-cover" />
            ) : (
              <ProjectArtwork project={project} />
            )}
          </div>
          <span className="label absolute right-4 top-4 rounded-full bg-ink/80 px-3 py-1 text-bone backdrop-blur-sm">
            {category}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-12 items-start gap-3">
          <span className="label col-span-2 pt-2 text-mute">({no})</span>
          <div className="col-span-10">
            <div className="flex items-start justify-between gap-4">
              <h3 className="display text-[clamp(2.25rem,4.6vw,4.5rem)] transition-colors duration-500 group-hover:text-accent">
                {title}
              </h3>
              <span className="label pt-2 text-mute">{year}</span>
            </div>
            <p className="mt-3 max-w-[48ch] text-bone/70">{description}</p>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Technologies">
              {tech.map((t) => (
                <li key={t} className="label rounded-full border border-bone/20 px-3 py-1 text-bone/70">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </button>
    </article>
  );
}
