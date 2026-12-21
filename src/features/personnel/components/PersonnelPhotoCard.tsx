import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera, ImageOff, ImagePlus, Loader2, Trash2, UserRound } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Modal'
import { ImageViewer } from '@/components/ui/ImageViewer'
import { useToast } from '@/components/ui/Toast'
import { queryKeys } from '@/lib/queryKeys'
import { errorMessage } from '@/lib/errors'
import {
  PERSONNEL_IMAGE_TYPES,
  removePersonnelPhoto,
  uploadPersonnelPhoto,
} from '@/features/personnel/api/personnelApi'
import { usePersonnelImageUrl } from '@/features/personnel/hooks/usePersonnelImageUrl'
import { fullName } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { PersonnelRow } from '@/types/database.types'

export interface PersonnelPhotoCardProps {
  person: PersonnelRow
  /** Administrators and HR: may upload, replace or remove the photo. */
  canEdit: boolean
  className?: string
}

/** The person's 2x2 ID photo, with upload / replace / remove for admins and HR. */
export function PersonnelPhotoCard({ person, canEdit, className }: PersonnelPhotoCardProps) {
  const toast = useToast()
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)

  const name = fullName(person)
  const url = usePersonnelImageUrl(person.photo_path)

  function refresh() {
    void qc.invalidateQueries({ queryKey: queryKeys.personnel.detail(person.id) })
    void qc.invalidateQueries({ queryKey: queryKeys.personnel.lists() })
  }

  const upload = useMutation({
    mutationFn: (file: File) => uploadPersonnelPhoto(person.id, file),
    onSuccess: () => {
      toast.success('Photo saved')
      refresh()
    },
    onError: (error) => toast.error('Could not upload the photo', errorMessage(error)),
  })

  const remove = useMutation({
    mutationFn: () => removePersonnelPhoto(person.id),
    onSuccess: () => {
      toast.success('Photo removed')
      setConfirmRemove(false)
      refresh()
    },
    onError: (error) => toast.error('Could not remove the photo', errorMessage(error)),
  })

  const hasPhoto = Boolean(person.photo_path)

  return (
    <Card padded={false} className={className}>
      <CardHeader title="2x2 photo" icon={<Camera className="h-4 w-4" aria-hidden="true" />} />
      <div className="flex flex-col items-center gap-3 p-5">
        <button
          type="button"
          disabled={!url.data}
          onClick={() => {
            void url.refetch()
            setViewerOpen(true)
          }}
          aria-label={hasPhoto ? `View 2x2 photo of ${name}` : 'No photo on file'}
          className={cn(
            // 2 × 2 in.: a square, sized like the printed photo on screen.
            'relative flex aspect-square w-48 items-center justify-center overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)]',
            url.data &&
              'cursor-zoom-in transition-shadow hover:ring-2 hover:ring-brand-500/30 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none',
          )}
        >
          {!hasPhoto ? (
            <span className="flex flex-col items-center gap-2 text-[var(--app-text-subtle)]">
              <UserRound className="h-14 w-14" aria-hidden="true" />
              <span className="text-xs">No photo on file</span>
            </span>
          ) : url.data ? (
            <img src={url.data} alt={`2x2 photo of ${name}`} className="h-full w-full object-cover" />
          ) : url.isError ? (
            <span className="flex flex-col items-center gap-2 text-[var(--app-text-subtle)]">
              <ImageOff className="h-8 w-8" aria-hidden="true" />
              <span className="text-xs">Could not load the photo</span>
            </span>
          ) : (
            <Loader2 className="h-6 w-6 animate-spin text-[var(--app-text-subtle)]" aria-hidden="true" />
          )}
          {upload.isPending && (
            <span className="absolute inset-0 flex items-center justify-center bg-[var(--app-surface)]/70">
              <Loader2 className="h-6 w-6 animate-spin text-brand-500" aria-hidden="true" />
            </span>
          )}
        </button>

        {canEdit && (
          <>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<ImagePlus className="h-4 w-4" />}
                onClick={() => inputRef.current?.click()}
                isLoading={upload.isPending}
              >
                {hasPhoto ? 'Change photo' : 'Upload photo'}
              </Button>
              {hasPhoto && (
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Trash2 className="h-4 w-4" />}
                  onClick={() => setConfirmRemove(true)}
                  disabled={upload.isPending}
                >
                  Remove
                </Button>
              )}
            </div>
            <p className="text-center text-xs text-[var(--app-text-subtle)]">
              JPG, PNG or WebP, up to 5 MB.
            </p>
            <input
              ref={inputRef}
              type="file"
              accept={PERSONNEL_IMAGE_TYPES.join(',')}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                // Reset so choosing the same file again still fires onChange.
                e.target.value = ''
                if (file) upload.mutate(file)
              }}
            />
          </>
        )}
      </div>

      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        src={url.data ?? null}
        alt={`2x2 photo of ${name}`}
        title="2x2 photo"
        subtitle={`${name} · ${person.employee_no}`}
        onRetry={() => void url.refetch()}
      />

      <ConfirmDialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => remove.mutate()}
        title="Remove photo?"
        message={`The 2x2 photo will no longer be shown on ${name}'s record. You can upload a new one at any time.`}
        confirmLabel="Remove photo"
        tone="danger"
        isLoading={remove.isPending}
      />
    </Card>
  )
}
