import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation, m as motion } from 'framer-motion';
import { Music, VolumeX } from 'lucide-react';
import { createFallbackWorld } from './fallback';
import { Sound } from './audio';
import { FRIEND_NAME, FROM, GIFTS, LETTER, ORNAMENTS, SECRET } from './content';

const friend = (new URLSearchParams(window.location.search).get('to') || FRIEND_NAME || 'my dear friend').trim().slice(0, 40).toUpperCase();
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CHAPTERS = [
  { id: 'letter', name: 'The letter', next: 'Open the presents' },
  { id: 'gifts', name: 'The presents', next: 'Visit the tree' },
  { id: 'tree', name: 'The tree', next: 'Make a wish' },
  { id: 'wish', name: 'Your wish', next: 'One more thing' },
  { id: 'last', name: 'The last surprise' },
];

const rise = {
  initial: { opacity: 0, y: 26 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.2, 0.7, 0.2, 1] } },
  exit: { opacity: 0, y: -16, transition: { duration: 0.35 } },
};
const fade = { initial: { opacity: 0 }, animate: { opacity: 1, transition: { duration: 1.1 } }, exit: { opacity: 0, transition: { duration: 0.5 } } };

/** Break a wish into short lines so it is readable as starlight. */
function wrap(text, max) {
  const lines = [''];
  for (const w of text.split(/\s+/)) {
    const cur = lines[lines.length - 1];
    if (cur && (cur + ' ' + w).length > max) lines.push(w);
    else lines[lines.length - 1] = cur ? `${cur} ${w}` : w;
  }
  return lines;
}

