import AnimatedContent from './reactbits/AnimatedContent';
import Photo from './Photo';

/** The first photo large, the others stacked beside it. */
export default function MediaGrid({ images }) {
  const [lead, ...rest] = images;
  return (
    <div className="mt-6 grid max-w-3xl gap-5 sm:grid-cols-2 sm:items-start">
      <AnimatedContent wipe="up" distance={30} duration={1.1}>
        <Photo {...lead} imgClassName="h-auto w-full" />
      </AnimatedContent>
      <div className="space-y-5">
        {rest.map((img, i) => (
          <AnimatedContent key={img.src} wipe="up" distance={30} duration={1} delay={0.15 * (i + 1)}>
            <Photo {...img} imgClassName="h-auto w-full" />
          </AnimatedContent>
        ))}
      </div>
    </div>
  );
}
