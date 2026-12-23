import { useRef } from 'react';
import { Mail, ArrowUpRight } from 'lucide-react';
import { profile } from '../data/profile';
import { socialLinks } from '../data/socialLinks';
import { useReveal } from '../hooks/useReveal';
import SectionTitle from '../components/SectionTitle';

export default function Contact() {
  const root = useRef(null);
  useReveal(root);
  return (
    <section id="contact" ref={root} aria-labelledby="contact-title" className="section-y">
      <div className="container-page">
        <SectionTitle
          id="contact-title"
          eyebrow="Contact"
          title="Say hello"
          intro="If you would like to talk about my studies, my projects or supply chains in general, I am happy to hear from you."
        />
        <div className="flex flex-wrap gap-3" data-reveal>
          <a
            href={`mailto:${profile.email}`}
            className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 font-medium text-paper transition-opacity hover:opacity-90"
          >
            <Mail size={18} aria-hidden="true" /> {profile.email}
          </a>
          {socialLinks.map((s) => (
            <a
              key={s.label}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-5 py-2.5 font-medium transition-colors hover:border-ink/40"
            >
              {s.label} <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