export default function App({ engine }) {
  const canvas = useRef(null);
  const world = useRef(null);
  const sound = useRef(null);
  if (!sound.current) sound.current = new Sound();

  // loading, intro, invite, reveal, world, show, finale
  const [phase, setPhase] = useState('loading');
  const [flat, setFlat] = useState(false);
  const [chapter, setChapter] = useState('letter');
  const [music, setMusic] = useState(true);
  const [audible, setAudible] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [opened, setOpened] = useState([]);
  const [seen, setSeen] = useState([]);
  const [message, setMessage] = useState(null);
  const [foundStar, setFoundStar] = useState(false);
  const [quiet, setQuiet] = useState(false); // hides the interface while the sky performs
  const [run, setRun] = useState(0);
  const play = useCallback((...a) => sound.current.play(...a), []);

  const intro = useCallback(async () => {
    setPhase('intro');
    await world.current.intro({
      onCount: () => play('tick'),
      onStreak: () => play('streak'),
      onBlast: () => {
        play('blast');
        setPhase('invite');
      },
    });
    // build the village while the invitation is on screen
    world.current.prepareLand();
  }, [play]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [{ World }] = await Promise.all([engine, document.fonts.load('700 100px Almendra').catch(() => {})]);
        if (!live) return;
        world.current = new World(canvas.current, {
          reduced,
          onBoom: (p) => sound.current.play('boom', p),
          onLaunch: () => sound.current.play('launch'),
        });
        world.current.start();
        if (import.meta.env.DEV) window.__world = world.current;
      } catch (e) {
        console.warn('3D is not available, showing the simple version.', e);
        world.current = createFallbackWorld();
        setFlat(true);
      }
      if (!live) return;
      const at = import.meta.env.DEV && new URLSearchParams(window.location.search).get('at');
      if (at) {
        await world.current.jump(at);
        setChapter(at);
        setPhase('world');
      } else intro();
    })();
    return () => {
      live = false;
      world.current?.dispose();
    };
  }, [intro]);

  const unlock = async () => {
    sound.current.start();
    setAudible(true);
    play('click');
    setTimeout(() => play('whoosh'), 80);
    setPhase('reveal');
    setChapter('letter');
    await world.current.reveal();
    setPhase('world');
  };

  const goTo = (id) => {
    if (id === chapter) return;
    play('click');
    setMessage(null);
    setChapter(id);
    if (id === 'gifts') for (const g of GIFTS) if (g.photo) new Image().src = g.photo.src;
    world.current.go(id);
  };

  const openGift = async (i) => {
    if (quiet) return;
    const first = !opened.includes(i);
    if (first) {
      setQuiet(true);
      play('gift');
      await world.current.openGift(i);
      setOpened((o) => [...o, i]);
      setQuiet(false);
    }
    setDialog({ kind: 'gift', ...GIFTS[i] });
  };

  const touchOrnament = (i) => {
    play('ornament');
    world.current.touchOrnament(i);
    setSeen((s) => (s.includes(i) ? s : [...s, i]));
    setMessage({ key: `${i}-${Date.now()}`, text: ORNAMENTS[i] });
  };

  const touchStar = async () => {
    play('star');
    setFoundStar(true);
    world.current.touchStar();
    await world.current.wait(0.9);
    setDialog({ kind: 'secret', text: SECRET });
  };

  const lastSurprise = async () => {
    const w = world.current;
    play('blast');
    setPhase('show');
    w.aurora(0.3);
    w.go('sky', 1.8);
    w.fireworks(12);
    await w.wait(0.7);
    const narrow = window.innerWidth / window.innerHeight < 0.9;
    await w.proclaim(narrow ? ['YOU', 'ARE', 'SPECIAL!'] : ['YOU ARE', 'SPECIAL!']);
    play('star');
    await w.wait(4.6);
    w.disperse();
    w.aurora(0.55, 4);
    w.go('finale', 4.5);
    w.fireworks(90);
    await w.wait(2.6);
    setPhase('finale');
  };

  const replay = async () => {
    play('whoosh');
    setPhase('intro');
    setDialog(null);
    setMessage(null);
    setOpened([]);
    setSeen([]);
    setFoundStar(false);
    await world.current.rewind();
    setRun((r) => r + 1);
    intro();
  };

  const toggleMusic = () => {
    sound.current.start();
    setMusic(sound.current.toggle());
  };

  const spot = (id, label, onClick, extra) => <Hotspot key={id} id={id} world={world} label={label} onClick={onClick} {...extra} />;
  const inWorld = phase === 'world';
  const step = CHAPTERS.findIndex((c) => c.id === chapter);

  return (
    <LazyMotion features={domAnimation} strict>
    <MotionConfig reducedMotion="user">
      <main className={`stage phase-${phase} ${flat ? 'flat' : ''}`}>
        <canvas ref={canvas} className="scene" aria-hidden="true" />
        <div className="vignette" />

        {(inWorld || phase === 'finale') && !quiet && (
          <div className={`hotspots hotspots-${chapter}`}>
            {inWorld && chapter === 'gifts' && GIFTS.map((g, i) => spot(`gift-${i}`, opened.includes(i) ? `${g.label} again` : g.label, () => openGift(i), { round: false }))}
            {inWorld && chapter === 'tree' && ORNAMENTS.map((_, i) => spot(`ornament-${i}`, `Ornament ${i + 1} of ${ORNAMENTS.length}`, () => touchOrnament(i)))}
            {(phase === 'finale' || ['letter', 'gifts', 'tree', 'last'].includes(chapter)) && spot('star', 'The star on top of the tree', touchStar)}
          </div>
        )}

        <AnimatePresence mode="wait">
          {phase === 'loading' && (
            <motion.p key="loading" className="loading" {...fade} transition={{ delay: 0.4 }}>
              Lighting the stars
            </motion.p>
          )}

          {phase === 'invite' && <Invite key={`invite-${run}`} onUnlock={unlock} />}

          {phase === 'reveal' && (
            <motion.div key="reveal" exit={{ opacity: 0 }}>
              <motion.div className="film-title" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: [0, 1, 1, 0], scale: 1.03 }} transition={{ delay: 1.9, duration: 3.3, times: [0, 0.25, 0.75, 1], ease: 'linear' }}>
                <h1>A Christmas magic just for you ✨</h1>
              </motion.div>
              <motion.div className="film-title credit" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: [0, 1, 1, 0], scale: 1.03 }} transition={{ delay: 5.4, duration: 4.2, times: [0, 0.2, 0.82, 1], ease: 'linear' }}>
                <h1>{FROM}</h1>
              </motion.div>
            </motion.div>
          )}

          {inWorld && chapter === 'letter' && <Letter key="letter" />}

          {inWorld && chapter === 'gifts' && (
            <motion.header key="gifts" className="caption" {...rise}>
              <Title>{opened.length === 3 ? 'All three were for you' : 'Three presents, all for you'}</Title>
              <p>{opened.length === 3 ? 'Tap any of them to see it again.' : 'Tap one to open it.'}</p>
            </motion.header>
          )}

          {inWorld && chapter === 'tree' && (
            <motion.header key="tree" className="caption beside" {...rise}>
              <Title>Every ornament holds a few words</Title>
              <p aria-live="polite">
                {seen.length === 0 && 'Tap the ones that glow.'}
                {seen.length > 0 && seen.length < 3 && `You have found ${seen.length} of ${ORNAMENTS.length}.`}
                {seen.length >= 3 && !foundStar && 'They say the brightest light keeps a secret.'}
                {seen.length >= 3 && foundStar && `You found the secret, and ${seen.length} of ${ORNAMENTS.length} ornaments.`}
              </p>
            </motion.header>
          )}

          {inWorld && chapter === 'wish' && <Wish key="wish" world={world} play={play} quiet={quiet} setQuiet={setQuiet} />}

          {inWorld && chapter === 'last' && (
            <motion.section key="last" className="last" {...rise}>
              <Title className="sr">The last surprise</Title>
              <button type="button" className="gold-button mystery" onClick={lastSurprise}>
                CLICK FOR ONE LAST SURPRISE
              </button>
            </motion.section>
          )}

          {phase === 'show' && (
            <p key="show" className={flat ? 'film-title flat-shout' : 'sr'} role="status">
              YOU ARE SPECIAL! ❤️
            </p>
          )}

          {phase === 'finale' && (
            <motion.section key="finale" className="finale" {...fade}>
              <p className="from">{FROM}</p>
              <h1>
                {`MERRY CHRISTMAS, ${friend}! 🎄❤️`.split(' ').map((w, i) => (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0, y: 40, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ delay: 0.3 + i * 0.28, type: 'spring', stiffness: 90, damping: 13 }}
                  >
                    {w}{' '}
                  </motion.span>
                ))}
              </h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.3, duration: 1.4 }}>
                May your life always be as beautiful and magical as this Christmas night. Never stop smiling. You deserve the world! ✨
              </motion.p>
              <motion.button type="button" className="glass-button" onClick={replay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.6, duration: 1 }}>
                REPLAY THE MAGIC 🔁
              </motion.button>
            </motion.section>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {inWorld && chapter === 'tree' && message && (
            <motion.div key={message.key} className="whisper glass" role="status" initial={{ opacity: 0, y: 30, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ type: 'spring', stiffness: 170, damping: 18 }}>
              {message.text}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {inWorld && !quiet && (
            <motion.nav key="nav" className="garland" aria-label="Chapters" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.8 } }} exit={{ opacity: 0 }}>
              <div className="beads">
                {CHAPTERS.map((c, i) => (
                  <button key={c.id} type="button" className={i <= step ? 'bead lit' : 'bead'} aria-label={c.name} aria-current={c.id === chapter ? 'step' : undefined} onClick={() => goTo(c.id)} />
                ))}
              </div>
              {CHAPTERS[step].next && (
                <button type="button" className="glass-button next" onClick={() => goTo(CHAPTERS[step + 1].id)}>
                  {CHAPTERS[step].next}
                </button>
              )}
            </motion.nav>
          )}
        </AnimatePresence>

        {audible && (
          <button type="button" className="music" onClick={toggleMusic} aria-pressed={music}>
            {music ? <Music size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
            {music ? 'Music on' : 'Music off'}
          </button>
        )}

        <AnimatePresence>{dialog && <Surprise key="dialog" data={dialog} onClose={() => { play('click'); setDialog(null); }} />}</AnimatePresence>
      </main>
    </MotionConfig>
    </LazyMotion>
  );
}

