/**
 * CSS-drawn "mockup" previews for the Designer category. Each one is a tiny design artifact,
 * so no image assets are needed. Colours follow the light (bone) Designer chapter.
 */
const Bar = ({ w = '100%', className = '' }) => <span className={`block h-1.5 rounded-full bg-ink/15 ${className}`} style={{ width: w }} />;

const previews = {
  interface: () => (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-ink/15 bg-white/70 shadow-[0_30px_60px_-30px_rgba(0,0,0,.35)]">
      <div className="flex items-center gap-1.5 border-b border-ink/10 px-3 py-2.5">
        {[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 rounded-full bg-ink/20" />)}
        <Bar w="40%" className="ml-3" />
      </div>
      <div className="grid flex-1 grid-cols-[28%_1fr] gap-3 p-3">
        <div className="flex flex-col gap-2 rounded-lg bg-ink/5 p-2.5">
          <Bar w="70%" /><Bar w="50%" /><Bar w="60%" /><Bar w="40%" />
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex-1 rounded-lg bg-accent/90 p-3"><span className="block h-2 w-1/2 rounded-full bg-ink/30" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="h-12 rounded-lg bg-ink/10" />
            <div className="flex h-12 items-center justify-center rounded-lg bg-ink text-[10px] font-medium uppercase tracking-wider text-bone">Button</div>
          </div>
        </div>
      </div>
    </div>
  ),
  flow: () => (
    <div className="relative flex h-full w-full items-center justify-between px-2">
      {['Land', 'Explore', 'Act'].map((s, i) => (
        <div key={s} className="relative z-10 flex flex-col items-center gap-3">
          <span className={`grid h-16 w-16 place-items-center rounded-full border ${i === 1 ? 'border-accent bg-accent text-ink' : 'border-ink/30 bg-bone'} font-mono text-xs`}>0{i + 1}</span>
          <span className="label">{s}</span>
        </div>
      ))}
      <svg className="absolute inset-x-8 top-1/2 -mt-5 h-6 w-[calc(100%-4rem)]" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 5 H100" stroke="currentColor" strokeOpacity=".35" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  ),
  grid: () => (
    <div className="relative h-full w-full rounded-xl border border-ink/15 bg-white/60 p-3">
      <div className="absolute inset-3 grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }).map((_, i) => <span key={i} className="bg-accent/10" />)}
      </div>
      <div className="relative grid h-full grid-cols-6 grid-rows-4 gap-2">
        <div className="col-span-4 row-span-2 rounded bg-ink" />
        <div className="col-span-2 row-span-1 rounded bg-ink/20" />
        <div className="col-span-2 row-span-1 rounded bg-accent" />
        <div className="col-span-2 row-span-2 rounded bg-ink/15" />
        <div className="col-span-4 row-span-2 flex flex-col justify-center gap-2 rounded bg-ink/5 p-3"><Bar w="80%" /><Bar w="55%" /></div>
      </div>
    </div>
  ),
  identity: () => (
    <div className="flex h-full w-full items-center justify-center gap-6">
      <span className="grid aspect-square w-[42%] place-items-center rounded-full bg-ink font-display text-[clamp(2.5rem,5vw,4.5rem)] font-extrabold text-bone [font-stretch:75%]">
        A<span className="text-accent">.</span>
      </span>
      <div className="flex flex-col gap-2">
        <span className="font-display text-3xl font-extrabold uppercase leading-none [font-stretch:75%]">Atelier</span>
        <span className="label opacity-60">Studio — est. 20XX</span>
        <div className="mt-2 flex gap-1.5">
          {['bg-ink', 'bg-accent', 'bg-bone-2', 'bg-lime'].map((c) => <span key={c} className={`h-4 w-4 rounded-full border border-ink/15 ${c}`} />)}
        </div>
      </div>
    </div>
  ),
  swatch: () => (
    <div className="grid h-full w-full grid-cols-4 gap-2">
      {[
        ['#0B0B0A', 'Ink', 'text-bone'],
        ['#FF5A1F', 'Signal', 'text-ink'],
        ['#D7FF3A', 'Volt', 'text-ink'],
        ['#ECE9E2', 'Bone', 'text-ink'],
      ].map(([hex, name, t]) => (
        <div key={hex} className={`flex flex-col justify-between rounded-lg border border-ink/10 p-3 ${t}`} style={{ background: hex }}>
          <span className="label">{name}</span>
          <span className="font-mono text-[10px]">{hex}</span>
        </div>
      ))}
    </div>
  ),
  type: () => (
    <div className="flex h-full w-full items-end justify-between gap-4">
      <span className="font-display text-[clamp(6rem,12vw,10rem)] font-extrabold leading-[0.75] [font-stretch:75%]">Aa</span>
      <div className="flex flex-col items-end gap-1 pb-2 text-right">
        <span className="label">Archivo — 800 / 75</span>
        <span className="font-mono text-[10px] opacity-60">ABCDEFGHIJKLM<br />nopqrstuvwxyz<br />0123456789</span>
        <span className="mt-3 font-sans text-sm">Inter Tight — body</span>
      </div>
    </div>
  ),
  system: () => (
    <div className="grid h-full w-full grid-cols-3 gap-3">
      {['Default', 'Hover', 'Active'].map((s, i) => (
        <div key={s} className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-ink/25 p-2">
          <span
            className={`rounded-full px-4 py-2 text-[10px] font-medium uppercase tracking-wider ${
              i === 0 ? 'bg-ink text-bone' : i === 1 ? 'bg-accent text-ink' : 'bg-ink text-bone ring-4 ring-accent/40'
            }`}
          >
            Button
          </span>
          <span className="label opacity-60">{s}</span>
        </div>
      ))}
      <div className="col-span-3 flex items-center gap-3 rounded-lg bg-ink/5 p-3">
        <span className="h-8 w-8 rounded-full bg-ink/20" />
        <div className="flex flex-1 flex-col gap-1.5"><Bar w="60%" /><Bar w="35%" /></div>
        <span className="h-5 w-9 rounded-full bg-accent p-0.5"><span className="ml-auto block h-4 w-4 rounded-full bg-bone" /></span>
      </div>
    </div>
  ),
  proto: () => (
    <div className="relative flex h-full w-full items-center justify-center gap-10">
      {[0, 1].map((i) => (
        <div key={i} className="flex h-full max-h-56 w-[30%] flex-col gap-2 rounded-2xl border-[3px] border-ink bg-white/70 p-2.5">
          <span className="mx-auto h-1 w-6 rounded-full bg-ink/30" />
          <div className={`h-1/3 rounded-lg ${i ? 'bg-ink' : 'bg-accent'}`} />
          <Bar w="80%" /><Bar w="50%" />
          <span className={`mt-auto rounded-md py-1.5 text-center text-[9px] font-medium uppercase ${i ? 'bg-ink/10' : 'bg-ink text-bone'}`}>{i ? 'Done' : 'Next'}</span>
        </div>
      ))}
      <svg className="absolute left-1/2 top-[64%] h-10 w-16 -translate-x-1/2 text-accent" viewBox="0 0 60 30" fill="none" aria-hidden="true">
        <path d="M2 26 C 20 2, 40 2, 56 20" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
        <path d="M50 22 l7 -1 -2 -7" stroke="currentColor" strokeWidth="2" />
      </svg>
    </div>
  ),
};

export default function SkillPreview({ type }) {
  const Preview = previews[type] ?? previews.interface;
  return <Preview />;
}
