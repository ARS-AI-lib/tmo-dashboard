import { useId } from 'react'

// label + control + inline error. `children` may be a render prop receiving {id, invalid}.
export default function Field({ label, error, hint, children, className = '' }) {
  const id = useId()
  const invalid = !!error
  return (
    <div className={`tmo-fld ${className}`.trim()}>
      {label && <label className="tmo-fl" htmlFor={id}>{label}</label>}
      {typeof children === 'function' ? children({ id, invalid }) : children}
      {hint && !error && <span className="tmo-fhint">{hint}</span>}
      {error && <span className="tmo-ferr" role="alert">{error}</span>}
    </div>
  )
}