/** Heading that takes focus when its chapter opens, so keyboards and readers follow. */
function Title({ children, className = '' }) {
  const ref = useRef(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <h2 ref={ref} tabIndex={-1} className={`title ${className}`}>
      {children}
    </h2>
  );
}

/** An invisible, real button that follows an object in the 3D scene. */
function Hotspot({ id, world, label, onClick, round = true }) {
  const ref = useRef(null);
  useEffect(() => {
    const w = world.current;
    w.bind(id, ref.current);
    return () => {
      w.bind(id, null);
      w.hover(id, false);
    };
  }, [id, world]);
  const hover = (on) => () => world.current.hover(id, on);
  return (
    <button ref={ref} type="button" className={round ? 'hotspot round' : 'hotspot'} aria-label={label} onClick={onClick} onPointerEnter={hover(true)} onPointerLeave={hover(false)} onFocus={hover(true)} onBlur={hover(false)}>
      <span className="flat-label">{label}</span>
    </button>
  );
}

function Invite({ onUnlock }) {
  const [sparks, setSparks] = useState([]);
  const last = useRef(0);
  const sprinkle = (e, n = 1) => {
    const now = performance.now();
    if (n === 1 && now - last.current < 40) return;
    last.current = now;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX ? e.clientX - r.left : r.width / 2;
    const y = e.clientY ? e.clientY - r.top : r.height / 2;
    const add = Array.from({ length: n }, (_, i) => ({ id: `${now}-${i}`, x, y, dx: (Math.random() - 0.5) * 130, dy: -20 - Math.random() * 80, s: 3 + Math.random() * 6 }));
    setSparks((s) => [...s.slice(-36), ...add]);
  };
  const words = 'Someone special deserves a little Christmas magic...'.split(' ');
  return (
    <motion.section className="invite" exit={{ opacity: 0, scale: 1.5, transition: { duration: 0.8, ease: 'easeIn' } }}>
      <h1>
        {words.map((w, i) => (
          <motion.span key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 + i * 0.17, duration: 0.9 }}>
            {w}{' '}
          </motion.span>
        ))}
      </h1>
      <motion.div initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 2.4, type: 'spring', stiffness: 120, damping: 12 }}>
        <motion.button type="button" className="gold-button unlock" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.94 }} onPointerMove={(e) => sprinkle(e)} onPointerDown={(e) => sprinkle(e, 14)} onClick={onUnlock}>
          UNLOCK YOUR CHRISTMAS SURPRISE 🎁
          {sparks.map((s) => (
            <i key={s.id} className="spark" style={{ left: s.x, top: s.y, width: s.s, height: s.s, '--dx': `${s.dx}px`, '--dy': `${s.dy}px` }} />
          ))}
        </motion.button>
      </motion.div>
    </motion.section>
  );
}

