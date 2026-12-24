import type { ReactElement, ReactNode } from 'react'
import { Check, Loader2, X } from 'lucide-react'

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }): ReactElement {
  return <button role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />
}

export function Row({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children?: ReactNode }): ReactElement {
  return (
    <div className="row">
      <div className="grow">
        <div>{title}</div>
        {hint && <div className="hint">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }): ReactElement {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function CheckMark({ state }: { state: 'ok' | 'bad' | 'wait' }): ReactElement {
  return (
    <span className={`check ${state}`}>
      {state === 'ok' ? <Check size={13} strokeWidth={3} /> : state === 'bad' ? <X size={13} strokeWidth={3} /> : <Loader2 size={12} strokeWidth={3} className="spin" />}
    </span>
  )
}
