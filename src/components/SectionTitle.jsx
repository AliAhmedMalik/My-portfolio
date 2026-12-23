export default function SectionTitle({ id, eyebrow, title, intro }) {
  return (
    <header className="mb-10 max-w-2xl md:mb-14" data-reveal>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-3 text-3xl md:text-4xl">
        {title}
      </h2>
      {intro && <p className="mt-4 text-muted">{intro}</p>}
    </header>
  );
}
