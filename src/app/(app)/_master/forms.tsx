'use client';
// Forms for master data (M2). Each submits every field it shows; the data layer validates.
import { useState } from 'react';
import {
  AVAILABILITY_LABELS,
  CONTAINER_FIT_LABELS,
  EMPLOYMENT_LABELS,
  LOCATION_KIND_LABELS,
  OWNERSHIP_LABELS,
  PROVINCE_NAMES,
  ROLLBACK_REASON_LABELS,
  TRAILER_TYPE_LABELS,
  VEHICLE_KIND_LABELS,
  type DocumentSubject,
} from '@/domain/master-data';
import {
  addOdometerAction,
  archiveDocumentAction,
  archiveDocumentTypeAction,
  addDocumentAction,
  addStarterTerminalsAction,
  attachDocumentFileAction,
  expiryWarningDaysAction,
  renewDocumentAction,
  saveAssetAction,
  saveCustomerAction,
  saveDocumentTypeAction,
  saveDriverAction,
  saveLocationAction,
  saveSubcontractorAction,
  setAvailabilityAction,
  updateDocumentAction,
} from '../../_actions/master';
import type { ActionState } from '../../_actions/state';
import {
  ActionForm,
  CheckboxField,
  FieldError,
  FieldGrid,
  SelectField,
  TextArea,
  TextField,
  type Choice,
} from '../../_components/action-form';

