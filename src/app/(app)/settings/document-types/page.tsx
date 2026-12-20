import { permanentRedirect } from 'next/navigation';

// Document types moved to Fleet (blueprint §10.1). Old links and bookmarks keep working.
export default function OldDocumentTypesPage() {
  permanentRedirect('/fleet/document-types');
}
