import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, Clock, RotateCcw, Sparkles } from 'lucide-react';
import { createExerciseSearch, hasMoreExercises, loadExercisePage, matchesExerciseAnswer } from '../exercises';
import { Answer, Content, Solution } from './ExerciseContent';

const messages = {
  de: {
    intro: '7–10 Aufgaben, je 1 Punkt. Nach dem Laden hast du 40 Minuten. Nicht automatisch auswertbare Aufgaben müssen selbst bewertet werden.',
    start: 'Herausforderung starten', searching: 'Aufgaben werden gesucht …', continue: 'Weitersuchen',
    insufficient: 'Noch nicht genügend unterstützte Aufgaben gefunden:', need: 'Mindestens 7 werden benötigt.',
    exhausted: 'Keine weiteren Aufgaben verfügbar. Bitte ein anderes Thema wählen.',
    more: 'Die Suche kann fortgesetzt werden.', error: 'Die Aufgaben konnten nicht geladen werden. Bitte erneut versuchen.',
    cancel: 'Abbrechen', time: 'Verbleibende Zeit', submit: 'Jetzt abgeben', result: 'Ergebnis',
    points: 'Punkte', pending: 'noch manuell zu bewerten', final: 'Endergebnis', review: 'Selbst bewerten',
    markCorrect: 'Richtig', markIncorrect: 'Falsch', answer: 'Deine Antwort', noAnswer: 'Keine Antwort',
    timedOut: 'Die Zeit ist abgelaufen. Die Antworten wurden automatisch abgegeben.',
    restart: 'Neue Herausforderung', warning: 'Beim Abbrechen oder Neuladen geht der Fortschritt verloren.',
  },
  en: {
    intro: '7–10 exercises, 1 point each. You have 40 minutes after loading. Exercises that cannot be checked automatically require self-review.',
    start: 'Start challenge', searching: 'Searching for exercises …', continue: 'Continue searching',
    insufficient: 'Not enough supported exercises found yet:', need: 'At least 7 are required.',
    exhausted: 'No more exercises available. Please choose another topic.',
    more: 'You can continue searching.', error: 'Exercises could not be loaded. Please try again.',
    cancel: 'Cancel', time: 'Time remaining', submit: 'Submit now', result: 'Result',
    points: 'points', pending: 'awaiting manual review', final: 'Final result', review: 'Self-review',
    markCorrect: 'Correct', markIncorrect: 'Incorrect', answer: 'Your answer', noAnswer: 'No answer',
    timedOut: 'Time is up. Your answers were submitted automatically.',
    restart: 'New challenge', warning: 'Cancelling or reloading loses your progress.',
  },
};

const DURATION = 40 * 60 * 1000;

