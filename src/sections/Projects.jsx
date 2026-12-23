import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { projects } from '../data/projects';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Projects() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="projects" ref={root} aria-labelledby="projects-title" className="section-y">
      <div className="container-page">
        <SectionTitle
          id="projects-title"
          eyebrow="Projects"
          title="Personal projects"
          intro="Two small websites I have built. I will add new projects here as I complete them."
        />
        <ul className="grid gap-8 md:grid-cols-2">
          {projects.map((p) => (
            <li key={p.title} data-reveal className="overflow-hidden rounded-lg border border-line bg-white">
              {p.image && (
                <img src={p.image} alt={`Screenshot of ${p.title}`} loading="lazy" className="aspect-[16/9] w-full object-cover" />
              )}
              <div className="p-6">
                <h3 className="text-xl">{p.title}</h3>
                <p className="mt-2 text-muted">{p.description}</p>
                {p.link && (
                  <a
                    href={p.link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1 font-medium text-accent hover:underline"
                  >
                    {p.link.label} <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
