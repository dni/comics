import { createSignal, type ParentComponent } from 'solid-js'
import { useAuth } from '../auth/authContext'

const AppShell: ParentComponent = (props) => {
  const auth = useAuth()
  const [menuOpen, setMenuOpen] = createSignal(false)

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <div>
      <div class="topbar">
        <a href="/" class="topbar-brand">
          Library
        </a>
        <div class="topbar-spacer" />
        <nav class={["topbar-links", { open: menuOpen() }]}>
          <a href="/failed" onClick={closeMenu}>
            Failed imports
          </a>
          <a href="/api/export/csv" target="_self" onClick={closeMenu}>
            Export CSV
          </a>
          <a href="/api/export/backup" target="_self" onClick={closeMenu}>
            Download backup
          </a>
          <a href="/for-sale" target="_blank" onClick={closeMenu}>
            Public for-sale page
          </a>
          <button
            type="button"
            class="secondary"
            onClick={() => {
              closeMenu()
              auth.logout()
            }}
          >
            Log out
          </button>
        </nav>
        <button
          type="button"
          class="topbar-burger"
          aria-label="Toggle menu"
          aria-expanded={menuOpen() ? 'true' : 'false'}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
      {props.children}
    </div>
  )
}

export default AppShell
