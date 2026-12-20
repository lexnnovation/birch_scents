import { getImageProps } from "next/image";

export const BANNER_IMAGE_CLASS =
  "absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100";

/** The desktop photo from 640px up, the tall mobile photo below (Next's art-direction pattern). */
export function BannerPicture({
  image,
  priority = false,
  sizes = "(min-width: 1240px) 1180px, 100vw",
}: {
  image: { desktop: string; mobile: string };
  priority?: boolean;
  sizes?: string;
}) {
  const common = { alt: "", sizes, priority };
  const {
    props: { srcSet: desktop },
  } = getImageProps({ ...common, src: image.desktop, width: 1672, height: 941 });
  const {
    props: { srcSet: mobile, ...rest },
  } = getImageProps({ ...common, src: image.mobile, width: 1122, height: 1402 });

  return (
    <picture>
      <source media="(min-width: 640px)" srcSet={desktop} />
      <source srcSet={mobile} />
      <img {...rest} alt="" className={BANNER_IMAGE_CLASS} />
    </picture>
  );
}
