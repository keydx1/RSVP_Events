import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button, LinkButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/States';
import {
  CATALOG_EVENT_TYPES,
  CATALOG_TEMPLATES,
  catalogTemplatesFor,
  searchCatalog,
  type CatalogTemplate,
} from '@/features/invitation/catalog';
import { CatalogApplyDialog } from './templates/CatalogApplyDialog';
import { TemplatePreviewCard } from './templates/TemplatePreviewCard';

const PAGE_SIZE = 20;

export function TemplateCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [page, setPage] = useState(1);
  const [applyItem, setApplyItem] = useState<CatalogTemplate | null>(null);

  const requestedType = searchParams.get('type');
  const activeType =
    CATALOG_EVENT_TYPES.find((type) => type.id === requestedType) ?? CATALOG_EVENT_TYPES[0];
  const isSearching = deferredQuery.trim().length > 0;
  const searchResults = useMemo(() => searchCatalog(deferredQuery), [deferredQuery]);
  const visibleItems = isSearching ? searchResults : catalogTemplatesFor(activeType.id);
  const lastPage = Math.max(1, Math.ceil(visibleItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const pagedItems = isSearching
    ? visibleItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
    : visibleItems;

  useEffect(() => {
    setPage(1);
  }, [deferredQuery, activeType.id]);

  function selectType(id: string) {
    setQuery('');
    const next = new URLSearchParams(searchParams);
    next.set('type', id);
    setSearchParams(next, { replace: true });
  }

  function clearType() {
    const next = new URLSearchParams(searchParams);
    next.delete('type');
    setSearchParams(next, { replace: true });
  }

  function openApply(item: CatalogTemplate) {
    setApplyItem(item);
  }

  function closeApply() {
    setApplyItem(null);
  }

  return (
    <>
      <PageHeader
        title="Template catalog"
        description={`${CATALOG_TEMPLATES.length} editable designs across ${CATALOG_EVENT_TYPES.length} event types.`}
        actions={
          <LinkButton
            to="/organizer/templates"
            variant="secondary"
            icon={<ArrowLeft size={16} aria-hidden="true" />}
          >
            Back to templates
          </LinkButton>
        }
      />

      <Card compact className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-display text-lg font-bold">
            {CATALOG_EVENT_TYPES.length} event types · {CATALOG_TEMPLATES.length} designs
          </p>
          <p className="rsvp-hint mt-0.5">
            Every preview is the live invitation — open Customize design to edit it.
          </p>
        </div>
      </Card>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search designs, headlines, venues…"
        label="Search the template catalog"
        className="mb-4 sm:max-w-md"
      />

      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold">
            {isSearching ? `Results for “${query.trim()}”` : activeType.name}
          </h2>
          <p className="rsvp-hint mt-0.5">
            {isSearching
              ? `${visibleItems.length} ${visibleItems.length === 1 ? 'design' : 'designs'} matched.`
              : `${activeType.description} · ${activeType.designCount} editable designs`}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {!isSearching && requestedType && (
            <Button size="sm" variant="ghost" onClick={clearType}>
              Clear filter
            </Button>
          )}
          {isSearching && (
            <Button size="sm" variant="ghost" onClick={() => setQuery('')}>
              Clear search
            </Button>
          )}
          <Field label="Design set" className="w-full sm:max-w-xs">
            {(ids) => (
              <Select
                {...ids}
                value={activeType.id}
                onChange={(event) => selectType(event.target.value)}
              >
                {CATALOG_EVENT_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      </div>

      {pagedItems.length === 0 ? (
        <Card>
          <EmptyState
            title={`No designs match “${query.trim()}”`}
            description="Try a design title, a sample name, a venue or an event type."
            action={
              <Button variant="secondary" onClick={() => setQuery('')}>
                Clear search
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pagedItems.map((item) => (
            <TemplatePreviewCard key={item.id} item={item} onUse={openApply} />
          ))}
        </ul>
      )}

      {isSearching && visibleItems.length > PAGE_SIZE && (
        <div className="mt-4">
          <Pagination
            meta={{
              page: currentPage,
              per_page: PAGE_SIZE,
              total: visibleItems.length,
              last_page: lastPage,
            }}
            onPageChange={setPage}
          />
        </div>
      )}

      <CatalogApplyDialog item={applyItem} onClose={closeApply} />
    </>
  );
}
