import { useState, type ReactNode } from 'react';
import { useApp } from '../../app-context';
import { Icon } from './Icon';

interface Item {
  key: number;
  preview: string;
}

interface Props<T extends Item> {
  items: T[];
  /** Whose words are used: pages of a scan, or pictures. */
  words: 'scan' | 'images';
  label: (item: T, index: number) => string;
  extra?: (item: T, index: number) => ReactNode;
  onChange: (items: T[]) => void;
  onRemoved: () => void;
}

/** A picture the browser cannot show, such as HEIC in most of them, is replaced by its name. */
function Preview({ src, label }: { src: string; label: string }) {
  const [broken, setBroken] = useState(false);
  if (!broken) return <img src={src} alt={label} loading="lazy" decoding="async" onError={() => setBroken(true)} />;
  return (
    <p className="no-preview">
      <Icon name="image" size={36} />
      <span>{label}</span>
    </p>
  );
}

/** Pictures in order, with buttons to move and remove them. */
export function PictureList<T extends Item>({ items, words, label, extra, onChange, onRemoved }: Props<T>) {
  const { t } = useApp();
  function move(index: number, by: -1 | 1) {
    const order = [...items];
    const [item] = order.splice(index, 1);
    if (item) order.splice(index + by, 0, item);
    onChange(order);
  }
  return (
    <ol className="scans">
      {items.map((item, i) => {
        const n = { page: i + 1 };
        return (
          <li key={item.key}>
            <Preview src={item.preview} label={label(item, i)} />
            <div className="row">
              <button
                type="button"
                className="button icon-button"
                aria-label={t(`${words}.earlier`, n)}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <Icon name="up" />
              </button>
              <button
                type="button"
                className="button icon-button"
                aria-label={t(`${words}.later`, n)}
                disabled={i === items.length - 1}
                onClick={() => move(i, 1)}
              >
                <Icon name="down" />
              </button>
              {extra?.(item, i)}
              <button
                type="button"
                className="button icon-button"
                aria-label={t(`${words}.remove`, n)}
                onClick={() => {
                  onChange(items.filter((other) => other !== item));
                  onRemoved();
                }}
              >
                <Icon name="trash" />
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
