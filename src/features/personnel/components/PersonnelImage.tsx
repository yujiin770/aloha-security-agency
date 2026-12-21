import { useState } from 'react'
import { ImageOff, Loader2 } from 'lucide-react'
import { ImageViewer } from '@/components/ui/ImageViewer'
import { usePersonnelImageUrl } from '@/features/personnel/hooks/usePersonnelImageUrl'
import { cn } from '@/utils/cn'

export interface PersonnelImageThumbProps {
  path: string
  alt: string
  /** Shown above the full-screen preview. */
  title?: string
  subtitle?: string
  className?: string
}

/** A clickable thumbnail that opens the full-size image in the viewer. */
export function PersonnelImageThumb({
  path,
  alt,
  title,
  subtitle,
  className,
}: PersonnelImageThumbProps) {
  const url = usePersonnelImageUrl(path)
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => {
          // The thumbnail's URL may have expired; mint a fresh one for the viewer.
          void url.refetch()
          setOpen(true)
        }}
        className={cn(
          'flex items-center justify-center overflow-hidden rounded-md border border-[var(--app-border)] bg-[var(--app-bg)]',
          'transition-shadow hover:ring-2 hover:ring-brand-500/30 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none',
          className ?? 'h-16 w-16',
        )}
        aria-label={`View ${alt}`}
      >
        {url.data ? (
          <img src={url.data} alt={alt} className="h-full w-full object-cover" loading="lazy" />
        ) : url.isError ? (
          <ImageOff className="h-5 w-5 text-[var(--app-text-subtle)]" aria-hidden="true" />
        ) : (
          <Loader2 className="h-4 w-4 animate-spin text-[var(--app-text-subtle)]" aria-hidden="true" />
        )}
      </button>

      <ImageViewer
        open={open}
        onClose={() => setOpen(false)}
        src={url.data ?? null}
        alt={alt}
        title={title ?? alt}
        subtitle={subtitle}
        onRetry={() => void url.refetch()}
      />
    </>
  )
}