function Letter() {
  const all = LETTER.lines.length + 2;
  const [shown, setShown] = useState(reduced ? all : 1);
  const body = useRef(null);
  const held = useRef(false); // stop auto-scrolling once the reader takes over
  useEffect(() => {
    if (shown >= all) return undefined;
    const t = setTimeout(() => setShown((s) => s + 1), shown === 1 ? 1500 : 2300);
    return () => clearTimeout(t);
  }, [shown, all]);
  useEffect(() => {
    const el = body.current;
    if (el && !held.current && shown < all + 1 && shown > 1) el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }, [shown, all]);
  const line = (i, node, cls) =>
    shown > i && (
      <motion.p key={i} className={cls} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.7 }}>
        {node}
      </motion.p>
    );
  return (
    <motion.article className="letter glass" initial={{ opacity: 0, y: 80, rotateX: 38 }} animate={{ opacity: 1, y: 0, rotateX: 0, transition: { duration: 1.5, ease: [0.16, 1, 0.3, 1] } }} exit={{ opacity: 0, y: 40, transition: { duration: 0.4 } }}>
      <div className="letter-body" ref={body} tabIndex={0} role="region" aria-label="Your letter" onWheel={() => (held.current = true)} onTouchMove={() => (held.current = true)} onClick={() => setShown(all)}>
        <p className="from">{FROM}</p>
        <Title>
          🎄 {LETTER.title} ❤️
        </Title>
        {LETTER.lines.map((l, i) => line(i + 1, l))}
        {line(all - 1, LETTER.close, 'close')}
      </div>
    </motion.article>
  );
}

