/**
 * Generated artwork used when a project has no image yet (image: null in data/projects.js).
 * Clearly labelled as a placeholder.
 */
export default function ProjectArtwork({ project }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-ink-3" style={{ '--a': project.accent }}>
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(rgba(236,233,226,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(236,233,226,.08) 1px, transparent 1px)',
          backgroundSize: '8.333% 12.5%',
        }}
      />
      <div className="absolute left-[12%] top-[18%] aspect-square w-[34%] rounded-full" style={{ background: 'var(--a)' }} />
      <div className="absolute left-[34%] top-[30%] aspect-square w-[34%] rounded-full border border-bone/60 mix-blend-difference" />
      <div className="absolute bottom-[14%] right-[10%] h-[22%] w-[28%] border border-bone/40" />
      <span className="display absolute -bottom-[0.12em] right-[4%] text-[clamp(6rem,22vw,20rem)] text-bone/90">{project.no}</span>
      <span className="label absolute bottom-4 left-4 rounded-full bg-ink/70 border border-bone/40 px-3 py-1 text-bone/80">
        Placeholder — replace image
      </span>
    </div>
  );
}
