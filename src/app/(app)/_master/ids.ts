// Element ids shared by the master-data server parts and client forms. A plain module, so both
// sides can import these values (a value exported from a 'use client' module is a client reference
// on the server).

/** The documents panel's h2: focus goes here when a renewed or archived document's row goes. */
export const DOCUMENTS_HEADING_ID = 'documents-heading';

/** Disclosures a detail page's header actions open (`JumpLink`). */
export const ADD_DOCUMENT_ID = 'add-document';
export const RECORD_READING_ID = 'record-reading';
export const EDIT_DETAILS_ID = 'edit-details';
export const AVAILABILITY_ID = 'change-availability';
export const ARCHIVE_ID = 'archive-record';
