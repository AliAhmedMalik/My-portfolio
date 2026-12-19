/**
 * SKILLS — exactly three categories. Edit the lists freely.
 */

// 01 — DESIGNER. `preview` picks one of the visual previews in SkillPreview.jsx:
// 'interface' | 'flow' | 'grid' | 'identity' | 'type' | 'swatch' | 'system' | 'proto'
export const designerSkills = [
  { name: 'UI Design', tag: 'Interfaces', preview: 'interface' },
  { name: 'UX Design', tag: 'Journeys', preview: 'flow' },
  { name: 'Web Design', tag: 'Responsive', preview: 'grid' },
  { name: 'Visual Identity', tag: 'Systems', preview: 'identity' },
  { name: 'Branding', tag: 'Voice & mark', preview: 'swatch' },
  { name: 'Typography', tag: 'Type', preview: 'type' },
  { name: 'Layout Design', tag: 'Composition', preview: 'grid' },
  { name: 'Art Direction', tag: 'Vision', preview: 'identity' },
  { name: 'Design Systems', tag: 'Scale', preview: 'system' },
  { name: 'Prototyping', tag: 'Flows', preview: 'proto' },
];
export const designerTools = ['Figma', 'Adobe Photoshop', 'Adobe Illustrator'];

// 02 — ANIMATOR. `demo` picks one of the live GSAP demos in AnimatorStage.jsx:
// 'orbit' | 'bounce' | 'cube' | 'kinetic' | 'toggle' | 'morph' | 'scroll' | 'path' | 'story'
export const animatorSkills = [
  { name: 'Motion Design', demo: 'orbit' },
  { name: '2D Animation', demo: 'bounce' },
  { name: '3D Animation', demo: 'cube' },
  { name: 'Kinetic Typography', demo: 'kinetic' },
  { name: 'UI Animation', demo: 'toggle' },
  { name: 'Micro-interactions', demo: 'morph' },
  { name: 'Scroll Animation', demo: 'scroll' },
  { name: 'GSAP', demo: 'path' },
  { name: 'After Effects', demo: 'orbit' },
  { name: 'Blender', demo: 'cube' },
  { name: 'Rive', demo: 'morph' },
  { name: 'Lottie', demo: 'bounce' },
  { name: 'Visual Storytelling', demo: 'story' },
];

// 03 — LIBRARY. `glyph` is a small symbol shown next to each entry.
export const library = [
  {
    id: 'frontend',
    label: 'Frontend',
    glyph: '</>',
    items: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Tailwind CSS'],
  },
  {
    id: 'motion',
    label: 'Animation & Interaction',
    glyph: '∿',
    items: ['GSAP', 'ScrollTrigger', 'Lenis', 'Framer Motion', 'React Bits'],
  },
  {
    id: 'creative',
    label: 'Creative Tools',
    glyph: '◐',
    items: ['Figma', 'Photoshop', 'Illustrator', 'After Effects', 'Blender'],
  },
  {
    id: 'dev',
    label: 'Development Tools',
    glyph: '⌘',
    items: ['Git', 'GitHub', 'VS Code', 'npm', 'Vite'],
  },
];
