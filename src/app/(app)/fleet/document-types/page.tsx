import type { Metadata } from 'next';
import { listDocumentTypes, listExpiringDocuments } from '@/server/data';
import { requireTenant } from '@/server/auth/session';
import { DOCUMENT_SUBJECTS, DOCUMENT_SUBJECT_LABELS } from '@/domain/master-data';
import { Forbidden, PageHeader, Panel } from '../../../_components/frame';
import { Disclosure, StatusMark } from '../../../_components/records';
import { DocumentTypeArchiveForm, DocumentTypeForm, ExpiryWindowForm } from '../../_master/forms';

export const metadata: Metadata = { title: 'Document types · SmartFleet' };

export default async function DocumentTypesPage() {
  const { ctx, state } = await requireTenant('/fleet/document-types');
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
      {DOCUMENT_SUBJECTS.map((subject) => {
        const ofSubject = types.filter((t) => t.appliesTo === subject);
        return (
          <Panel key={subject} title={`${DOCUMENT_SUBJECT_LABELS[subject]} documents`}>
            {ofSubject.length === 0 ? (
              <p className="text-muted">None yet. Add one below.</p>
            ) : (
              // Each type is a disclosure row between rules (§9.7): open it to change or archive it.
              <ul className="flex flex-col">
                {ofSubject.map((t) => (
                  <li key={t.id} className="-mt-px first:mt-0">
                    <Disclosure
                      muted={Boolean(t.archivedAt)}
                      title={
                        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-semibold">{t.name}</span>
                          {t.archivedAt ? (
                            <StatusMark kind="matte-muted" icon="archive">
                              Archived
                            </StatusMark>
                          ) : null}
                          {t.blocksDispatchWhenExpired ? (
                            <StatusMark kind="matte-muted" icon="lock">
                              Expired ones will block dispatch once trips are switched on
                            </StatusMark>
                          ) : null}
                          <span className="text-primary text-small ml-auto">Change</span>
                        </span>
                      }
                    >
                      {t.archivedAt ? null : <DocumentTypeForm values={{ ...t }} />}
                      <DocumentTypeArchiveForm id={t.id} isArchived={Boolean(t.archivedAt)} />
                    </Disclosure>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        );
      })}
      <Panel title="Add a document type">
        <DocumentTypeForm />
      </Panel>
      <p className="text-muted text-small max-w-read">
        SmartFleet lists the expiry dates you record. It doesn’t send reminders yet. Your company decides
        which documents it needs and checks the legal requirements itself.
      </p>
    </>
  );
}
