import type { ReactNode, SelectHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from 'react'

export function Card({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm">
      <header className="mb-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-200">{title}</h2>
        {description && <p className="mt-1 text-xs text-slate-400">{description}</p>}
      </header>
      {children}
    </section>
  )
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  )
}

const baseInput =
  'w-full rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 ' +
  'placeholder:text-slate-600 outline-none transition focus:border-brand-500 ' +
  'focus:ring-2 focus:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-40'

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${baseInput} ${props.className ?? ''}`} />
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`${baseInput} resize-y font-mono leading-relaxed ${props.className ?? ''}`}
    />
  )
}

/**
 * Combobox: a dropdown of common suggestions backed by a native <datalist>,
 * while still allowing the user to type any custom value. Used for fields that
 * are auto-filled and overridable (region, build command, port).
 */
export type ComboOption = string | { value: string; label?: string }

export function Combo({
  options,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { options: ComboOption[] }) {
  const listId = id ? `${id}-options` : undefined
  return (
    <div className="relative">
      <input
        {...props}
        id={id}
        list={listId}
        autoComplete="off"
        className={`${baseInput} pr-8 ${props.className ?? ''}`}
      />
      <Chevron />
      {listId && (
        <datalist id={listId}>
          {options.map((o) => {
            const value = typeof o === 'string' ? o : o.value
            const label = typeof o === 'string' ? undefined : o.label
            return <option key={value} value={value} label={label} />
          })}
        </datalist>
      )}
    </div>
  )
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...props} className={`${baseInput} appearance-none pr-8 ${props.className ?? ''}`}>
        {props.children}
      </select>
      <Chevron />
    </div>
  )
}

export function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        'rounded-full border px-3.5 py-1.5 text-xs font-medium transition ' +
        (active
          ? 'border-brand-500 bg-brand-500/15 text-brand-200 shadow-[0_0_0_1px_rgba(52,120,246,0.4)]'
          : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600 hover:text-slate-200')
      }
    >
      {children}
    </button>
  )
}
