import { BRAND, lsKey } from '../../brand';
import NotificationBell from './NotificationBell';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard, Receipt, BarChart3, ShieldCheck, Settings, Menu, LogOut, Moon, Sun, ChevronsLeft, UserCircle2, Database, CloudCog,
  ChevronDown, FolderCog, ArrowRightLeft, Film, Cpu, FileBarChart2, UserCog, PackageOpen, Truck, Boxes, FileSpreadsheet, KeyRound, History, Search,
  CalendarRange, BadgeCheck, NotebookPen, Radiation, Waves, Magnet, Droplets, FileStack, ClipboardCheck, Archive, BookMarked, ScrollText, Printer, Lock,
} from 'lucide-react';
import { NAV, MODULES, MORE_PAGES } from '../../modules/config';
import { useAuth } from '../../context/AuthContext';
import { useCollection } from '../../hooks/useCollection';
import { MODE } from '../../services/db';
import { initials } from '../../utils/format';

const GROUP_ICONS = { Dashboard: LayoutDashboard, Master: FolderCog, Transaction: ArrowRightLeft, Film, Instrument: Cpu, Report: FileBarChart2, Admin: UserCog };
const PAGE_ICONS = {
  dashboard: LayoutDashboard, invoices: Receipt, analytics: BarChart3, users: ShieldCheck, settings: Settings, materialInwards: PackageOpen,
  materialOutwards: Truck, filmStock: Boxes, registers: FileSpreadsheet, roles: KeyRound, auditLogs: History, switchYear: CalendarRange,
  inwardAuthorise: ClipboardCheck, worksheets: NotebookPen, rtReports: Radiation, utReports: Waves, mptReports: Magnet, lptReports: Droplets,
  filmDCs: FileStack, calibrationPending: BadgeCheck, stockReport: Archive, masterReport: BookMarked, filmLedger: ScrollText,
  printRT: Printer, printUT: Printer, printMPT: Printer, printLPT: Printer, profile: Lock,
};

function navItems(can) {
  return NAV.map((g) => ({
    group: g.group,
    icon: GROUP_ICONS[g.group],
    items: g.items.map((it) => (typeof it === 'string'
      ? { key: it, path: '/' + it, label: MODULES[it].title, icon: MODULES[it].icon, more: !!MODULES[it].more }
      : { ...it, icon: PAGE_ICONS[it.key], more: MORE_PAGES.has(it.key) }))
      .filter((it) => can(it.key, 'view')),
  })).filter((g) => g.items.length);
}
const isActive = (path, loc) => (path === '/' ? loc === '/' : loc === path || loc.startsWith(path + '/'));
const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (min-width: 961px)').matches;

