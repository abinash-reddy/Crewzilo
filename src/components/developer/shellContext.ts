import { createContext, useContext } from 'react'

/** True when a page renders inside the persistent app shell route. */
export const ShellContext = createContext(false)

export function useInsideShell(): boolean {
  return useContext(ShellContext)
}
