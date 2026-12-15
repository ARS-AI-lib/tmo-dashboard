import { useEffect, useState } from 'react'
import { parseIntOrNull, parseNumOrNull } from '../../lib/validators.js'

const cx = (...a) => a.filter(Boolean).join(' ')

export function TextInput({ value, onChange, invalid, className, ...rest }) {
  return (
    <input
      type="text"
      className={cx('tmo-in', invalid && 'bad', className)}
      aria-invalid={invalid || undefined}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  )
}

// Multi-line text (descriptions, notes): grows by dragging, keeps line breaks.
export function TextArea({ value, onChange, invalid, className, rows = 3, ...rest }) {
  return (
    <textarea
      className={cx('tmo-in', 'tmo-ta', invalid && 'bad', className)}
      aria-invalid={invalid || undefined}
      rows={rows}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  )
}

// Empty text -> null (never 0). Non-numeric text -> NaN so validators flag it.
export function NumberInput({ value, onChange, invalid, integer = true, className, ...rest }) {
  const parse = integer ? parseIntOrNull : parseNumOrNull
  const fmt = (v) => (v == null || (typeof v === 'number' && Number.isNaN(v)) ? '' : String(v))
  const [text, setText] = useState(fmt(value))
  useEffect(() => {
    const cur = parse(text)
    const same = Object.is(cur, value) || (cur === null && value === undefined)
    if (!same) setText(fmt(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <input
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      className={cx('tmo-in n', invalid && 'bad', className)}
      aria-invalid={invalid || undefined}
      value={text}
      onChange={(e) => { setText(e.target.value); onChange(parse(e.target.value)) }}
      {...rest}
    />
  )
}

// options: string[] or [{value,label}]
export function Select({ value, onChange, options, invalid, placeholder, className, ...rest }) {
  const opts = options.map((o) => (typeof o === 'object' ? o : { value: o, label: o }))
  return (
    <select
      className={cx('tmo-in', invalid && 'bad', className)}
      aria-invalid={invalid || undefined}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    >
      {placeholder != null && <option value="">{placeholder}</option>}
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}