function Wish({ world, play, quiet, setQuiet }) {
  const [text, setText] = useState('');
  const [state, setState] = useState('write'); // write, empty, sent
  const input = useRef(null);
  const send = async (e) => {
    e.preventDefault();
    const wish = text.trim();
    if (!wish) {
      setState('empty');
      input.current.focus();
      return;
    }
    input.current.blur();
    setQuiet(true);
    play('wish');
    const narrow = window.innerWidth / window.innerHeight < 0.9;
    await world.current.wish(wrap(wish, narrow ? 16 : 28), () => play('streak'));
    setQuiet(false);
    setState('sent');
    setText('');
  };
  if (quiet) return null;
  if (state === 'sent')
    return (
      <motion.section className="wish-done" role="status" {...rise}>
        <Title>May your wish find its way to reality.</Title>
        <button type="button" className="text-button" onClick={() => setState('write')}>
          Make another wish
        </button>
      </motion.section>
    );
  return (
    <motion.form className="wish glass" onSubmit={send} {...rise}>
      <Title>What is your biggest wish for the coming year?</Title>
      <textarea
        ref={input}
        rows={2}
        maxLength={110}
        value={text}
        aria-label="Your wish"
        aria-invalid={state === 'empty'}
        aria-describedby="wish-note"
        placeholder="This year, I wish for..."
        onChange={(e) => {
          setText(e.target.value);
          setState('write');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
        }}
      />
      <p id="wish-note" role={state === 'empty' ? 'alert' : undefined}>
        {state === 'empty' ? 'Write your wish first, then send it.' : 'Only the sky will see it. Nothing is saved.'}
      </p>
      <motion.button type="submit" className="gold-button" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.95 }}>
        SEND MY WISH TO THE UNIVERSE ✨
      </motion.button>
    </motion.form>
  );
}

/** The card that comes out of a present, or down from the star. */
function Surprise({ data, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  const { photo } = data;
  return (
    <motion.dialog
      ref={ref}
      className="surprise"
      aria-label={data.title || 'A secret message'}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.3 } }}
    >
      <motion.div className={`card ${photo ? 'with-photo' : 'glass'} ${data.kind}`} initial={{ y: 240, scale: 0.25, rotate: photo ? -14 : 0 }} animate={{ y: 0, scale: 1, rotate: photo ? -1.5 : 0 }} transition={{ type: 'spring', stiffness: 95, damping: 13 }}>
        {photo && <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} />}
        <div className="card-text">
          {data.title && <h2 className="title">{data.title}</h2>}
          <p>{data.text}</p>
          <button type="button" className={photo ? 'ink-button' : 'glass-button'} onClick={onClose}>
            {data.kind === 'secret' ? 'Keep it close' : 'Back to the presents'}
          </button>
        </div>
      </motion.div>
    </motion.dialog>
  );
}
