export const TABS = { reveal: 'The Reveal', race: 'The Race', voyager: 'Voyager 1' } as const
export type Tab = keyof typeof TABS

export interface Page {
  panels: Record<Tab, HTMLElement>
  /** Show a tab's panel and mark its button. */
  select(tab: Tab): void
  setCaption(text: string): void
  /** Where the data on screen comes from. */
  setBadge(text: string): void
}

/** The parts every tab shares: title, tabs, badge, caption and an empty panel per tab. */
export function mountPage(root: HTMLElement, onTab: (tab: Tab) => void): Page {
  root.innerHTML = `
    <header>
      <h1>Cyclostar</h1>
      <nav aria-label="Views"></nav>
    </header>
    <span class="badge"></span>
    <p class="caption"></p>`
  const nav = root.querySelector('nav')!
  const caption = root.querySelector('.caption')!
  const badge = root.querySelector('.badge')!
  const panels = {} as Record<Tab, HTMLElement>
  const buttons = {} as Record<Tab, HTMLButtonElement>
  for (const tab of Object.keys(TABS) as Tab[]) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = TABS[tab]
    button.addEventListener('click', () => onTab(tab))
    nav.append(button)
    buttons[tab] = button
    const panel = document.createElement('section')
    panel.className = 'panel'
    panel.setAttribute('aria-label', TABS[tab])
    root.append(panel)
    panels[tab] = panel
  }
  return {
    panels,
    select(selected) {
      for (const tab of Object.keys(TABS) as Tab[]) {
        panels[tab].hidden = tab !== selected
        if (tab === selected) buttons[tab].setAttribute('aria-current', 'page')
        else buttons[tab].removeAttribute('aria-current')
      }
    },
    setCaption(text) {
      caption.textContent = text
    },
    setBadge(text) {
      badge.textContent = text
    },
  }
}

export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000
}
