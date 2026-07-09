import { NavLink } from 'react-router-dom';
import { IcHome, IcClean, IcGallery, IcAlbums, IcUser } from '../lib/icons';

const TABS = [
  { to: '/', label: 'Today', Icon: IcHome, end: true },
  { to: '/clean', label: 'Clean', Icon: IcClean, end: false },
  { to: '/gallery', label: 'Gallery', Icon: IcGallery, end: false },
  { to: '/albums', label: 'Albums', Icon: IcAlbums, end: false },
  { to: '/you', label: 'You', Icon: IcUser, end: false },
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Primary">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => 'tab' + (isActive ? ' on' : '')}>
          <span className="ti"><t.Icon size={24} /></span>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
