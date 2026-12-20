import type { Metadata } from 'next';
import { listDocumentTypes, listExpiringDocuments } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { DOCUMENT_SUBJECTS, DOCUMENT_SUBJECT_LABELS } from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { Badge } from '../../../_components/records';
import { DocumentTypeArchiveForm, DocumentTypeForm, ExpiryWindowForm } from '../../_master/forms';

export const metadata: Metadata = { title: 'Document types · SmartFleet' };

export default async function DocumentTypesPage() {
  const { ctx, state } = await requireTenant('/settings/document-types');
  const has = (p: string) => state.permissions.includes(p);
  if (!has('fleet.manage')) return <Forbidden permission="fleet.manage" what="document types" />;
  const [types, expiring] = await Promise.all([
    listDocumentTypes(ctx, { includeArchived: true }),
    has('org.settings.update') ? listExpiringDocuments(ctx) : Promise.resolve(null),
  ]);
  return (
    <>
      <PageHeader
        title="Document types"
        intro="The documents and expiry dates your company tracks. Start with the common South African ones and add your own."
      />
      {expiring ? (
        <Panel
          title="Warning window"
          intro="How many days before expiry a document shows on the expiring list."
        >
          <ExpiryWindowForm days={expiring.warningDays} />
        </Panel>
      ) : null}
      {DOCUMENT_SUBJECTS.map((subject) => (
        <Panel key={subject} title={`${DOCUMENT_SUBJECT_LABELS[subject]} documents`}>
          <ul className="divide-line flex flex-col divide-y">
            {types
              .filter((t) => t.appliesTo === subject)
              .map((t) => (
                <li key={t.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{t.name}</span>
                    {t.archivedAt ? <Badge tone="muted">Archived</Badge> : null}
                    {t.blocksDispatchWhenExpired ? (
                      <Badge tone="warn">Will block dispatch when expired (from the trips release)</Badge>
                    ) : null}
                  </div>
                  <details>
                    <summary className="text-accent-ink cursor-pointer text-sm font-semibold">Change</summary>
                    <div className="mt-2 flex flex-col gap-3">
                      {t.archivedAt ? null : <DocumentTypeForm values={{ ...t }} />}
                      <DocumentTypeArchiveForm id={t.id} isArchived={Boolean(t.archivedAt)} />
                    </div>
                  </details>
                </li>
              ))}
          </ul>
        </Panel>
      ))}
      <Panel title="Add a document type">
        <DocumentTypeForm />
      </Panel>
      <p className="text-muted text-sm">
        SmartFleet lists the expiry dates you record. It doesn’t send reminders yet. Your company decides
        which documents it needs and checks the legal requirements itself.
      </p>
    </>
  );
}
