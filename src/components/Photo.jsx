import { useRef } from 'react';
import { Maximize2, X } from 'lucide-react';
import { useScroll } from '../hooks/useLenis';

/** A captioned photo that opens full size in a native dialog. */
export default function Photo({ src, alt, width, height, caption, className = '', imgClassName = '', lazy = true }) {
  const dialog = useRef(null);
  const { stop, start } = useScroll();

  const open = () => {
    dialog.current.showModal();
    stop();
  };

  return (
    <figure className={className}>
      <button
        type="button"
        onClick={open}
        aria-label={`Enlarge: ${caption}`}
        className="group relative block w-full cursor-zoom-in overflow-hidden rounded-md border border-line bg-paper-2"
      >
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={lazy ? 'lazy' : 'eager'}
          className={`transition-transform duration-700 ease-out group-hover:scale-[1.03] ${imgClassName}`}
        />
        <span
          aria-hidden="true"
          className="absolute bottom-2 right-2 rounded bg-paper/90 p-1.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <Maximize2 size={14} />
        </span>
      </button>
      <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>

      <dialog
        ref={dialog}
        aria-label={caption}
        onClose={start}
        onClick={() => dialog.current.close()}
        className="m-auto max-h-none max-w-none bg-transparent backdrop:bg-ink/85"
      >
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          className="h-auto max-h-[88dvh] w-auto max-w-[92vw] rounded-md"
        />
        <button
          type="button"
          aria-label="Close photo"
          className="absolute right-2 top-2 rounded-full bg-paper p-2 text-ink"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </dialog>
    </figure>
  );
}
