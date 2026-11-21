import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { InvitationCanvas } from '@/features/invitation/InvitationCanvas';
import {
  catalogPreviewEvent,
  createDesignFromCatalogTemplate,
  type CatalogTemplate,
} from '@/features/invitation/catalog';
import { getFontPairing } from '@/features/invitation/fonts';

/**
 * One catalog card. The preview is the real invitation renderer fed by the
 * design's sample event, so the card shows exactly the design that opens in
 * the editor — what the organizer sees here is what they will customize.
 */
export function TemplatePreviewCard({
  item,
  onUse,
}: {
  item: CatalogTemplate;
  onUse: (item: CatalogTemplate) => void;
}) {
  const navigate = useNavigate();
  const sampleEvent = catalogPreviewEvent(item);
  const design = createDesignFromCatalogTemplate(item, sampleEvent);
  const typeface = getFontPairing(item.font).name;
  const width =
    item.orientation === 'landscape' ? 'max-w-[440px]' : 'max-w-[260px] sm:max-w-[280px]';

  return (
    <li>
      <Card compact className="flex h-full flex-col">
        <div aria-hidden="true" className={`mx-auto w-full ${width}`}>
          <InvitationCanvas design={design} event={sampleEvent} />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-muted uppercase">Design</span>
          <Badge tone="neutral">{String(item.designNo).padStart(2, '0')}</Badge>
        </div>

        <h3 className="mt-1 font-display text-sm leading-snug font-bold">{item.name}</h3>
        <p className="mt-1 text-xs font-semibold tracking-wide text-primary-strong uppercase">
          {item.sample.headline}
        </p>
        <p className="rsvp-hint mt-1">
          {item.sample.tagline} · {item.sample.venue}
        </p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5" aria-hidden="true">
            {[design.palette.primary, design.palette.accent, design.palette.bg].map(
              (color, index) => (
                <span
                  key={index}
                  className="h-3 w-3 rounded-full border border-line"
                  style={{ background: color }}
                />
              ),
            )}
          </span>
          <span className="rsvp-hint">{typeface}</span>
        </div>

        {/*
         * Catalog designs open in the same editor as the ready-made designs, so
         * the primary action matches those cards: customize first, apply later.
         */}
        <div className="mt-auto space-y-2 pt-3">
          <Button
            size="sm"
            fullWidth
            onClick={() => navigate(`/organizer/templates/${item.id}`)}
            icon={<Sparkles size={14} aria-hidden="true" />}
            aria-label={`Customize ${item.name} design`}
          >
            Customize design
          </Button>
          <Button
            size="sm"
            variant="secondary"
            fullWidth
            onClick={() => onUse(item)}
            aria-label={`Use ${item.name} for an event`}
          >
            Use for event
          </Button>
        </div>
      </Card>
    </li>
  );
}
