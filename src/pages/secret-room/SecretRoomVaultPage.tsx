import { useEffect, useMemo, useState } from 'react';
import {
  FileText, FileDown, Link2, PlayCircle, Clock, X, ExternalLink,
} from 'lucide-react';
import SecretRoomSubLayout from './SecretRoomSubLayout';
import {
  getPublishedVaultItems,
  getVaultItemById,
  isSafeHttpUrl,
  SecretVaultItem,
  VaultContentType,
} from '../../lib/secretRoomContent';
import { getYouTubeEmbedUrl, isYouTubeUrl } from '../../utils/youtube';

const TYPE_META: Record<VaultContentType, { label: string; icon: typeof PlayCircle }> = {
  video: { label: 'فيديو', icon: PlayCircle },
  file: { label: 'ملف', icon: FileDown },
  text: { label: 'مقال', icon: FileText },
  link: { label: 'رابط', icon: Link2 },
};

const FILTERS: Array<{ key: 'all' | VaultContentType; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'video', label: 'فيديو' },
  { key: 'file', label: 'ملفات' },
  { key: 'text', label: 'مقالات' },
  { key: 'link', label: 'روابط' },
];

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return iso;
  }
}

export default function SecretRoomVaultPage() {
  const [items, setItems] = useState<SecretVaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | VaultContentType>('all');
  const [selected, setSelected] = useState<SecretVaultItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await getPublishedVaultItems();
      if (!cancelled) {
        setItems(data);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter(i => i.content_type === filter)),
    [items, filter]
  );

  const openItem = async (item: SecretVaultItem) => {
    setDetailLoading(true);
    // Always re-fetch the single item so drafts/deleted content can't leak
    // through a stale list snapshot.
    const fresh = await getVaultItemById(item.id);
    setDetailLoading(false);
    setSelected(fresh ?? item);
  };

  return (
    <SecretRoomSubLayout title="الخزنة" subtitle="محتوى حصري للطلبة العبقرية">
      {!loading && items.length > 0 && (
        <div className="sr-filters" role="tablist">
          {FILTERS.map(f => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className={`sr-filter-chip ${filter === f.key ? 'sr-filter-chip--active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="sr-empty"><div className="sr-spinner" /></div>
      ) : filtered.length === 0 ? (
        <div className="sr-empty">
          <FileText className="h-10 w-10 text-[#c99b3f]/50" aria-hidden="true" />
          <p>{items.length === 0 ? 'الخزنة لسه فاضية — ارجع قريباً' : 'مفيش محتوى من النوع ده دلوقتي'}</p>
        </div>
      ) : (
        <div className="sr-vault-grid">
          {filtered.map(item => {
            const meta = TYPE_META[item.content_type] ?? TYPE_META.file;
            const Icon = meta.icon;
            return (
              <button
                key={item.id}
                type="button"
                className="sr-vault-card"
                onClick={() => openItem(item)}
              >
                {item.cover_image_url ? (
                  <div className="sr-vault-card__cover">
                    <img src={item.cover_image_url} alt="" loading="lazy" />
                  </div>
                ) : (
                  <div className="sr-vault-card__cover sr-vault-card__cover--placeholder">
                    <Icon className="h-8 w-8 text-[#c99b3f]/60" aria-hidden="true" />
                  </div>
                )}
                <div className="sr-vault-card__body">
                  <div className="sr-vault-card__top">
                    <span className="sr-vault-card__type">{meta.label}</span>
                    <span className="sr-vault-card__date">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatDate(item.created_at)}
                    </span>
                  </div>
                  <h3 className="sr-vault-card__title">{item.title}</h3>
                  {item.description && (
                    <p className="sr-vault-card__desc">{item.description}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {(selected || detailLoading) && (
        <div className="sr-modal-backdrop" onClick={() => !detailLoading && setSelected(null)}>
          <div
            className="sr-modal"
            role="dialog"
            aria-modal="true"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              className="sr-modal__close"
              onClick={() => setSelected(null)}
              aria-label="إغلاق"
            >
              <X className="h-5 w-5" />
            </button>

            {detailLoading || !selected ? (
              <div className="sr-empty"><div className="sr-spinner" /></div>
            ) : (
              <div className="sr-modal__content">
                {selected.cover_image_url && (
                  <img className="sr-modal__cover" src={selected.cover_image_url} alt="" />
                )}
                <h2 className="sr-modal__title">{selected.title}</h2>
                {selected.description && (
                  <p className="sr-modal__desc">{selected.description}</p>
                )}

                <VaultContent item={selected} />
              </div>
            )}
          </div>
        </div>
      )}
    </SecretRoomSubLayout>
  );
}

function VaultContent({ item }: { item: SecretVaultItem }) {
  const url = item.content_url;

  if (item.content_type === 'text') {
    return (
      <div className="sr-modal__text" dir="auto">
        {(item.content_text || '').split(/\n{2,}/).map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>
    );
  }

  if (item.content_type === 'video') {
    if (!url) return <EmptyContentNote />;
    if (isYouTubeUrl(url)) {
      return (
        <div className="sr-modal__video">
          <iframe
            src={getYouTubeEmbedUrl(url)}
            title={item.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
    return (
      <div className="sr-modal__video">
        <video src={url} controls preload="metadata" />
      </div>
    );
  }

  if (item.content_type === 'file') {
    if (!url || !isSafeHttpUrl(url)) return <EmptyContentNote />;
    const isPdf = /\.pdf($|\?)/i.test(url) || url.includes('/pdf');
    return (
      <div className="sr-modal__actions">
        {isPdf ? (
          <iframe className="sr-modal__pdf" src={url} title={item.title} />
        ) : null}
        <a
          className="sr-modal__btn"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          download={!isPdf}
        >
          <FileDown className="h-4 w-4" />
          {isPdf ? 'فتح الملف' : 'تحميل الملف'}
          <ExternalLink className="h-3.5 w-3.5 opacity-60" />
        </a>
      </div>
    );
  }

  // link
  if (!url || !isSafeHttpUrl(url)) return <EmptyContentNote />;
  return (
    <div className="sr-modal__actions">
      <a className="sr-modal__btn" href={url} target="_blank" rel="noopener noreferrer">
        <Link2 className="h-4 w-4" />
        فتح الرابط
        <ExternalLink className="h-3.5 w-3.5 opacity-60" />
      </a>
    </div>
  );
}

function EmptyContentNote() {
  return <p className="sr-modal__desc">المحتوى ده مش متاح حالياً.</p>;
}
