import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, CalendarCheck, CheckCircle2, ChevronRight, Clock3,
  Heart, MapPin, ShieldCheck, Sparkles, Star, Zap,
} from 'lucide-react';
import { CategoryIcon } from '@/components/CategoryIcon';
import { QuickSearch } from '@/features/search/QuickSearch';
import { useCatalog } from '@/hooks/useCatalog';

const categoryVisuals: Record<string, string> = {
  'nail-techs': '/images/nail-techs.jpg',

  'hair-stylists': '/images/hair-stylists.jpg',

  'lash-artists': '/images/lash-artist.jpg',

  'makeup-artists': '/images/makeup-artists.jpg',

  'braiders': '/images/braiders.jpg',

  'spa-wellness': '/images/spa-wellness.jpg',
};


const allowedSlugs = Object.keys(categoryVisuals);
const fallbackCategories = [
  ['nail-techs', 'Nail Technicians', 'Manicures, pedicures and beautiful nail art.', 'Sparkles'],
  ['hair-stylists', 'Hair Stylists', 'Styling, treatments and healthy hair care.', 'Scissors'],
  ['lash-artists', 'Lash Technicians', 'Classic, hybrid and volume lash sets.', 'Eye'],
  ['makeup-artists', 'Makeup Artists', 'Soft glam, bridal and event makeup.', 'Palette'],
  ['braiders', 'Braiders', 'Braids, twists, cornrows and protective styles.', 'Waves'],
  ['wig-specialists', 'Wig Specialists', 'Wig installation, revamping and styling.', 'Crown'],
  ['spa-wellness', 'Facials & Massage', 'Facials, full-body massage and relaxing foot massage.', 'Heart'],
] as const;

const popular = [
  { title: 'Nail Art & Care', price: 'From ₦15,000', rating: '4.9', image: categoryVisuals['nail-techs'], slug: 'nail-techs' },
  { title: 'Hair Styling', price: 'From ₦20,000', rating: '4.8', image: categoryVisuals['hair-stylists'], slug: 'hair-stylists' },
  { title: 'Makeup Services', price: 'From ₦25,000', rating: '4.9', image: categoryVisuals['makeup-artists'], slug: 'makeup-artists' },
  { title: 'Lash Services', price: 'From ₦18,000', rating: '4.9', image: categoryVisuals['lash-artists'], slug: 'lash-artists' },
  { title: 'Braiding', price: 'From ₦15,000', rating: '4.9', image: categoryVisuals.braiders, slug: 'braiders' },
  { title: 'Facials & Massage', price: 'From ₦18,000', rating: '4.9', image: categoryVisuals['spa-wellness'], slug: 'spa-wellness' },
];

export function HomePage() {
  const { data } = useCatalog();
  const categories = useMemo(() => {
    const live = (data ?? []).filter((item) => allowedSlugs.includes(item.slug));
    if (live.length) return live;
    return fallbackCategories.map(([slug, name, description, icon]) => ({
      id: 0, slug, name, description, icon, services: [],
    }));
  }, [data]);

  return (
    <div className="bookora-home">
      <section className="bookora-hero">
        <div className="bookora-hero-glow" />
        <div className="bookora-hero-inner">
          <div className="bookora-hero-copy">
            <span className="bookora-eyebrow"><Sparkles size={15} /> YOUR BEAUTY & GROOMING HUB</span>
            <h1>Your Beauty &<br />Grooming Needs,<br /><em>One Platform.</em></h1>
            <p>Book trusted professionals for all your beauty and personal care services — anytime, anywhere.</p>
            <div className="bookora-hero-actions">
              <Link to="/services" className="bookora-primary-btn">Explore Services <ArrowRight size={17} /></Link>
            </div>
            <div className="bookora-search-panel"><QuickSearch /></div>
            <div className="bookora-hero-proof">
              <span><CheckCircle2 size={16} /> Vetted professionals</span>
              <span><CalendarCheck size={16} /> Easy appointment requests</span>
            </div>
          </div>
          <div className="bookora-hero-visual" aria-label="Beauty portrait">
            <div className="bookora-photo-orbit" />
            <img src="/images/bookora-hero.jpg" alt="Beauty professional with elegant makeup" className="bookora-hero-photo" />
            <div className="bookora-photo-shade" />
            <div className="hair-wind" aria-hidden="true">
              <span /><span /><span /><span /><span />
            </div>
            <div className="bookora-photo-note"><span>Look Good.</span><span>Feel Great.</span><b>♡</b></div>
          </div>
        </div>
        <div className="bookora-wave" />
      </section>

      <section className="bookora-categories section-wrap" id="services">
        <div className="section-heading">
          <span>FIND YOUR PERFECT MATCH</span>
          <h2>What are you booking today?</h2>
          <p>Discover top-rated beauty and grooming professionals in your area.</p>
        </div>
        <div className="category-rail">
          {categories.map((category) => (
            <Link key={category.slug} to={category.id ? `/find?categoryId=${category.id}` : `/services?category=${category.slug}`} className="category-tile">
              <span className="category-icon"><CategoryIcon name={category.icon} className="h-7 w-7" /></span>
              <strong>{category.name}</strong>
              <small>{category.description}</small>
              <span className="tile-arrow"><ChevronRight size={16} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bookora-benefits">
        <div><ShieldCheck /><span><b>Trusted Professionals</b><small>Verified & vetted providers</small></span></div>
        <div><Zap /><span><b>Simple Booking</b><small>Find a time that works</small></span></div>
        <div><Heart /><span><b>Secure Payments</b><small>Safe and reliable checkout</small></span></div>
        <div><Clock3 /><span><b>Here to Help</b><small>Support when you need it</small></span></div>
      </section>

      <section className="section-wrap popular-section">
        <div className="section-heading">
          <span>THE BOOKORA EDIT</span>
          <h2>Popular with Bookora</h2>
          <p>Fresh inspiration for your next appointment.</p>
        </div>
        <div className="popular-grid">
          {popular.map((item) => (
            <Link key={item.slug} to={`/services?category=${item.slug}`} className="popular-card">
              <img src={item.image} alt={item.title} loading="lazy" />
              <span className="popular-rating"><Star size={13} fill="currentColor" /> {item.rating}</span>
              <div className="popular-overlay"><b>{item.title}</b><small>{item.price}</small><span>Explore services <ArrowRight size={14} /></span></div>
            </Link>
          ))}
          <div className="bookora-book-card">
            <Sparkles size={30} />
            <h3>Ready to Book?</h3>
            <p>Find your next favourite beauty professional and book with confidence.</p>
            <Link to="/services">Find your service <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      <section className="bookora-how section-wrap" id="how-it-works">
        <div className="section-heading">
          <span>YOUR NEXT APPOINTMENT, MADE EASY</span>
          <h2>Beautifully simple from start to finish</h2>
        </div>
        <div className="how-grid">
          <article><span>01</span><MapPin /><h3>Discover</h3><p>Search beauty professionals by service and location.</p></article>
          <article><span>02</span><Star /><h3>Compare</h3><p>Explore portfolios, services, prices and customer reviews.</p></article>
          <article><span>03</span><CalendarCheck /><h3>Book</h3><p>Send your appointment request and keep everything organised.</p></article>
        </div>
      </section>

      <section className="bookora-join">
        <div><span>FOR BEAUTY PROFESSIONALS</span><h2>Turn your talent into more bookings.</h2><p>Showcase your work, manage appointment requests and help new clients discover your business.</p></div>
        <Link to="/register?role=business">Join Bookora <ArrowRight size={17} /></Link>
      </section>
    </div>
  );
}
