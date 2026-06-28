import { useEffect, useRef, useState } from 'react'
import type { CheckItem, ValidationResult } from '../lib/validateTemplate'

type CopyStatus = 'idle' | 'copied' | 'failed'

export function TemplateOutput({
  template,
  validation,
}: {
  template: string
  validation: ValidationResult
}) {
  const [status, setStatus] = useState<CopyStatus>('idle')
  const [showChecks, setShowChecks] = useState(false)
  const preRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    if (status === 'idle') return
    const t = setTimeout(() => setStatus('idle'), status === 'copied' ? 2000 : 4000)
    return () => clearTimeout(t)
  }, [status])

  const legacyCopy = (text: string): boolean => {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }

  /** Last resort: select the visible prompt so the user can hit Ctrl/⌘-C themselves. */
  const selectPromptText = () => {
    const el = preRef.current
    if (!el) return
    const range = document.createRange()
    range.selectNodeContents(el)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
  }

  const copy = async () => {
    // Prefer the async Clipboard API, but fall back to execCommand if it
    // rejects (e.g. blocked by permissions policy inside an iframe) or is absent.
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(template)
        setStatus('copied')
        return
      } catch {
        // fall through to legacy path
      }
    }
    if (legacyCopy(template)) {
      setStatus('copied')
      return
    }
    // Both programmatic paths blocked — give the user a manual route.
    selectPromptText()
    setStatus('failed')
  }

  const lineCount = template.split('\n').length
  const charCount = template.length

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-800 bg-slate-900/60 shadow-sm">
      <header className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-200">
            Generated prompt
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {status === 'failed' ? (
              <span className="text-amber-400">Couldn’t auto-copy — text selected, press Ctrl/⌘-C</span>
            ) : (
              <>
                {lineCount} lines · {charCount} chars · updates live
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={copy}
          className={
            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ' +
            (status === 'copied'
              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
              : status === 'failed'
                ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                : 'border-brand-500 bg-brand-500/15 text-brand-200 hover:bg-brand-500/25')
          }
        >
          {status === 'copied' ? (
            <>
              <CheckIcon /> Copied!
            </>
          ) : status === 'failed' ? (
            <>
              <CopyIcon /> Press Ctrl/⌘-C
            </>
          ) : (
            <>
              <CopyIcon /> Copy
            </>
          )}
        </button>
      </header>

      <ReadinessBar
        validation={validation}
        open={showChecks}
        onToggle={() => setShowChecks((v) => !v)}
      />

      <pre
        ref={preRef}
        className="scrollbar-slim flex-1 overflow-auto whitespace-pre-wrap break-words px-5 py-4 font-mono text-[13px] leading-relaxed text-slate-200"
      >
        {template}
      </pre>
    </div>
  )
}

function ReadinessBar({
  validation,
  open,
  onToggle,
}: {
  validation: ValidationResult
  open: boolean
  onToggle: () => void
}) {
  const { errors, warnings, ready } = validation

  const summary = errors
    ? `${errors} item${errors === 1 ? '' : 's'} need${errors === 1 ? 's' : ''} attention`
    : warnings
      ? `Ready — ${warnings} suggestion${warnings === 1 ? '' : 's'}`
      : 'Ready to deploy'

  const tone = errors
    ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
    : warnings
      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'

  return (
    <div className="border-b border-slate-800">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 border-l-2 px-5 py-2.5 text-left text-xs font-medium transition hover:brightness-110 ${tone}`}
      >
        <span className="flex items-center gap-2">
          {ready && !warnings ? <CheckIcon /> : errors ? <AlertIcon /> : <InfoIcon />}
          {summary}
        </span>
        <span className="flex items-center gap-2 text-[11px] opacity-80">
          {open ? 'Hide' : 'Review'}
          <Caret open={open} />
        </span>
      </button>

      {open && (
        <ul className="max-h-56 space-y-1.5 overflow-auto border-t border-slate-800 bg-slate-950/40 px-5 py-3 text-xs">
          {validation.items.map((item, i) => (
            <CheckRow key={i} item={item} />
          ))}
        </ul>
      )}
    </div>
  )
}

function CheckRow({ item }: { item: CheckItem }) {
  const color =
    item.severity === 'error'
      ? 'text-rose-400'
      : item.severity === 'warning'
        ? 'text-amber-400'
        : 'text-emerald-400'
  return (
    <li className="flex items-start gap-2 text-slate-300">
      <span className={`mt-px shrink-0 ${color}`}>
        {item.severity === 'error' ? <AlertIcon /> : item.severity === 'warning' ? <InfoIcon /> : <CheckIcon />}
      </span>
      <span>{item.label}</span>
    </li>
  )
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

function AlertIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  )
}

function InfoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  )
}

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      className={`transition-transform ${open ? 'rotate-180' : ''}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}