const choices = (labels: Record<string, string>): Choice[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

export interface OptionProp {
  id: string;
  name: string;
  detail?: string | null;
}
const optionChoices = (o: OptionProp[]): Choice[] =>
  o.map((x) => ({ value: x.id, label: x.detail ? `${x.name} (${x.detail})` : x.name }));

const COUNTRIES: Choice[] = [
  { value: 'ZA', label: 'South Africa' },
  { value: 'BW', label: 'Botswana' },
  { value: 'LS', label: 'Lesotho' },
  { value: 'MZ', label: 'Mozambique' },
  { value: 'NA', label: 'Namibia' },
  { value: 'SZ', label: 'Eswatini' },
  { value: 'ZM', label: 'Zambia' },
  { value: 'ZW', label: 'Zimbabwe' },
  { value: 'CD', label: 'DR Congo' },
  { value: 'MW', label: 'Malawi' },
];

type Values = Record<string, string | number | boolean | string[] | Date | null | undefined>;
const str = (v: Values[string]) => (v === null || v === undefined ? '' : String(v));

function Hidden({ name, value }: { name: string; value: string }) {
  return <input type="hidden" name={name} value={value} />;
}

// ---- Archive / restore (shared) -----------------------------------------------------------------

export function ArchiveForm({
  action,
  id,
  isArchived,
  what,
  extra = {},
  idempotencyKey,
  warning,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  id: string;
  isArchived: boolean;
  what: string;
  extra?: Record<string, string>;
  idempotencyKey?: string;
  warning?: string;
}) {
  return (
    <ActionForm
      action={action}
      submit={isArchived ? `Restore ${what}` : `Archive ${what}`}
      pending={isArchived ? 'Restoring…' : 'Archiving…'}
      tone={isArchived ? 'quiet' : 'danger'}
    >
      <Hidden name="id" value={id} />
      <Hidden name="archived" value={isArchived ? 'false' : 'true'} />
      {idempotencyKey ? <Hidden name="idempotencyKey" value={idempotencyKey} /> : null}
      {Object.entries(extra).map(([k, v]) => (
        <Hidden key={k} name={k} value={v} />
      ))}
      {isArchived ? (
        <p className="text-muted text-sm">Restoring puts it back in lists and pickers.</p>
      ) : (
        <>
          <p className="text-muted text-sm">
            {warning ??
              `Archiving hides this ${what} from lists and pickers. Nothing is deleted, and you can restore it.`}
          </p>
          <TextField name="reason" label="Reason (optional)" maxLength={300} />
        </>
      )}
    </ActionForm>
  );
}

// ---- Locations ---------------------------------------------------------------------------------

export function LocationForm({
  values = {},
  customers,
  fixedKind,
  returnTo,
}: {
  values?: Values;
  customers: OptionProp[];
  /** Customer sites are added from the customer's page. */
  fixedKind?: 'customer_site';
  returnTo?: string;
}) {
  const [kind, setKind] = useState(str(values.kind) || fixedKind || 'depot');
  const [country, setCountry] = useState(str(values.country) || 'ZA');
  const kinds = choices(LOCATION_KIND_LABELS).filter((c) => (fixedKind ? c.value === fixedKind : true));
  return (
    <ActionForm
      action={saveLocationAction}
      submit={values.id ? 'Save changes' : 'Add place'}
      pending="Saving…"
    >
      <Hidden name="id" value={str(values.id)} />
      {returnTo ? <Hidden name="returnTo" value={returnTo} /> : null}
      <FieldGrid>
        {fixedKind ? (
          <Hidden name="kind" value={fixedKind} />
        ) : (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Type of place</span>
            <select
              name="kind"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="border-line bg-panel rounded-xl border px-3 py-2.5 text-base"
            >
              {kinds.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <TextField name="name" label="Name" required defaultValue={str(values.name)} maxLength={120} />
        {kind === 'customer_site' ? (
          <SelectField
            name="customerId"
            label="Customer"
            required
            blank="Choose…"
            choices={optionChoices(customers)}
            defaultValue={str(values.customerId)}
          />
        ) : null}
        <TextField
          name="code"
          label="Short code"
          hint="Optional, e.g. DBN"
          defaultValue={str(values.code)}
          maxLength={20}
        />
        <TextField
          name="addressLine1"
          label="Street address"
          defaultValue={str(values.addressLine1)}
          autoComplete="address-line1"
        />
        <TextField
          name="addressLine2"
          label="Address line 2"
          defaultValue={str(values.addressLine2)}
          autoComplete="address-line2"
        />
        <TextField name="suburb" label="Suburb" defaultValue={str(values.suburb)} />
        <TextField
          name="city"
          label="Town or city"
          defaultValue={str(values.city)}
          autoComplete="address-level2"
        />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Country</span>
          <select
            name="country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="border-line bg-panel rounded-xl border px-3 py-2.5 text-base"
          >
            {COUNTRIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {country === 'ZA' ? (
          <SelectField
            name="province"
            label="Province"
            required
            blank="Choose…"
            choices={choices(PROVINCE_NAMES)}
            defaultValue={str(values.province)}
          />
        ) : null}
        <TextField
          name="postalCode"
          label="Postal code"
          defaultValue={str(values.postalCode)}
          inputMode="numeric"
          maxLength={10}
        />
      </FieldGrid>
      <details className="border-line rounded-xl border p-3">
        <summary className="cursor-pointer text-sm font-semibold">Map position (optional)</summary>
        <p className="text-muted mt-2 text-sm">
          Only if you know it. SmartFleet never guesses a position from the address.
        </p>
        <div className="mt-3">
          <FieldGrid>
            <TextField
              name="latitude"
              label="Latitude"
              hint="e.g. -29.871200"
              defaultValue={str(values.latitude)}
              inputMode="decimal"
            />
            <TextField
              name="longitude"
              label="Longitude"
              hint="e.g. 31.026500"
              defaultValue={str(values.longitude)}
              inputMode="decimal"
            />
          </FieldGrid>
        </div>
      </details>
      <TextArea
        name="notes"
        label="Notes"
        hint="Gate times, contact on site, booking rules."
        defaultValue={str(values.notes)}
      />
    </ActionForm>
  );
}

export function StarterTerminalsButton() {
  return (
    <ActionForm
      action={addStarterTerminalsAction}
      submit="Add the South African container terminals"
      pending="Adding…"
      tone="quiet"
    />
  );
}

// ---- Customers and subcontractors --------------------------------------------------------------

function ContactFields({ values }: { values: Values }) {
  return (
    <>
      <TextField
        name="contactName"
        label="Contact person"
        defaultValue={str(values.contactName)}
        autoComplete="off"
      />
      <TextField
        name="phone"
        label="Phone"
        type="tel"
        defaultValue={str(values.phone)}
        hint="082 123 4567 or +263…"
        autoComplete="off"
      />
      <TextField
        name="email"
        label="Email"
        type="email"
        defaultValue={str(values.email)}
        autoComplete="off"
      />
      <TextField name="vatNumber" label="VAT number" defaultValue={str(values.vatNumber)} maxLength={20} />
    </>
  );
}

export function CustomerForm({ values = {} }: { values?: Values }) {
  return (
    <ActionForm
      action={saveCustomerAction}
      submit={values.id ? 'Save changes' : 'Add customer'}
      pending="Saving…"
    >
      <Hidden name="id" value={str(values.id)} />
      <FieldGrid>
        <TextField name="name" label="Name" required defaultValue={str(values.name)} maxLength={120} />
        <TextField
          name="accountCode"
          label="Account code"
          hint="Your code for them, if any"
          defaultValue={str(values.accountCode)}
          maxLength={30}
        />
        <ContactFields values={values} />
      </FieldGrid>
      <TextArea name="billingAddress" label="Billing address" defaultValue={str(values.billingAddress)} />
      <TextArea name="notes" label="Notes" defaultValue={str(values.notes)} />
    </ActionForm>
  );
}

export function SubcontractorForm({ values = {} }: { values?: Values }) {
  return (
    <ActionForm
      action={saveSubcontractorAction}
      submit={values.id ? 'Save changes' : 'Add subcontractor'}
      pending="Saving…"
    >
      <Hidden name="id" value={str(values.id)} />
      <FieldGrid>
        <TextField
          name="name"
          label="Company name"
          required
          defaultValue={str(values.name)}
          maxLength={120}
        />
        <TextField
          name="companyNumber"
          label="Company registration number"
          defaultValue={str(values.companyNumber)}
          maxLength={30}
        />
        <ContactFields values={values} />
      </FieldGrid>
      <TextArea name="notes" label="Notes" defaultValue={str(values.notes)} />
    </ActionForm>
  );
}

// ---- Vehicles and trailers ---------------------------------------------------------------------

function OwnershipFields({ values, subcontractors }: { values: Values; subcontractors: OptionProp[] }) {
  const [ownership, setOwnership] = useState(str(values.ownership) || 'owned');
  return (
    <>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Ownership</span>
        <select
          name="ownership"
          value={ownership}
          onChange={(e) => setOwnership(e.target.value)}
          className="border-line bg-panel rounded-xl border px-3 py-2.5 text-base"
        >
          {choices(OWNERSHIP_LABELS).map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      {ownership === 'subcontracted' ? (
        <SelectField
          name="subcontractorId"
          label="Subcontractor"
          required
          blank="Choose…"
          choices={optionChoices(subcontractors)}
          defaultValue={str(values.subcontractorId)}
          hint={subcontractors.length ? undefined : 'Add the subcontractor first, under Subcontractors.'}
        />
      ) : null}
    </>
  );
}

export function AssetForm({
  kind,
  values = {},
  depots,
  subcontractors,
}: {
  kind: 'vehicle' | 'trailer';
  values?: Values;
  depots: OptionProp[];
  subcontractors: OptionProp[];
}) {
  const fits = Array.isArray(values.containerFits) ? values.containerFits : [];
  return (
    <ActionForm
      action={saveAssetAction}
      submit={values.id ? 'Save changes' : kind === 'vehicle' ? 'Add vehicle' : 'Add trailer'}
      pending="Saving…"
    >
      <Hidden name="id" value={str(values.id)} />
      <Hidden name="kindOfAsset" value={kind} />
      <FieldGrid>
        <TextField
          name="registration"
          label="Registration"
          required
          defaultValue={str(values.registration)}
          hint="As on the licence disc, e.g. ND 123-456"
          autoCapitalize="characters"
          maxLength={30}
        />
        <TextField
          name="fleetNumber"
          label="Fleet number"
          defaultValue={str(values.fleetNumber)}
          maxLength={20}
        />
        {kind === 'vehicle' ? (
          <SelectField
            name="kind"
            label="Type"
            required
            choices={choices(VEHICLE_KIND_LABELS)}
            defaultValue={str(values.vehicleKind)}
          />
        ) : (
          <SelectField
            name="trailerType"
            label="Trailer type"
            required
            choices={choices(TRAILER_TYPE_LABELS)}
            defaultValue={str(values.trailerType)}
          />
        )}
        <SelectField
          name="homeDepotId"
          label="Home depot"
          blank="None"
          choices={optionChoices(depots)}
          defaultValue={str(values.homeDepotId)}
          hint={depots.length ? undefined : 'Add depots under Locations.'}
        />
        <OwnershipFields values={values} subcontractors={subcontractors} />
        <TextField name="make" label="Make" defaultValue={str(values.make)} maxLength={60} />
        <TextField name="model" label="Model" defaultValue={str(values.model)} maxLength={60} />
        <TextField
          name="year"
          label="Year"
          defaultValue={str(values.year)}
          inputMode="numeric"
          maxLength={4}
        />
        <TextField
          name="vin"
          label="VIN or chassis number"
          defaultValue={str(values.vin)}
          maxLength={30}
          autoCapitalize="characters"
        />
        {kind === 'vehicle' ? (
          <>
            <TextField name="colour" label="Colour" defaultValue={str(values.colour)} maxLength={30} />
            <TextField name="gvmKg" label="GVM (kg)" defaultValue={str(values.gvmKg)} inputMode="numeric" />
            <TextField
              name="payloadKg"
              label="Payload (kg)"
              defaultValue={str(values.payloadKg)}
              inputMode="numeric"
            />
            <TextField
              name="trackerReference"
              label="Tracker reference"
              hint="Text only. Tracking integrations come later."
              defaultValue={str(values.trackerReference)}
              maxLength={60}
            />
          </>
        ) : (
          <>
            <TextField
              name="axles"
              label="Axles"
              defaultValue={str(values.axles)}
              inputMode="numeric"
              maxLength={1}
            />
            <TextField
              name="tareKg"
              label="Tare (kg)"
              defaultValue={str(values.tareKg)}
              inputMode="numeric"
            />
            <TextField
              name="payloadKg"
              label="Payload (kg)"
              defaultValue={str(values.payloadKg)}
              inputMode="numeric"
            />
          </>
        )}
      </FieldGrid>
      {kind === 'trailer' ? (
        <fieldset className="border-line flex flex-col gap-2 rounded-xl border p-3">
          <legend className="px-1 text-sm font-semibold">Containers it can carry</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {choices(CONTAINER_FIT_LABELS).map((c) => (
              <CheckboxField
                key={c.value}
                name="containerFits"
                value={c.value}
                label={c.label}
                defaultChecked={fits.includes(c.value)}
              />
            ))}
          </div>
          <CheckboxField
            name="reeferPower"
            label="Can power a reefer container"
            hint="Has a genset or power supply."
            defaultChecked={values.reeferPower === true}
          />
        </fieldset>
      ) : null}
      <TextArea name="notes" label="Notes" defaultValue={str(values.notes)} />
    </ActionForm>
  );
}

export function AvailabilityForm({
  kind,
  id,
  current,
  idempotencyKey,
}: {
  kind: 'vehicle' | 'trailer';
  id: string;
  current: string;
  idempotencyKey: string;
}) {
  return (
    <ActionForm action={setAvailabilityAction} submit="Change availability" pending="Saving…" tone="quiet">
      <Hidden name="id" value={id} />
      <Hidden name="kindOfAsset" value={kind} />
      <Hidden name="idempotencyKey" value={idempotencyKey} />
      <FieldGrid>
        <SelectField
          name="availability"
          label="Availability"
          choices={choices(AVAILABILITY_LABELS)}
          defaultValue={current}
        />
        <TextField name="reason" label="Reason" hint="Needed when it’s not available." maxLength={300} />
      </FieldGrid>
    </ActionForm>
  );
}

export function OdometerForm({
  vehicleId,
  idempotencyKey,
  readings,
}: {
  vehicleId: string;
  idempotencyKey: string;
  /** Readings that can be corrected (not already corrected). */
  readings: { id: string; label: string }[];
}) {
  return (
    <ActionForm action={addOdometerAction} submit="Save reading" pending="Saving…" tone="quiet">
      <Hidden name="id" value={vehicleId} />
      <Hidden name="idempotencyKey" value={idempotencyKey} />
      <FieldGrid>
        <TextField name="readingKm" label="Odometer (km)" required inputMode="numeric" />
        <TextField name="readAt" label="When it was read" type="datetime-local" hint="Leave empty for now." />
        <SelectField
          name="rollbackReason"
          label="If it’s lower than the last reading"
          blank="Not lower"
          choices={choices(ROLLBACK_REASON_LABELS)}
        />
        <SelectField
          name="correctsId"
          label="Or: this corrects a wrong reading"
          blank="No"
          choices={readings.map((r) => ({ value: r.id, label: r.label }))}
          hint="The wrong reading is kept in the history, marked as corrected."
        />
      </FieldGrid>
      <TextField name="note" label="Note (optional)" maxLength={300} />
    </ActionForm>
  );
}

// ---- Drivers -----------------------------------------------------------------------------------

export function DriverForm({
  values = {},
  depots,
  subcontractors,
}: {
  values?: Values;
  depots: OptionProp[];
  subcontractors: OptionProp[];
}) {
  const [employment, setEmployment] = useState(str(values.employment) || 'employee');
  return (
    <ActionForm
      action={saveDriverAction}
      submit={values.id ? 'Save changes' : 'Add driver'}
      pending="Saving…"
    >
      <Hidden name="id" value={str(values.id)} />
      <FieldGrid>
        <TextField
          name="fullName"
          label="Full name"
          required
          defaultValue={str(values.fullName)}
          maxLength={120}
          autoComplete="off"
        />
        <TextField
          name="driverCode"
          label="Driver code"
          required
          defaultValue={str(values.driverCode)}
          hint="Unique per driver, e.g. D014. Used to sign in to the driver app later."
          autoCapitalize="characters"
          maxLength={20}
        />
        <TextField
          name="phone"
          label="Mobile number"
          type="tel"
          defaultValue={str(values.phone)}
          autoComplete="off"
        />
        <TextField
          name="email"
          label="Email"
          type="email"
          defaultValue={str(values.email)}
          autoComplete="off"
        />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Employment</span>
          <select
            name="employment"
            value={employment}
            onChange={(e) => setEmployment(e.target.value)}
            className="border-line bg-panel rounded-xl border px-3 py-2.5 text-base"
          >
            {choices(EMPLOYMENT_LABELS).map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {employment === 'subcontractor' ? (
          <SelectField
            name="subcontractorId"
            label="Subcontractor"
            required
            blank="Choose…"
            choices={optionChoices(subcontractors)}
            defaultValue={str(values.subcontractorId)}
          />
        ) : null}
        <SelectField
          name="homeDepotId"
          label="Home depot"
          blank="None"
          choices={optionChoices(depots)}
          defaultValue={str(values.homeDepotId)}
        />
      </FieldGrid>
      <TextArea
        name="notes"
        label="Notes"
        hint="Only people who can see drivers’ personal details see this."
        defaultValue={str(values.notes)}
      />
      <p className="text-muted text-sm">
        SmartFleet doesn’t ask for ID numbers. Record licences and PrDPs as documents after saving.
      </p>
    </ActionForm>
  );
}

// ---- Documents ---------------------------------------------------------------------------------

export interface DocTypeProp {
  id: string;
  name: string;
  hasNumber: boolean;
}

function DocumentFields({ values = {}, showNumber }: { values?: Values; showNumber: boolean }) {
  return (
    <FieldGrid>
      {showNumber ? (
        <TextField
          name="number"
          label="Number"
          defaultValue={str(values.number)}
          maxLength={40}
          autoComplete="off"
        />
      ) : null}
      <TextField name="issuedOn" label="Issued" type="date" defaultValue={str(values.issuedOn)} />
      <TextField
        name="expiresOn"
        label="Expires"
        type="date"
        defaultValue={str(values.expiresOn)}
        hint="Valid up to and including this date."
      />
    </FieldGrid>
  );
}

export function AddDocumentForm({
  subject,
  subjectId,
  types,
}: {
  subject: DocumentSubject;
  subjectId: string;
  types: DocTypeProp[];
}) {
  const [typeId, setTypeId] = useState(types[0]?.id ?? '');
  const type = types.find((t) => t.id === typeId);
  return (
    <ActionForm action={addDocumentAction} submit="Add document" pending="Saving…" tone="quiet">
      <Hidden name="subject" value={subject} />
      <Hidden name="subjectId" value={subjectId} />
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Document</span>
        <select
          name="documentTypeId"
          value={typeId}
          onChange={(e) => setTypeId(e.target.value)}
          className="border-line bg-panel rounded-xl border px-3 py-2.5 text-base"
        >
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <DocumentFields showNumber={type?.hasNumber ?? true} />
      <TextArea name="notes" label="Notes" rows={2} />
    </ActionForm>
  );
}

export function DocumentActions({
  doc,
  subject,
  subjectId,
  uploads,
}: {
  doc: {
    id: string;
    documentTypeId: string;
    number?: string | null;
    issuedOn: string | null;
    expiresOn: string | null;
    notes?: string | null;
    hasNumber: boolean;
    hasFile?: boolean;
  };
  subject: DocumentSubject;
  subjectId: string;
  /** False when this server has no file storage (production, until a bucket is approved). */
  uploads: boolean;
}) {
  const hidden = (
    <>
      <Hidden name="id" value={doc.id} />
      <Hidden name="subject" value={subject} />
      <Hidden name="subjectId" value={subjectId} />
    </>
  );
  return (
    <div className="flex flex-col gap-2">
      {uploads ? (
        <details>
          <summary className="text-accent-ink cursor-pointer text-sm font-semibold">
            {doc.hasFile ? 'Replace the scan' : 'Attach a scan'}
          </summary>
          <div className="mt-2">
            <ActionForm action={attachDocumentFileAction} submit="Upload" pending="Uploading…" tone="quiet">
              {hidden}
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">PDF, JPEG or PNG, up to 10 MB</span>
                <input
                  type="file"
                  name="file"
                  accept="application/pdf,image/jpeg,image/png"
                  className="border-line bg-panel rounded-xl border px-3 py-2 text-sm"
                />
              </label>
              <FieldError name="file" />
              <p className="text-muted text-sm">
                Location and camera details are removed from photos before they’re saved.
              </p>
            </ActionForm>
          </div>
        </details>
      ) : null}
      <details>
        <summary className="text-accent-ink cursor-pointer text-sm font-semibold">Renew</summary>
        <div className="mt-2">
          <ActionForm action={renewDocumentAction} submit="Record renewal" pending="Saving…" tone="quiet">
            {hidden}
            <DocumentFields showNumber={doc.hasNumber} values={{ number: doc.number ?? '' }} />
          </ActionForm>
        </div>
      </details>
      <details>
        <summary className="text-accent-ink cursor-pointer text-sm font-semibold">Correct a mistake</summary>
        <div className="mt-2">
          <ActionForm action={updateDocumentAction} submit="Save correction" pending="Saving…" tone="quiet">
            {hidden}
            <Hidden name="documentTypeId" value={doc.documentTypeId} />
            <DocumentFields showNumber={doc.hasNumber} values={doc} />
            <TextArea name="notes" label="Notes" rows={2} defaultValue={doc.notes ?? ''} />
          </ActionForm>
        </div>
      </details>
      <details>
        <summary className="text-accent-ink cursor-pointer text-sm font-semibold">
          Archive (recorded in error)
        </summary>
        <div className="mt-2">
          <ActionForm
            action={archiveDocumentAction}
            submit="Archive document"
            pending="Archiving…"
            tone="danger"
          >
            {hidden}
            <Hidden name="archived" value="true" />
            <TextField name="reason" label="Reason (optional)" maxLength={300} />
          </ActionForm>
        </div>
      </details>
    </div>
  );
}

export function DocumentTypeForm({ values = {} }: { values?: Values }) {
  return (
    <ActionForm
      action={saveDocumentTypeAction}
      submit={values.id ? 'Save' : 'Add document type'}
      pending="Saving…"
      tone="quiet"
    >
      <Hidden name="id" value={str(values.id)} />
      <FieldGrid>
        <TextField name="name" label="Name" required defaultValue={str(values.name)} maxLength={80} />
        {values.id ? (
          <Hidden name="appliesTo" value={str(values.appliesTo)} />
        ) : (
          <SelectField
            name="appliesTo"
            label="For"
            choices={[
              { value: 'vehicle', label: 'Vehicles' },
              { value: 'trailer', label: 'Trailers' },
              { value: 'driver', label: 'Drivers' },
            ]}
          />
        )}
      </FieldGrid>
      <CheckboxField
        name="hasNumber"
        label="Has a number"
        defaultChecked={values.id ? values.hasNumber === true : true}
      />
      <CheckboxField
        name="blocksDispatchWhenExpired"
        label="Block dispatch when expired"
        hint="Dispatch checks arrive with trips. An authorised person can override with a reason."
        defaultChecked={values.blocksDispatchWhenExpired === true}
      />
    </ActionForm>
  );
}

export function DocumentTypeArchiveForm({ id, isArchived }: { id: string; isArchived: boolean }) {
  return (
    <ActionForm
      action={archiveDocumentTypeAction}
      submit={isArchived ? 'Restore' : 'Archive'}
      pending="Saving…"
      tone="quiet"
    >
      <Hidden name="id" value={id} />
      <Hidden name="archived" value={isArchived ? 'false' : 'true'} />
    </ActionForm>
  );
}

export function ExpiryWindowForm({ days }: { days: number }) {
  return (
    <ActionForm
      action={expiryWarningDaysAction}
      submit="Save"
      pending="Saving…"
      tone="quiet"
      className="flex flex-wrap items-end gap-3"
    >
      <TextField
        name="expiryWarningDays"
        label="Warn this many days before expiry"
        defaultValue={days}
        inputMode="numeric"
        maxLength={3}
      />
    </ActionForm>
  );
}
