import { ImageOff } from 'lucide-react';
import type { RequestMedia } from '@/types/jobs';

interface MediaGalleryProps {
  media: RequestMedia[];
  onDelete?: (id: string) => void;
}

export function MediaGallery({ media, onDelete }: MediaGalleryProps) {
  if (media.length === 0) return <p className="text-sm text-slate-500">No photos or videos attached.</p>;

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {media.map((item, index) => (
        <li key={item.id} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {item.url === null ? (
            <div className="flex aspect-video items-center justify-center text-xs text-slate-500">
              <ImageOff className="mr-1 h-4 w-4" /> Preview unavailable
            </div>
          ) : item.kind === 'video' ? (
            <video src={item.url} controls preload="metadata" className="aspect-video w-full bg-black" />
          ) : (
            <a href={item.url} target="_blank" rel="noopener noreferrer">
              <img src={item.url} alt={`Attached photo ${index + 1}`} loading="lazy" className="aspect-video w-full object-cover" />
            </a>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-red-600 shadow"
            >
              Remove
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}