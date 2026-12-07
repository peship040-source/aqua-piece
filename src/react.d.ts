// The app's local React type surface.
declare module 'react' {
  export function useState<T>(initial: T | (() => T)): [T, (value: T | ((previous: T) => T)) => void]
  export function useEffect(effect: () => void | (() => void), dependencies: readonly unknown[]): void
  export function useLayoutEffect(effect: () => void | (() => void), dependencies: readonly unknown[]): void
  export function useRef<T>(initial: T): { current: T }
  export function useRef<T>(initial: T | null): { current: T | null }
}

declare module 'react-dom/client' {
  export function createRoot(container: Element): { render(element: import('react/jsx-runtime').JSX.Element): void }
}

declare module 'react/jsx-runtime' {
  export namespace JSX {
    interface Element {}
    interface ElementChildrenAttribute { children: unknown }
    interface IntrinsicAttributes { key?: string | number }
    interface Attributes extends IntrinsicAttributes {
      children?: unknown
      className?: string
      id?: string
      role?: string
      style?: Record<string, string | number>
      'aria-label'?: string
      'aria-labelledby'?: string
      'aria-hidden'?: boolean | 'true' | 'false'
      'aria-busy'?: boolean
      'aria-controls'?: string
      'aria-expanded'?: boolean
      'aria-live'?: 'polite'
      'aria-pressed'?: boolean
      'aria-valuenow'?: number
      'aria-valuemax'?: number
    }
    interface SvgPaint extends Attributes {
      fill?: string
      stroke?: string
      strokeWidth?: string
      strokeLinecap?: 'round'
      strokeLinejoin?: 'round'
    }
    interface IntrinsicElements {
      main: Attributes
      header: Attributes & { inert?: boolean }
      h1: Attributes
      h2: Attributes
      p: Attributes
      dl: Attributes
      dt: Attributes
      dd: Attributes
      div: Attributes & { ref?: { current: HTMLDivElement | null } }
      canvas: Attributes & { ref: { current: HTMLCanvasElement | null } }
      span: Attributes
      strong: Attributes
      small: Attributes
      i: Attributes
      section: Attributes
      svg: Attributes & { viewBox: string; width: number; height: number }
      title: Attributes
      path: SvgPaint & { d: string }
      circle: SvgPaint & { cx: string; cy: string; r: string }
      ellipse: SvgPaint & { cx: string; cy: string; rx: string; ry: string }
    dialog: Attributes & { ref: { current: HTMLDialogElement | null }; onCancel?: (event: Event) => void }
    img: Attributes & { src: string; alt: string }
      footer: Attributes
      button: Attributes & {
        type: 'button'
        onClick: () => void
        ref?: (element: HTMLButtonElement | null) => void
        disabled?: boolean
      }
    }
  }
}
