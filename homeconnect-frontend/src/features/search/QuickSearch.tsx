import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useCatalog } from '@/hooks/useCatalog';

const BEAUTY_SLUGS = new Set([
  'nail-techs', 'hair-stylists', 'lash-artists', 'makeup-artists',
  'braiders', 'wig-specialists', 'spa-wellness',
]);

export function QuickSearch() {
  const navigate = useNavigate();
  const { data = [] } = useCatalog();
  const categories = useMemo(() => data.filter((item) => BEAUTY_SLUGS.has(item.slug)), [data]);
  const [query, setQuery] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const term = query.trim().toLowerCase();
    const aliases: Record<string, string> = {
      'hair styling': 'hair-stylists', 'hairstyling': 'hair-stylists', 'hair stylist': 'hair-stylists', 'hair stylists': 'hair-stylists',
      'nail tech': 'nail-techs', 'nail techs': 'nail-techs', 'nail technician': 'nail-techs', 'nail technicians': 'nail-techs',
      'lash tech': 'lash-artists', 'lash techs': 'lash-artists', 'lash technician': 'lash-artists', 'lash technicians': 'lash-artists',
      'makeup artist': 'makeup-artists', 'makeup artists': 'makeup-artists', 'make up': 'makeup-artists',
      'wig': 'wig-specialists', 'spa': 'spa-wellness',
      'facial': 'spa-wellness', 'facials': 'spa-wellness', 'skincare': 'spa-wellness', 'skin care': 'spa-wellness',
      'massage': 'spa-wellness', 'foot massage': 'spa-wellness', 'foot massages': 'spa-wellness',
      'manicure': 'nail-techs', 'manicures': 'nail-techs', 'pedicure': 'nail-techs', 'pedicures': 'nail-techs',
    };
    const slug = aliases[term];
    const match = term ? categories.find((category) =>
      category.name.toLowerCase() === term ||
      category.slug.toLowerCase() === term ||
      category.name.toLowerCase().includes(term) ||
      category.slug === slug,
    ) : undefined;
    if (match) navigate(`/find?categoryId=${match.id}`);
    else if (slug) navigate(`/services?category=${slug}`);
    else if (term) navigate(`/services?search=${encodeURIComponent(query.trim())}`);
    else navigate('/services');
  }

  return (
    <form onSubmit={submit} className="bookora-search-form" role="search">
      <Search size={20} aria-hidden="true" />
      <input
        list="bookora-beauty-categories"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search makeup artists, nail techs, hair styling..."
        aria-label="Search beauty and grooming categories"
      />
      <datalist id="bookora-beauty-categories">
        {categories.map((category) => <option key={category.id} value={category.name} />)}
        <option value="Nail Technicians" />
        <option value="Hair Stylists" />
        <option value="Lash Technicians" />
        <option value="Makeup Artists" />
        <option value="Braiders" />
        <option value="Wig Specialists" />
        <option value="Facials & Massage" />
        <option value="Facial" />
        <option value="Massage" />
        <option value="Foot Massage" />
        <option value="Manicure" />
        <option value="Pedicure" />
      </datalist>
      <button type="submit">Search <Search size={15} /></button>
    </form>
  );
}
