import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCircle, ChevronLeft, ChevronRight, ClipboardList, Eye, EyeOff, GraduationCap, Printer, Sparkles, Target } from 'lucide-react';
import '../App.css';
import readingIllustration from '../assets/open-doodles-reading.svg';
import { createExerciseSearch, fetchTopic, gradeRoots, gradeTopics, hasMoreExercises, loadExercisePage, matchesExerciseAnswer, subjectRoots } from '../exercises';
import { Answer, Content, Solution } from './ExerciseContent';
import Challenge from './Challenge';
import GeneratedSheet from './GeneratedSheet';
import TopicVideos from './TopicVideos';
import SupplementalResources from './SupplementalResources';

const translations = {
  de: {
    title: 'Schulaufgaben üben', intro: 'Übe mit Aufgaben von Serlo oder starte eine Herausforderung.',
    notice: 'Die Zuordnung ist nur eine Orientierung, kein Berliner Lehrplan: Für Klasse 5–12 verwenden wir den bayerischen Gymnasiallehrplan von Serlo. Für Klasse 1–4 sind die Rechenthemen nicht nach Klassenstufen gefiltert. Bitte prüfen Sie die Eignung.',
    language: 'Sprache', subject: 'Fach', grade: 'Klasse', topic: 'Thema', choose: 'Thema wählen',
    subjects: { math: 'Mathematik', german: 'Deutsch', english: 'Englisch', biology: 'Biologie', physics: 'Physik', chemistry: 'Chemie', french: 'Französisch' },
    otherNotice: 'Die Themen dieses Fachs sind nicht nach Klassenstufen gefiltert. Bitte Eignung prüfen.',
    practice: 'Üben', challenge: 'Herausforderung', generated: 'KI-Aufgabenblatt', aiSource: 'KI-generierte Aufgabe; bitte vor Verwendung prüfen.', mode: 'Modus', option: 'Option',
    textHint: 'Antworten müssen mit einer hinterlegten Lösung übereinstimmen; Großschreibung und zusätzliche Leerzeichen zählen nicht.',
    generate: 'Übungsblatt erstellen', loading: 'Aufgaben werden geladen …',
    error: 'Aufgaben konnten nicht geladen werden. Ist der lokale API-Server gestartet und eine Internetverbindung vorhanden?',
    noTopics: 'Für diese Klasse sind keine Themen verfügbar.', empty: 'Keine unterstützten Aufgaben für dieses Thema gefunden. Bitte ein anderes Thema wählen.',
    previous: 'Zurück', next: 'Weiter', searchMore: 'Weiter suchen', page: 'Seite',
    noMore: 'Keine weiteren Aufgaben gefunden.', searchAgain: 'Bisher keine weiteren passenden Aufgaben gefunden. Du kannst weitersuchen.',
    check: 'Antworten prüfen', answer: 'Deine Antwort', correct: 'Richtig', incorrect: 'Noch nicht richtig', unanswered: 'Noch keine Antwort', retry: 'Erneut versuchen',
    manual: 'Vergleiche deine Lösung mit der Musterlösung.', show: 'Musterlösung anzeigen', hide: 'Musterlösung verbergen',
    print: 'Aufgaben drucken', printAnswers: 'Lösungen drucken', solutions: 'Lösungen',
    attribution: 'Quelle', adapted: 'Auswahl zusammengestellt aus Serlo; CC BY-SA 4.0.',
    original: 'Aufgabe und vollständige Lösung bei Serlo öffnen', count: 'Aufgaben',
  },
  en: {
    title: 'School practice', intro: 'Practise with Serlo exercises or start a challenge.',
    notice: 'Grade assignments are approximate, not the Berlin curriculum: grades 5–12 use Serlo’s Bavarian Gymnasium curriculum. Arithmetic topics for grades 1–4 are not filtered by grade. Please check suitability.',
    language: 'Language', subject: 'Subject', grade: 'Grade', topic: 'Topic', choose: 'Choose a topic',
    subjects: { math: 'Mathematics', german: 'German', english: 'English', biology: 'Biology', physics: 'Physics', chemistry: 'Chemistry', french: 'French' },
    otherNotice: 'Topics for this subject are not filtered by grade. Please check suitability.',
    practice: 'Practice', challenge: 'Challenge', generated: 'AI worksheet', aiSource: 'AI-generated exercise; review before use.', mode: 'Mode', option: 'Option',
    textHint: 'Answers must match a source-provided solution; capitalization and extra whitespace are ignored.',
    generate: 'Create worksheet', loading: 'Loading exercises …',
    error: 'Could not load exercises. Is the local API server running and the internet connected?',
    noTopics: 'No topics are available for this grade.', empty: 'No supported exercises found for this topic. Try another topic.',
    previous: 'Previous', next: 'Next', searchMore: 'Search more', page: 'Page',
    noMore: 'No more exercises found.', searchAgain: 'No further supported exercises found yet. You can continue searching.',
    check: 'Check answers', answer: 'Your answer', correct: 'Correct', incorrect: 'Not quite right', unanswered: 'Not answered yet', retry: 'Try again',
    manual: 'Compare your work with the model solution.', show: 'Show solution', hide: 'Hide solution',
    print: 'Print worksheet', printAnswers: 'Print answer key', solutions: 'Answer key',
    attribution: 'Source', adapted: 'Selection assembled from Serlo; CC BY-SA 4.0.',
    original: 'Open the exercise and full solution on Serlo', count: 'exercises',
  },
};

