import { useEffect } from 'react';

export function useDocumentMeta({ title, description, structuredData = null }) {
  useEffect(() => {
    const fullTitle = title ? `${title} | Freshora` : 'Freshora — Eat Fresh. Live Healthy.';
    document.title = fullTitle;

    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }

    let ldScript = document.getElementById('freshora-structured-data');
    if (structuredData) {
      if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.id = 'freshora-structured-data';
        ldScript.type = 'application/ld+json';
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = JSON.stringify(structuredData);
    } else if (ldScript) {
      ldScript.remove();
    }
  }, [title, description, structuredData]);
}
