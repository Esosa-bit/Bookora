import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createCategory, createService, fetchCatalogAdmin, updateCategory, updateService } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { StatusBadge } from '@/components/StatusBadge';
import { categoryFormSchema, type CategoryFormValues } from '@/schemas/admin';
import type { AdminCategory } from '@/types/admin';

function CategoryForm({ category, onDone }: { category?: AdminCategory; onDone: () => void }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: category?.name ?? '',
      slug: category?.slug ?? '',
      description: category?.description ?? '',
      icon: category?.icon ?? 'Wrench',
      sortOrder: category?.sortOrder ?? 0,
      isActive: category?.isActive ?? true,
    },
  });
  const save = useMutation({
    mutationFn: (values: CategoryFormValues) => (category ? updateCategory(category.id, values) : createCategory(values)),
    onSuccess: () => {
      toast.success(category ? 'Category updated' : 'Category added');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'catalog'] });
      void queryClient.invalidateQueries({ queryKey: ['catalog'] });
      onDone();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))} className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/40 p-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Name" error={errors.name?.message} {...register('name')} />
        <FormField label="Web name (slug)" error={errors.slug?.message} {...register('slug')} />
        <FormField label="Icon (Lucide name)" error={errors.icon?.message} {...register('icon')} />
        <FormField label="Sort order" type="number" error={errors.sortOrder?.message} {...register('sortOrder', { valueAsNumber: true })} />
      </div>
      <FormField label="Description" error={errors.description?.message} {...register('description')} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('isActive')} /> Visible to customers and businesses</label>
      <div className="flex gap-2">
        <Button type="submit" loading={save.isPending}>Save category</Button>
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

function CategoryCard({ category }: { category: AdminCategory }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [newService, setNewService] = useState('');
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'catalog'] });
    void queryClient.invalidateQueries({ queryKey: ['catalog'] });
  };
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const add = useMutation({
    mutationFn: () => createService({ categoryId: category.id, name: newService.trim(), description: '', isActive: true }),
    onSuccess: () => { toast.success('Service added'); setNewService(''); refresh(); },
    onError,
  });
  const toggle = useMutation({
    mutationFn: (service: AdminCategory['services'][number]) =>
      updateService(service.id, { name: service.name, description: service.description ?? '', isActive: !service.isActive }),
    onSuccess: refresh,
    onError,
  });

  if (editing) return <CategoryForm category={category} onDone={() => setEditing(false)} />;

  return (
    <li className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-slate-900">
          {category.name} <span className="font-normal text-slate-500">({category.slug})</span>
        </p>
        <span className="flex items-center gap-3">
          <StatusBadge label={category.isActive ? 'Active' : 'Hidden'} tone={category.isActive ? 'green' : 'slate'} />
          <button className="text-xs font-medium text-brand-700 hover:underline" onClick={() => setEditing(true)}>Edit</button>
        </span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {category.services.map((service) => (
          <li key={service.id}>
            <button
              onClick={() => toggle.mutate(service)}
              title={service.isActive ? 'Click to hide this service' : 'Click to show this service'}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${service.isActive ? 'bg-slate-100 text-slate-700' : 'bg-red-50 text-red-700 line-through'}`}
            >
              {service.name}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input
          value={newService}
          onChange={(event) => setNewService(event.target.value)}
          placeholder="Add a service to this category"
          aria-label={`New service in ${category.name}`}
          className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <Button loading={add.isPending} disabled={newService.trim().length < 2} onClick={() => add.mutate()}>Add</Button>
      </div>
    </li>
  );
}

export function AdminCatalogPage() {
  const [adding, setAdding] = useState(false);
  const { data, isPending, isError, error } = useQuery({ queryKey: ['admin', 'catalog'], queryFn: fetchCatalogAdmin });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Categories and services</h1>
          <p className="text-sm text-slate-600">Hiding a category or service removes it from search and new listings. Existing bookings are not affected.</p>
        </div>
        {!adding && <Button onClick={() => setAdding(true)}>Add category</Button>}
      </div>
      {adding && <CategoryForm onDone={() => setAdding(false)} />}
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      <ul className="space-y-3">{data?.map((category) => <CategoryCard key={category.id} category={category} />)}</ul>
    </section>
  );
}