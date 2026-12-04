import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, Flower2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/Button';
import { NotificationBell } from '@/components/NotificationBell';
import { useAuth } from '@/hooks/useAuth';
import { roleHome } from '@/lib/roles';

export function PublicLayout() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    toast.success('You have been logged out.');
    navigate('/', { replace: true });
  }

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bookora-header">
        <div className="bookora-header-inner">
          <Link to="/" className="bookora-brand" onClick={closeMenu}>
            <span className="bookora-brand-mark"><Flower2 size={30} /></span>
            <span><b>Bookora</b><small>Beauty. Booked. Easy.</small></span>
          </Link>
          <button className="bookora-mobile-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X /> : <Menu />}
          </button>
          <nav className={`bookora-nav ${menuOpen ? 'is-open' : ''}`}>
            <Link to="/" onClick={closeMenu}>Home</Link>
            <Link to="/services" onClick={closeMenu}>Services</Link>
            <a href="/#how-it-works" onClick={closeMenu}>How It Works</a>
            <a href="/#contact" onClick={closeMenu}>Contact</a>
          </nav>
          {!isLoading && (
            <div className="bookora-auth-actions">
              {user ? (
                <>
                  <NotificationBell />
                  <Link to={roleHome[user.role]} className="bookora-login-link">Dashboard</Link>
                  <Button variant="secondary" onClick={() => void handleLogout()}>Log out</Button>
                </>
              ) : (
                <>
                  <Link to="/login" className="bookora-login-link">Log in</Link>
                  <Link to="/register" className="bookora-register-link">Register</Link>
                </>
              )}
            </div>
          )}
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="bookora-footer" id="contact">
        <div className="bookora-footer-main">
          <Link to="/" className="bookora-brand footer-brand"><span className="bookora-brand-mark"><Flower2 size={28} /></span><span><b>Bookora</b><small>Beauty. Booked. Easy.</small></span></Link>
          <p>Discover trusted beauty and grooming professionals, explore their work and book your next appointment with confidence.</p>
          <div><Link to="/services">Explore services</Link><Link to="/register?role=business">List your business</Link><Link to="/login">Sign in</Link></div>
        </div>
        <div className="bookora-footer-bottom">© {new Date().getFullYear()} Bookora. Beauty and grooming, beautifully booked.</div>
      </footer>
    </div>
  );
}
