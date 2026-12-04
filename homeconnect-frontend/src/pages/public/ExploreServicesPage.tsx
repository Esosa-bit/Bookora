import { Loader2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { CategoryIcon } from '@/components/CategoryIcon';
import { useCatalog } from '@/hooks/useCatalog';

export function ExploreServicesPage() {
  const { data, isPending, isError } = useCatalog();
  const [params] = useSearchParams();
  const categoryQuery = params.get('category');
  const searchQuery = (params.get('search') ?? '').toLowerCase();
  const beautyCategories = (data ?? []).filter((category) => (!categoryQuery || category.slug === categoryQuery) && (!searchQuery || `${category.name} ${category.description ?? ''} ${category.services.map((service) => service.name).join(' ')}`.toLowerCase().includes(searchQuery)));

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold text-brand-900">{categoryQuery ? `Explore ${beautyCategories[0]?.name ?? "beauty services"}` : "Explore services"}</h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Choose a beauty category to discover professionals, explore their services and compare prices.
      </p>

      {isPending && <Loader2 className="mt-8 h-6 w-6 animate-spin text-brand-600" />}
      {isError && <p className="mt-8 text-sm text-red-600">Could not load services. Please refresh the page.</p>}

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {beautyCategories.map((category) => (
          <li key={category.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <CategoryIcon name={category.icon} />
              </span>
              <Link to={`/find?categoryId=${category.id}`} className="text-lg font-semibold text-brand-900 hover:underline">
                {category.name}
              </Link>
            </div>
            {category.description && <p className="mt-2 text-sm text-slate-600">{category.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {category.services.slice(0, 8).map((service) => (
                <Link
                  key={service.id}
                  to={`/find?categoryId=${category.id}&serviceId=${service.id}`}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-800"
                >
                  {service.name}
                </Link>
              ))}
              {category.services.length > 4 && (
                <Link to={`/find?categoryId=${category.id}`} className="px-1 py-1 text-xs font-medium text-brand-700 hover:underline">
                  +{category.services.length - 4} more
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!isPending && !isError && beautyCategories.length === 0 && <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-600">The Bookora beauty catalogue is not available yet. Please run the latest backend migrations.</p>}
    </section>
  );
}