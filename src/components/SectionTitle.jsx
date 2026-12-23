export default function SectionTitle({ id, title, intro }) {
  return (
    <header className="mb-10 max-w-2xl md:mb-14" data-reveal>
      <h2 id={id} className="text-3xl md:text-[2.75rem]">
        {title}
      </h2>
      {intro && <p className="mt-4 text-muted">{intro}</p>}
    </header>
  );
}
