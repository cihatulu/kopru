import { useState, type PointerEvent } from 'react';

interface Props {
  src: string;
  alt: string;
  /** Büyütme katsayısı. */
  scale?: number;
}

/**
 * Üzerine gelince büyüyen görsel.
 *
 * Fareyle: imleç görselin üzerindeyken büyür ve imlecin olduğu noktayı
 * gösterir; çıkınca normale döner. Dokunmatikte üzerine gelme olmadığı için
 * dokunuş büyütür, ikinci dokunuş küçültür.
 *
 * Yalnız CSS transform: ikinci bir (büyük) görsel indirilmez.
 */
export function ZoomableImage({ src, alt, scale = 2.5 }: Props) {
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');

  const originFrom = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    return `${Math.min(100, Math.max(0, x))}% ${Math.min(100, Math.max(0, y))}%`;
  };

  return (
    <div
      className={`relative size-full overflow-hidden ${zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        setOrigin(originFrom(e));
        setZoomed(true);
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || zoomed) setOrigin(originFrom(e));
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setZoomed(false);
      }}
      onPointerUp={(e) => {
        if (e.pointerType === 'mouse') return;
        setOrigin(originFrom(e));
        setZoomed((z) => !z);
      }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="size-full select-none object-cover transition-transform duration-150 ease-out"
        style={{ transform: zoomed ? `scale(${scale})` : 'none', transformOrigin: origin }}
      />
    </div>
  );
}
