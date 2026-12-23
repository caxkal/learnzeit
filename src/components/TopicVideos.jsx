import React, { useState } from 'react';
import { Play, Video } from 'lucide-react';

const videos = {
  1292: [
    { id: 'p7vgybC1zA0', title: 'Schriftliche Addition', author: 'Serlo Education' },
    { id: 'B-vaREvWcc0', title: 'Addition 3: Mehrstellige Zahlen', author: 'KhanAcademyDeutsch' },
  ],
  1293: [
    { id: 'iFRF3qOJPfM', title: 'Addieren und Subtrahieren von natürlichen Zahlen', author: 'Antje Hanusch' },
  ],
  114704: [
    { id: 'JCiwu5_MuOs', title: 'Bilder aus Licht: Wie Sehen funktioniert', author: 'Lehrer TK' },
    { id: 'KekI8R_lwXQ', title: 'Aufspaltung von Licht mit einem Prisma', author: 'Physik Experimente erleben & verstehen' },
  ],
};

export default function TopicVideos({ topic, language }) {
  const [loaded, setLoaded] = useState({});
  const de = language === 'de';
  const items = videos[topic] || [];
  return <section className="topic-videos">
    <h2><Video aria-hidden="true" />{de ? 'Videos zum Thema' : 'Videos for this topic'}</h2>
    <p>{de ? 'Videos wurden anhand der Quellenangaben ausgewählt; Inhalt und Klasseneignung bitte vorab prüfen. Beim Laden wird eine Verbindung zu YouTube (Google) hergestellt.'
      : 'Videos were selected using source metadata; please check content and grade suitability first. Loading a video connects to YouTube (Google).'}</p>
    {items.length === 0 ? <p>{de ? 'Für dieses Thema ist noch kein Video ausgewählt.' : 'No video has been selected for this topic yet.'}</p>
      : items.map(item => <article className="video-card" key={item.id}>
        <h3>{item.title}</h3>
        <p>{item.author} · YouTube</p>
        {loaded[item.id] ? <iframe title={item.title} src={`https://www.youtube-nocookie.com/embed/${item.id}`}
          allow="encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          : <button onClick={() => setLoaded(current => ({ ...current, [item.id]: true }))}>
            <Play aria-hidden="true" />{de ? 'Video laden' : 'Load video'}
          </button>}
        {' '}<a href={`https://www.youtube.com/watch?v=${item.id}`} target="_blank" rel="noreferrer">
          {de ? 'Auf YouTube öffnen' : 'Open on YouTube'}
        </a>
      </article>)}
  </section>;
}