export default function App() {
  const [language, setLanguage] = useState('de');
  const [subject, setSubject] = useState('math');
  const [grade, setGrade] = useState(1);
  const [mode, setMode] = useState('practice');
  const [challengeActive, setChallengeActive] = useState(false);
  const [topics, setTopics] = useState(gradeTopics[1]);
  const [topic, setTopic] = useState('');
  const [pages, setPages] = useState([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [search, setSearch] = useState(null);
  const [noNew, setNoNew] = useState(false);
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState({});
  const [visibleSolutions, setVisibleSolutions] = useState({});
  const [status, setStatus] = useState('idle');
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [topicsRetry, setTopicsRetry] = useState(0);
  const [printAnswers, setPrintAnswers] = useState(false);
  const requestRef = useRef(null);
  const exercises = pages[pageIndex] || [];
  const t = translations[language];

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const controller = new AbortController();
    if (requestRef.current) requestRef.current.abort();
    setTopic('');
    setPages([]);
    setPageIndex(0);
    setSearch(null);
    setNoNew(false);
    setStatus('idle');
    if (subject === 'math' && gradeTopics[grade]) {
      setTopics(gradeTopics[grade]);
      setTopicsLoading(false);
    } else {
      setTopics([]);
      setTopicsLoading(true);
      fetchTopic(subject === 'math' ? gradeRoots[grade] : subjectRoots[subject], controller.signal).then(result => {
        if (controller.signal.aborted) return;
        setTopics(result.nodes.filter(node => node.__typename === 'TaxonomyTerm' && node.trashed === false));
        setTopicsLoading(false);
      }).catch(error => {
        if (!controller.signal.aborted) {
          console.error(error);
          setStatus('error');
          setTopicsLoading(false);
        }
      });
    }
    return () => controller.abort();
  }, [grade, subject, topicsRetry]);

  useEffect(() => () => {
    if (requestRef.current) requestRef.current.abort();
  }, []);

  useEffect(() => {
    const resetPrint = () => setPrintAnswers(false);
    window.addEventListener('afterprint', resetPrint);
    return () => window.removeEventListener('afterprint', resetPrint);
  }, []);

  function requestPage(currentSearch, nextIndex) {
    const controller = new AbortController();
    requestRef.current = controller;
    setStatus('loading');
    loadExercisePage(currentSearch, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setSearch(result.search);
      setNoNew(result.exercises.length === 0 && result.searchLimitReached);
      if (result.exercises.length) {
        setPages(current => [...current, result.exercises]);
        setPageIndex(nextIndex);
        setStatus('ready');
      } else {
        setStatus(nextIndex === 0 && !hasMoreExercises(result.search) ? 'empty' : 'ready');
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error(error);
        setStatus('error');
      }
    });
  }

  function generate() {
    if (requestRef.current) requestRef.current.abort();
    const newSearch = createExerciseSearch(Number(topic));
    setPages([]);
    setPageIndex(0);
    setSearch(newSearch);
    setNoNew(false);
    setAnswers({});
    setChecked({});
    setVisibleSolutions({});
    requestPage(newSearch, 0);
  }

  function nextPage() {
    if (pageIndex + 1 < pages.length) {
      setPageIndex(pageIndex + 1);
    } else if (hasMoreExercises(search)) {
      requestPage(search, pages.length);
    }
  }

  function print(withAnswers) {
    setPrintAnswers(withAnswers);
    window.setTimeout(() => window.print(), 0);
  }

  return <main className={printAnswers ? 'answer-key' : 'worksheet'}>
    <header>
      <div className="brand">
        <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <rect width="48" height="48" rx="14" fill="#176fa8" />
          <path d="M10 15c5-2 10-1 14 2 4-3 9-4 14-2v17c-5-2-10-1-14 2-4-3-9-4-14-2z" fill="#fff" />
          <path d="M24 17v17" stroke="#176fa8" strokeWidth="2" />
          <circle cx="37" cy="10" r="4" fill="#ffcc5c" />
        </svg>
        <span>Lernzeit</span>
      </div>
      <label className="language">{t.language}
        <select value={language} onChange={event => setLanguage(event.target.value)}>
          <option value="de">Deutsch</option><option value="en">English</option>
        </select>
      </label>
      <div className="hero-copy">
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
      </div>
      <div className="hero-art" aria-hidden="true">
        <img src={readingIllustration} alt="" />
      </div>
      <p className="notice">{subject === 'math' ? t.notice : t.otherNotice}</p>
    </header>
    <section className="controls setup-controls">
      <label><span className="control-label"><BookOpen aria-hidden="true" />{t.subject}</span>
        <select value={subject} disabled={challengeActive} onChange={event => setSubject(event.target.value)}>
          {Object.entries(t.subjects).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label><span className="control-label"><GraduationCap aria-hidden="true" />{t.grade}</span>
        <select value={grade} disabled={challengeActive} onChange={event => setGrade(Number(event.target.value))}>
          {Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
        </select>
      </label>
      <label><span className="control-label"><ClipboardList aria-hidden="true" />{t.topic}</span>
        <select value={topic} disabled={topicsLoading || challengeActive} onChange={event => {
          if (requestRef.current) requestRef.current.abort();
          setTopic(event.target.value);
          setPages([]);
          setPageIndex(0);
          setSearch(null);
          setNoNew(false);
          setStatus('idle');
        }}>
          <option value="">{t.choose}</option>
          {topics.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <label><span className="control-label"><Target aria-hidden="true" />{t.mode}</span>
        <select value={mode} disabled={challengeActive} onChange={event => {
          if (requestRef.current) requestRef.current.abort();
          setStatus('idle');
          setMode(event.target.value);
        }}>
          <option value="practice">{t.practice}</option><option value="challenge">{t.challenge}</option><option value="generated">{t.generated}</option>
        </select>
      </label>
      {mode === 'practice' && <button disabled={!topic || status === 'loading'} onClick={generate}><Sparkles aria-hidden="true" />{t.generate}</button>}
    </section>
    {topic && !challengeActive && <TopicVideos key={topic} topic={Number(topic)} language={language} />}
    {mode === 'challenge' && topic && <Challenge key={`${subject}-${grade}-${topic}`} topic={Number(topic)}
      language={language} t={t} onActiveChange={setChallengeActive} />}
    {mode === 'challenge' && topicsLoading && <p role="status">{t.loading}</p>}
    {mode === 'challenge' && !topicsLoading && !topics.length && status !== 'error' && <p>{t.noTopics}</p>}
    {mode === 'challenge' && status === 'error' && <div role="alert"><p>{t.error}</p>
      <button onClick={() => setTopicsRetry(value => value + 1)}>{t.retry}</button>
    </div>}
    {mode === 'generated' && topic && <GeneratedSheet key={`${subject}-${grade}-${topic}`}
      subject={subject} grade={grade} topic={topics.find(item => String(item.id) === topic)?.title || ''}
      language={language} t={t} onActiveChange={setChallengeActive} challengeActive={challengeActive} print={print} />}
    {mode === 'generated' && topicsLoading && <p role="status">{t.loading}</p>}
    {mode === 'generated' && !topicsLoading && !topics.length && status !== 'error' && <p>{t.noTopics}</p>}
    {mode === 'generated' && status === 'error' && <div role="alert"><p>{t.error}</p>
      <button onClick={() => setTopicsRetry(value => value + 1)}>{t.retry}</button>
    </div>}
    {mode === 'practice' && <>
    {(topicsLoading || status === 'loading') && <p role="status">{t.loading}</p>}
    {status === 'error' && <div role="alert"><p>{t.error}</p>
      <button onClick={() => search ? requestPage(search, pages.length) : setTopicsRetry(value => value + 1)}>{t.retry}</button>
    </div>}
    {!topicsLoading && !topics.length && status !== 'error' && <p>{t.noTopics}</p>}
    {status === 'empty' && <p role="status">{t.empty}</p>}
    {noNew && status !== 'loading' && pageIndex === Math.max(0, pages.length - 1) && <p role="status">{t.searchAgain}</p>}
    {exercises.length > 0 && <>
      <div className="controls">
        <button onClick={() => setChecked(current => ({
          ...current, ...Object.fromEntries(exercises.map(exercise => [exercise.id, true])),
        }))}><CheckCircle aria-hidden="true" />{t.check}</button>
        <button onClick={() => print(false)}><Printer aria-hidden="true" />{t.print}</button>
        <button onClick={() => print(true)}><Printer aria-hidden="true" />{t.printAnswers}</button>
      </div>
      <h2>{printAnswers ? t.solutions : `${t.grade} ${grade} · ${t.page} ${pageIndex + 1} · ${exercises.length} ${t.count}`}</h2>
      <ol className="exercises">
        {exercises.map(exercise => <li key={exercise.id}>
          {exercise.group && <Content node={exercise.group} />}
          <Content node={exercise.content} />
          <div className="response">
            {exercise.answers.length ? <>
              <Answer exercise={exercise} value={answers[exercise.id] || ''} label={t.answer} optionLabel={t.option} onChange={value => {
                setAnswers({ ...answers, [exercise.id]: value });
                setChecked(current => ({ ...current, [exercise.id]: false }));
              }} />
              {exercise.answerType === 'text' && <p>{t.textHint}</p>}
              {checked[exercise.id] && <strong role="status">{!(answers[exercise.id] || '').trim() ? t.unanswered : matchesExerciseAnswer(exercise, answers[exercise.id]) ? t.correct : t.incorrect}</strong>}
            </> : <p>{t.manual}</p>}
          </div>
          <div className="solution">
            <button className="solution-toggle" onClick={() => setVisibleSolutions({ ...visibleSolutions, [exercise.id]: !visibleSolutions[exercise.id] })}>
              {visibleSolutions[exercise.id] ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              {visibleSolutions[exercise.id] ? t.hide : t.show}
            </button>
            <div className={visibleSolutions[exercise.id] ? 'solution-content visible' : 'solution-content'}>
              <Solution exercise={exercise} />
            </div>
          </div>
          <p className="attribution">{t.attribution}: <a href={exercise.source} target="_blank" rel="noreferrer">{exercise.title}</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · {t.original}</p>
        </li>)}
      </ol>
      <p>{t.adapted}</p>
    </>}
    {(pages.length > 0 || (search && hasMoreExercises(search))) && <nav className="controls" aria-label={t.page}>
      <button disabled={pageIndex === 0 || status === 'loading'} onClick={() => setPageIndex(pageIndex - 1)}><ChevronLeft aria-hidden="true" />{t.previous}</button>
      {pages.length > 0 && <span>{t.page} {pageIndex + 1}</span>}
      <button disabled={status === 'loading' || (pageIndex + 1 >= pages.length && (status === 'error' || !hasMoreExercises(search)))} onClick={nextPage}>
        {pages.length ? t.next : t.searchMore}
        <ChevronRight aria-hidden="true" />
      </button>
    </nav>}
    {pages.length > 0 && pageIndex === pages.length - 1 && search && !hasMoreExercises(search) && status !== 'loading' && <p role="status">{t.noMore}</p>}
    </>}
    <SupplementalResources language={language} subjectName={translations.de.subjects[subject]} grade={grade} />
  </main>;
}
