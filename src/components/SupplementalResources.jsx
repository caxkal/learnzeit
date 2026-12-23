import React from 'react';
import { ExternalLink } from 'lucide-react';

export default function SupplementalResources({ language, subjectName, grade }) {
  const de = language === 'de';
  const search = encodeURIComponent(`${subjectName} Klasse ${grade}`);
  return <section className="resources">
    <h2>{de ? 'Weitere externe Materialien' : 'More external resources'}</h2>
    <p>{de ? 'Diese externen Angebote sind nicht Teil der Herausforderung oder Bewertung. Eignung und Lizenz bitte jeweils prüfen.'
      : 'These external resources are not part of the challenge or its score. Check suitability and licensing for each resource.'}</p>
    <ul>
      <li><a href={`https://apps.zum.de/apps?keys=${search}`} target="_blank" rel="noreferrer">ZUM-Apps <ExternalLink aria-hidden="true" /></a></li>
      <li><a href={`https://unterrichten.zum.de/wiki/Spezial:Suche?search=${search}`} target="_blank" rel="noreferrer">ZUM-Unterrichten <ExternalLink aria-hidden="true" /></a></li>
      <li><a href={`https://de.wikiversity.org/wiki/Spezial:Suche?search=${search}`} target="_blank" rel="noreferrer">Wikiversity <ExternalLink aria-hidden="true" /></a></li>
      <li><a href="https://wirlernenonline.de/faq/" target="_blank" rel="noreferrer">WirLernenOnline</a>
        {' — '}{de ? 'Suche derzeit nicht verfügbar; siehe FAQ.' : 'Search currently unavailable; see FAQ.'}</li>
    </ul>
  </section>;
}