function NavGroup({ g, collapsed, pathname }) {
  const active = g.items.some((it) => isActive(it.path, pathname));
  const [open, setOpen] = useState(active);
  const [pinned, setPinned] = useState(false);
  const timer = useRef();
  const [hover, setHover] = useState(false);
  useEffect(() => { if (active) setOpen(true); }, [active]);

  if (g.group === 'Dashboard') {
    const it = g.items[0];
    return (
      <NavLink to="/" end className="nav-link top" title={collapsed ? 'Dashboard' : undefined}>
        <it.icon size={19} /><span>Dashboard</span>
      </NavLink>
    );
  }
  const flyout = collapsed && canHover();
  const enter = () => {
    if (!canHover()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setHover(true); if (!flyout) setOpen(true); }, 90);
  };
  const leave = () => {
    if (!canHover()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setHover(false); if (!flyout && !pinned && !active) setOpen(false); }, 200);
  };
  const show = flyout ? hover : open;

  return (
    <div className={`nav-group2 ${active ? 'has-active' : ''} ${flyout ? 'flyout-mode' : ''}`} onMouseEnter={enter} onMouseLeave={leave}>
      <button type="button" className={`nav-link top ${show ? 'open' : ''}`} aria-expanded={show}
        onClick={() => { if (flyout) { setHover((h) => !h); return; } setPinned(!open); setOpen(!open); }} title={collapsed ? g.group : undefined}>
        <g.icon size={19} /><span>{g.group}</span><ChevronDown size={15} className="caret" />
      </button>
      <AnimatePresence initial={false}>
        {show && (
          <motion.div className={flyout ? 'submenu flyout' : 'submenu'}
            initial={flyout ? { opacity: 0, x: -8 } : { height: 0, opacity: 0 }}
            animate={flyout ? { opacity: 1, x: 0 } : { height: 'auto', opacity: 1 }}
            exit={flyout ? { opacity: 0, x: -8 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}>
            {flyout && <div className="flyout-title">{g.group}</div>}
            <div className={`submenu-inner ${g.items.length > 10 && flyout ? 'two-col' : ''}`}>
              {g.items.map((it, i) => (
                <motion.div key={it.key} className={it.more && !g.items[i - 1]?.more ? 'more-start' : ''} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.018, 0.25) }}>
                  <NavLink to={it.path} end={it.path === '/'} className={() => `sub-link ${isActive(it.path, pathname) ? 'active' : ''}`}>
                    {it.icon && <it.icon size={15} />}<span>{it.label}</span>
                  </NavLink>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Layout() {
  const { user, logout, can, fy } = useAuth();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(lsKey('collapsed')) === '1'; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const [dark, setDark] = useState(() => { try { return localStorage.getItem(lsKey('theme')) === 'dark'; } catch { return false; } });
  const [settings] = useCollection('settings');
  const company = settings.find((s) => s.id === 'company') || {};
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; try { localStorage.setItem(lsKey('theme'), dark ? 'dark' : 'light'); } catch {} }, [dark]);
  useEffect(() => { try { localStorage.setItem(lsKey('collapsed'), collapsed ? '1' : '0'); } catch {} }, [collapsed]);
  useEffect(() => { setMobileOpen(false); setMenu(false); setQ(''); }, [loc.pathname]);

  const groups = navItems(can);
  const all = groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group })));
  const current = all.filter((i) => isActive(i.path, loc.pathname)).sort((a, b) => b.path.length - a.path.length)[0];
  const matches = q ? all.filter((i) => i.label.toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <SidebarSquares />
        <div className="brand">
          {company.logo?.url ? <img src={company.logo.url} alt="" className="brand-logo" /> : <div className="brand-mark">{BRAND.mark}</div>}
          <div className="brand-text">
            <strong>{company.shortName || BRAND.shortName}</strong>
            <span>{BRAND.tagline}</span>
          </div>
          <button className="icon-btn collapse-btn" onClick={() => setCollapsed(!collapsed)} aria-label="Collapse sidebar"><ChevronsLeft size={18} /></button>
        </div>
        <nav className="nav">
          {groups.map((g) => <NavGroup key={g.group} g={g} collapsed={collapsed} pathname={loc.pathname} />)}
        </nav>
        <button className="fy-pill" onClick={() => nav('/switchYear')} title="Switch financial year">
          <CalendarRange size={15} /><span>FY {fy}</span><b>{user.username}</b>
          <span className="fy-out" role="button" tabIndex={0} title="Sign out" onClick={(e) => { e.stopPropagation(); logout(); }}><LogOut size={14} /></span>
        </button>
        <div className={`mode-pill ${MODE}`}>
          {MODE === 'firebase' ? <CloudCog size={15} /> : <Database size={15} />}
          <span>{MODE === 'firebase' ? 'Firebase connected' : 'Demo mode (browser storage)'}</span>
        </div>
      </aside>
      <AnimatePresence>
        {mobileOpen && <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />}
      </AnimatePresence>

      <div className="main">
        <header className="topbar no-print">
          <button className="icon-btn mobile-only" onClick={() => setMobileOpen(true)} aria-label="Menu"><Menu size={20} /></button>
          <div className="crumb">
            <span className="muted">{current?.group && current.group !== 'Dashboard' ? current.group : company.name || BRAND.name}</span>
            <strong>{current?.label || ''}</strong>
          </div>
          <div className="grow" />
          <div className="quick-find hide-sm">
            <Search size={15} />
            <input placeholder="Go to…  (e.g. inward)" value={q} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) nav(matches[0].path); if (e.key === 'Escape') setQ(''); }} />
            <AnimatePresence>
              {matches.length > 0 && (
                <motion.div className="dropdown qf-list" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {matches.map((m) => <button key={m.key} onClick={() => nav(m.path)}>{m.icon && <m.icon size={15} />}<span>{m.label}</span><small className="muted">{m.group}</small></button>)}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <NotificationBell />
          <button className="icon-btn" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <div className="user-menu">
            <button className="user-btn" onClick={() => setMenu(!menu)}>
              <span className="avatar">{initials(user.name || user.username)}</span>
              <span className="user-meta"><b>{user.name || user.username}</b><small>{user.role}</small></span>
            </button>
            <AnimatePresence>
              {menu && (
                <motion.div className="dropdown" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  <button onClick={() => nav('/profile')}><UserCircle2 size={16} /> My Profile</button>
                  <button onClick={logout} className="danger"><LogOut size={16} /> Sign out</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>
        <main className="content">
          <div key={loc.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

/* Decorative floating squares behind the sidebar menu (pure CSS animation, see .side-squares in global.css) */
const SQUARES = [
  { l: 8, s: 34, d: 22, w: 0 }, { l: 62, s: 18, d: 17, w: 3 }, { l: 30, s: 56, d: 28, w: 6 },
  { l: 78, s: 26, d: 20, w: 9 }, { l: 14, s: 14, d: 15, w: 12 }, { l: 46, s: 40, d: 25, w: 2 },
  { l: 70, s: 62, d: 32, w: 14 }, { l: 22, s: 22, d: 19, w: 17 }, { l: 54, s: 12, d: 14, w: 8 },
  { l: 4, s: 46, d: 27, w: 20 },
];
function SidebarSquares() {
  return (
    <div className="side-squares" aria-hidden="true">
      {SQUARES.map((q, i) => (
        <i key={i} style={{ left: `${q.l}%`, width: q.s, height: q.s, animationDuration: `${q.d}s`, animationDelay: `-${q.w}s` }} />
      ))}
    </div>
  );
}
