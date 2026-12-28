/** The same rules the API enforces (auth.validator.ts). */
export const PASSWORD_RULES: { label: string; test: (value: string) => boolean }[] = [
  { label: '8 characters', test: (v) => v.length >= 8 },
  { label: 'Upper case', test: (v) => /[A-Z]/.test(v) },
  { label: 'Lower case', test: (v) => /[a-z]/.test(v) },
  { label: 'Number', test: (v) => /[0-9]/.test(v) },
]
