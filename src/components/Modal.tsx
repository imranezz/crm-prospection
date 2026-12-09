import clsx from 'clsx'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * Modale basée sur <dialog> natif : focus piégé, Échap pour fermer, clic sur le fond pour fermer.
 * Le contenu n'est monté que lorsque la modale est ouverte (état remis à zéro à chaque ouverture).
 */
export function Modal({
  open,
  onClose,
  label,
  variant = 'modal',
  className,
  children,
}: {
  open: boolean
  onClose: () => void
  label: string
  variant?: 'modal' | 'sheet' | 'palette'
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // showModal() donne le focus au premier élément focusable (souvent « Fermer ») :
      // on le redonne au champ marqué data-autofocus.
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    } else if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={clsx(
        variant,
        'bg-white p-0 text-zinc-900 outline-none',
        variant === 'modal' &&
          'm-auto w-[min(480px,calc(100vw-1.5rem))] rounded-2xl shadow-2xl ring-1 ring-zinc-900/10',
        variant === 'sheet' &&
          'my-0 mr-0 ml-auto h-dvh max-h-dvh w-[min(560px,100vw)] max-w-none shadow-2xl ring-1 ring-zinc-900/10',
        variant === 'palette' &&
          'mx-auto mb-auto w-[min(580px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl shadow-2xl ring-1 ring-zinc-900/10',
        className,
      )}
    >
      {open && children}
    </dialog>
  )
}
