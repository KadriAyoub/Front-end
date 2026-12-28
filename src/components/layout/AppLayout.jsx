import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, Menu, X, HardDrive } from 'lucide-react'
import { BrandMark } from '../common/Brand'
import { navigation, settingsNavigation } from './navigation'
import styles from './Layout.module.css'
import { useWorkspace } from '../../services/storage/useWorkspace'

function NavigationLink({ item, onNavigate }) {
  const Icon = item.icon
  return <NavLink to={item.path} end={item.path === '/'} onClick={onNavigate}
    className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
    <Icon size={20} strokeWidth={1.8} aria-hidden="true" /><span>{item.label}</span>
  </NavLink>
}

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const sidebar = useRef(null)
  const closeButton = useRef(null)
  const menuButton = useRef(null)
  useEffect(() => {
    if (!menuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton.current?.focus()
    const media = window.matchMedia('(max-width: 800px)')
    function resize() { if (!media.matches) setMenuOpen(false) }
    function keydown(event) {
      if (event.key === 'Escape') { event.preventDefault(); setMenuOpen(false) }
      if (event.key !== 'Tab') return
      const items = sidebar.current?.querySelectorAll('a[href], button:not([disabled])')
      if (!items?.length) return
      const first = items[0], last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keydown)
    media.addEventListener('change', resize)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', keydown)
      media.removeEventListener('change', resize)
      if (media.matches) menuButton.current?.focus()
    }
  }, [menuOpen])
  const { settings } = useWorkspace()
  const [today] = useState(() => new Date())
  const { pathname } = useLocation()
  const current = pathname.startsWith('/review/') ? 'Game Review' : pathname === '/games' ? 'Game history' : pathname === '/import' ? 'Import Game' : [...navigation, settingsNavigation].find(item => item.path === pathname || (item.path !== '/' && pathname.startsWith(item.path + '/')))?.label ?? 'Page'
  const date = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(today)
  const isReview = pathname.startsWith('/review/')
  return <div className={`${styles.shell} ${isReview ? styles.reviewShell : ''}`} data-density={settings.compact ? 'compact' : 'comfortable'}>
    {menuOpen && <button className={styles.backdrop} aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <aside ref={sidebar} id="workspace-navigation" role={menuOpen ? 'dialog' : undefined} aria-modal={menuOpen || undefined} aria-label={menuOpen ? 'Workspace navigation' : undefined} className={`${styles.sidebar} ${menuOpen ? styles.open : ''}`}>
      <div className={styles.brand}>
        <BrandMark size={44} />
        <div><strong>Chess Academy</strong><small>Learning studio</small></div>
        <button ref={closeButton} className={styles.close} onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={20} /></button>
      </div>
      <div className={styles.navLabel}>Workspace</div>
      <nav aria-label="Main navigation" className={styles.nav}>
        {navigation.map(item => <NavigationLink key={item.path} item={item} onNavigate={() => setMenuOpen(false)} />)}
      </nav>
      <div className={styles.sidebarBottom}>
        <NavigationLink item={settingsNavigation} onNavigate={() => setMenuOpen(false)} />
        <div className={styles.profile}>
          <div className={styles.avatar}><HardDrive size={19} /></div>
          <div><strong>Personal workspace</strong><small>Local profile</small></div>
        </div>
      </div>
    </aside>
    <div className={`${styles.main} ${isReview ? styles.reviewMain : ''}`}>
      {!isReview && <header className={styles.topbar}>
        <div className={styles.breadcrumb}>
          <button ref={menuButton} aria-expanded={menuOpen} aria-controls="workspace-navigation" className={styles.menu} onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={22} /></button>
          <span>Workspace</span><span className={styles.slash}>/</span><strong>{current}</strong>
        </div>
        <div className={styles.date}><CalendarDays size={16} /><span>{date}</span></div>
      </header>}
      <main className={`${styles.content} ${isReview ? styles.reviewContent : ''}`}><Outlet /></main>
    </div>
  </div>
}
