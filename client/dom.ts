// Required elements are defined in src/index.md. Fail at the missing selector.
export function element<T extends HTMLElement = HTMLElement>(selector: string) {
  const found = document.querySelector<T>(selector)
  if (!found) throw new Error(`Missing game element: ${selector}`)
  return found
}

export function byId(id: string) {
  const found = document.getElementById(id)
  if (!found) throw new Error(`Missing game element: #${id}`)
  return found
}
export const modal = element<HTMLDialogElement>('#modal')
