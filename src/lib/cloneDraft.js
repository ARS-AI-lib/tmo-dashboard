// structuredClone keeps NaN (a typed-but-invalid number) and Dates; `undefined` is stripped only at save time.
export const cloneDraft = (v) => structuredClone(v ?? null)
