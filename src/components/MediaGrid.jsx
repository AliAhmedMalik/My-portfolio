import AnimatedContent from './reactbits/AnimatedContent';
import Photo from './Photo';

/** Optional video, then photos in a row at equal height (widths follow each photo's shape). */
export default function MediaGrid({ video, images = [] }) {
  return (
    <div className="mt-6 space-y-6">
      {video && (
        <AnimatedContent wipe="up" distance={30} duration={1.1}>
          <figure>
            <video
              src={video.src}
              poster={video.poster}
              width={video.width}
              height={video.height}
              controls
              playsInline
              preload="none"
              aria-label={video.caption}
              className="h-auto w-full rounded-md border border-line bg-ink"
            />
            <figcaption className="mt-2 text-sm text-muted">{video.caption}</figcaption>
          </figure>
        </AnimatedContent>
      )}
      <div className="flex flex-col gap-5 sm:flex-row sm:gap-4">
        {images.map((img, i) => (
          <div key={img.src} className="min-w-0 sm:basis-0" style={{ flexGrow: img.width / img.height }}>
            <AnimatedContent wipe="up" distance={30} duration={1} delay={i * 0.12}>
              <Photo {...img} imgClassName="h-auto w-full" />
            </AnimatedContent>
          </div>
        ))}
      </div>
    </div>
  );
}
