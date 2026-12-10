import React from 'react';
import variants from '../data/imageVariants.json';

export default function StoreImage({ src, sizes, loading = 'lazy', ...props }) {
  const image = variants[src];
  const srcSet = image?.widths.map((width) =>
    src.replace('/images/', '/images/responsive/').replace('.jpg', `-${width}.webp ${width}w`)
  ).join(', ');

  return (
    <img
      {...props}
      width={image?.width}
      height={image?.height}
      sizes={image ? sizes : undefined}
      srcSet={srcSet}
      src={src}
      loading={loading}
    />
  );
}
