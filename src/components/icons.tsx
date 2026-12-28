import type { ReactNode } from 'react'

// 16px stroke icons, square caps to match the hardware look.
function make(body: ReactNode) {
  return function Icon({ className = 'h-4 w-4' }: { className?: string }) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
        {body}
      </svg>
    )
  }
}

export const IconUndo = make(<path d="M5 3 2.5 5.5 5 8M2.5 5.5H9a4 4 0 010 8H6" />)
export const IconRedo = make(<path d="M11 3l2.5 2.5L11 8M13.5 5.5H7a4 4 0 000 8h3" />)
export const IconSplit = make(
  <>
    <path d="M8 1.5v13" />
    <path d="M2.5 4.5H6.5v7H2.5zM9.5 4.5h4v7h-4z" />
  </>,
)
export const IconTrash = make(<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M7 7v4M9 7v4" />)
export const IconCopy = make(
  <>
    <rect x="5.5" y="5.5" width="8" height="8" />
    <path d="M10.5 5.5v-3h-8v8h3" />
  </>,
)
export const IconMagnet = make(<path d="M3 3v5a5 5 0 0010 0V3h-3v5a2 2 0 01-4 0V3zM3 5.5h3M10 5.5h3" />)
export const IconPlus = make(<path d="M8 3v10M3 8h10" />)
export const IconMinus = make(<path d="M3 8h10" />)
export const IconClose = make(<path d="M4 4l8 8M12 4l-8 8" />)
export const IconPlay = make(<path d="M5 3l8 5-8 5z" fill="currentColor" stroke="none" />)
export const IconPause = make(<path d="M4.5 3h2.5v10H4.5zM9 3h2.5v10H9z" fill="currentColor" stroke="none" />)
export const IconStepBack = make(
  <>
    <path d="M3.5 3v10" />
    <path d="M13 3L6.5 8 13 13z" fill="currentColor" stroke="none" />
  </>,
)
export const IconStepFwd = make(
  <>
    <path d="M12.5 3v10" />
    <path d="M3 3l6.5 5L3 13z" fill="currentColor" stroke="none" />
  </>,
)
export const IconLoop = make(<path d="M3 7V6a2 2 0 012-2h7M10 2l2 2-2 2M13 9v1a2 2 0 01-2 2H4M6 14l-2-2 2-2" />)
export const IconCompare = make(
  <>
    <rect x="2" y="3" width="12" height="10" />
    <path d="M8 3v10" />
    <path d="M2.6 3.6h5v8.8h-5z" fill="currentColor" stroke="none" opacity="0.35" />
  </>,
)
export const IconVolume = make(
  <>
    <path d="M2.5 6.5h2.5l3.5-3v9L5 9.5H2.5z" />
    <path d="M11 5.5a3.5 3.5 0 010 5M12.8 3.8a6 6 0 010 8.4" />
  </>,
)
export const IconMute = make(
  <>
    <path d="M2.5 6.5h2.5l3.5-3v9L5 9.5H2.5z" />
    <path d="M11 6l3.5 4M14.5 6L11 10" />
  </>,
)
export const IconExport = make(<path d="M8 10V2M4.5 5.5L8 2l3.5 3.5M3 13h10" />)
export const IconImport = make(<path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M3 13h10" />)
export const IconCamera = make(
  <>
    <path d="M2 5h2.5l1-1.5h5L11.5 5H14v8H2z" />
    <circle cx="8" cy="9" r="2.3" />
  </>,
)
export const IconPanel = make(
  <>
    <rect x="2" y="3" width="12" height="10" />
    <path d="M10 3v10" />
  </>,
)
export const IconHelp = make(
  <>
    <circle cx="8" cy="8" r="6" />
    <path d="M6.3 6.2a1.8 1.8 0 113 1.3c-.7.5-1.3.9-1.3 1.8M8 11.3v.2" />
  </>,
)
export const IconSearch = make(
  <>
    <circle cx="7" cy="7" r="4" />
    <path d="M10 10l3.5 3.5" />
  </>,
)
export const IconChevLeft = make(<path d="M10 3L5 8l5 5" />)
export const IconChevRight = make(<path d="M6 3l5 5-5 5" />)
export const IconFilm = make(
  <>
    <rect x="2" y="3" width="12" height="10" />
    <path d="M5 3v10M11 3v10M2 6h3M2 10h3M11 6h3M11 10h3" />
  </>,
)
export const IconLooks = make(
  <>
    <circle cx="6.5" cy="7" r="3.5" />
    <circle cx="10" cy="9.5" r="3.5" />
  </>,
)
export const IconFx = make(<path d="M8 1.5l1.5 4.2L13.8 7l-4.3 1.4L8 12.8 6.5 8.4 2.2 7l4.3-1.3z" />)
export const IconText = make(<path d="M3 3.5h10M8 3.5v9.5M5.5 13h5" />)
export const IconSliders = make(
  <>
    <path d="M2 4.5h12M2 8h12M2 11.5h12" />
    <path d="M4.5 3H7v3H4.5zM9.5 6.5H12v3H9.5zM6 10h2.5v3H6z" fill="currentColor" stroke="none" />
  </>,
)