export default function Challenge({ topic, language, t, onActiveChange, initialQuestions }) {
  const m = messages[language];
  const [phase, setPhase] = useState('idle');
  const [search, setSearch] = useState(null);
  const [found, setFound] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [reviews, setReviews] = useState({});
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const request = useRef(null);
  const target = useRef(7);

  useEffect(() => () => {
    if (request.current) request.current.abort();
  }, []);

  useEffect(() => {
    if (phase !== 'active') return undefined;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) {
        setTimedOut(true);
        setPhase('review');
        onActiveChange(false);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase, deadline, onActiveChange]);

  function begin(items) {
    const start = Date.now();
    setQuestions(items);
    setAnswers({});
    setReviews({});
    setTimedOut(false);
    setNow(start);
    setDeadline(start + DURATION);
    setPhase('active');
    onActiveChange(true);
  }

  function searchBatch(currentSearch, previous) {
    const controller = new AbortController();
    request.current = controller;
    setPhase('loading');
    loadExercisePage(currentSearch, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      const items = [...previous, ...result.exercises];
      setSearch(result.search);
      setFound(items);
      if (items.length >= 7) {
        begin(items.slice(0, target.current));
      } else {
        setPhase(hasMoreExercises(result.search) ? 'more' : 'insufficient');
      }
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error(error);
        setPhase('error');
      }
    });
  }

  function start() {
    if (initialQuestions) {
      begin(initialQuestions);
      return;
    }
    target.current = 7 + Math.floor(Math.random() * 4);
    const next = createExerciseSearch(topic);
    setSearch(next);
    setFound([]);
    searchBatch(next, []);
  }

  function submit(expired) {
    setTimedOut(expired);
    setPhase('review');
    onActiveChange(false);
  }

  function changeAnswer(id, value) {
    if (Date.now() >= deadline) {
      submit(true);
      return;
    }
    setAnswers(current => ({ ...current, [id]: value }));
  }

  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const manual = question => question.answerType === 'manual' || !question.answers.length;
  const pending = questions.filter(question => manual(question) && reviews[question.id] === undefined).length;
  const score = questions.filter(question => manual(question)
    ? reviews[question.id] === true
    : matchesExerciseAnswer(question, answers[question.id] || '')).length;

  return <section className="challenge">
    <h2>{t.challenge}</h2>
    <p>{m.intro}</p><p>{m.warning}</p>
    {phase === 'idle' && <button onClick={start}><Sparkles aria-hidden="true" />{m.start}</button>}
    {phase === 'loading' && <p role="status">{m.searching} <button onClick={() => {
      request.current.abort();
      setPhase('idle');
    }}>{m.cancel}</button></p>}
    {['more', 'insufficient'].includes(phase) && <div role="status">
      <p>{m.insufficient} {found.length}. {m.need}</p>
      <p>{phase === 'more' ? m.more : m.exhausted}</p>
      {phase === 'more' && <button onClick={() => searchBatch(search, found)}>{m.continue}</button>}
    </div>}
    {phase === 'error' && <div role="alert"><p>{m.error}</p>
      <button onClick={() => searchBatch(search, found)}>{t.retry}</button>
    </div>}
    {phase === 'active' && <div className="controls">
      <strong role="timer"><Clock aria-hidden="true" />{m.time}: {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</strong>
      <button onClick={() => submit(Date.now() >= deadline)}><CheckCircle aria-hidden="true" />{m.submit}</button>
      <button onClick={() => { setPhase('idle'); onActiveChange(false); }}>{m.cancel}</button>
    </div>}
    {phase === 'review' && <>
      {timedOut && <p role="status">{m.timedOut}</p>}
      <h3>{pending ? m.result : m.final}: {score} / {questions.length} {m.points}</h3>
      {pending > 0 && <p>{pending} {m.pending}</p>}
      <button onClick={start}><RotateCcw aria-hidden="true" />{m.restart}</button>
    </>}
    {['active', 'review'].includes(phase) && <ol className="exercises">
      {questions.map(question => <li key={question.id}>
        {question.group && <Content node={question.group} />}
        <Content node={question.content} />
        <div className="response">
          {manual(question) ? phase === 'active'
            ? <label>{m.answer} <textarea value={answers[question.id] || ''}
              onChange={event => changeAnswer(question.id, event.target.value)} /></label>
            : <p>{m.answer}: {answers[question.id] || m.noAnswer}</p>
            : <Answer exercise={question} value={answers[question.id] || ''} disabled={phase !== 'active'}
              label={m.answer} optionLabel={t.option} onChange={value => changeAnswer(question.id, value)} />}
          {question.answerType === 'text' && phase === 'active' && <p>{t.textHint}</p>}
        </div>
        {phase === 'review' && <>
          {!manual(question) && <strong>{!answers[question.id] ? t.unanswered : matchesExerciseAnswer(question, answers[question.id]) ? t.correct : t.incorrect}</strong>}
          <div className="solution-content visible"><Solution exercise={question} /></div>
          {manual(question) && <fieldset><legend>{m.review}</legend>
            {[true, false].map(correct => <label key={String(correct)}>
              <input type="radio" name={`review-${question.id}`} checked={reviews[question.id] === correct}
                onChange={() => setReviews(current => ({ ...current, [question.id]: correct }))} />
              {correct ? m.markCorrect : m.markIncorrect}
            </label>)}
          </fieldset>}
        </>}
        <p className="attribution">{question.source
          ? <>{t.attribution}: <a href={question.source} target="_blank" rel="noreferrer">{question.title}</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></>
          : t.aiSource}</p>
      </li>)}
    </ol>}
  </section>;
}
