import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle, Printer, Sparkles } from 'lucide-react';
import Challenge from './Challenge';

const translations = {
  de: {
    intro: 'Erstelle ein Aufgabenblatt mit KI. Eine erwachsene Person muss jede Aufgabe und Antwort vor der Verwendung prüfen und bei Bedarf korrigieren.',
    privacy: 'An den konfigurierten KI-Anbieter werden nur Fach, Klasse, Thema, Sprache und Anzahl gesendet – keine Antworten der Lernenden.',
    count: 'Anzahl der Aufgaben', generate: 'Aufgaben generieren', loading: 'Aufgaben werden generiert. Dies kann mehrere Minuten dauern, besonders beim ersten Laden des Modells …',
    cancel: 'Abbrechen', error: 'Aufgaben konnten nicht generiert werden.', retry: 'Erneut versuchen',
    review: 'Aufgaben und Lösungen prüfen', question: 'Aufgabe', choice: 'Antwort', correct: 'Richtige Antwort',
    explanation: 'Erklärung', invalid: 'Bitte alle Felder ausfüllen und vier unterschiedliche Antworten angeben.',
    practice: 'Zurück zum Üben', test: 'Test starten', edit: 'Aufgaben prüfen und bearbeiten (Erwachsene)',
    print: 'Aufgabenblatt drucken', printKey: 'Lösungen drucken', check: 'Antworten prüfen',
    result: 'Ergebnis', points: 'Punkte', answerKey: 'Lösungen', correctLabel: 'Richtige Antwort',
    printedNote: 'KI-generierte Aufgaben. Vor Verwendung durch eine erwachsene Person prüfen.',
  },
  en: {
    intro: 'Create a worksheet with AI. An adult must check every question and answer and correct mistakes before use.',
    privacy: 'Only subject, grade, topic, language, and count are sent to the configured AI provider—not learners’ answers.',
    count: 'Number of questions', generate: 'Generate questions', loading: 'Generating questions. This can take several minutes, especially when first loading the model …',
    cancel: 'Cancel', error: 'Questions could not be generated.', retry: 'Try again',
    review: 'Review questions and answers', question: 'Question', choice: 'Choice', correct: 'Correct answer',
    explanation: 'Explanation', invalid: 'Complete every field and provide four different choices.',
    practice: 'Back to practice', test: 'Start test', edit: 'Review and edit questions (adult)',
    print: 'Print worksheet', printKey: 'Print answer key', check: 'Check answers',
    result: 'Result', points: 'points', answerKey: 'Answer key', correctLabel: 'Correct answer',
    printedNote: 'AI-generated questions. An adult must review them before use.',
  },
};

function isValidQuestion(question) {
  return question && typeof question.prompt === 'string' && question.prompt.trim().length > 0
    && question.prompt.length <= 1200 && Array.isArray(question.choices) && question.choices.length === 4
    && question.choices.every(choice => typeof choice === 'string' && choice.trim().length > 0 && choice.length <= 300)
    && new Set(question.choices.map(choice => choice.trim().toLocaleLowerCase())).size === 4
    && Number.isInteger(question.answerIndex) && question.answerIndex >= 0 && question.answerIndex < 4
    && typeof question.explanation === 'string' && question.explanation.trim().length > 0 && question.explanation.length <= 1200;
}

function text(value) {
  return { plugin: 'text', state: [{ type: 'p', children: [{ text: value }] }] };
}

export default function GeneratedSheet({ subject, grade, topic, language, t, onActiveChange, challengeActive, print }) {
  const m = translations[language];
  const [count, setCount] = useState(8);
  const [phase, setPhase] = useState('idle');
  const [questions, setQuestions] = useState([]);
  const [responses, setResponses] = useState({});
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const valid = questions.length >= 7 && questions.length <= 10 && questions.every(isValidQuestion);

  useEffect(() => () => {
    if (request.current) request.current.abort();
  }, []);

  async function generate() {
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setPhase('loading');
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ subject, grade, topic, count, language }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `${m.error} (HTTP ${response.status})`);
      if (!Array.isArray(result.questions) || result.questions.length !== count || !result.questions.every(isValidQuestion)) {
        throw new Error(m.error);
      }
      if (controller.signal.aborted) return;
      setQuestions(result.questions);
      setResponses({});
      setChecked(false);
      setPhase('practice');
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure.message);
        setPhase('error');
      }
    }
  }

  function updateQuestion(index, changes) {
    setQuestions(current => current.map((question, i) => i === index ? { ...question, ...changes } : question));
  }

  const exercises = questions.map((question, index) => ({
    id: `ai-${index}`, content: text(question.prompt), answerType: 'choice',
    choices: question.choices.map(text), answers: [String(question.answerIndex)],
    solution: text(question.explanation),
  }));
  const score = questions.filter((question, index) => responses[index] === question.answerIndex).length;

  return <section className="generated-sheet">
    <div className="generated-ui">
      <h2>{t.generated}</h2>
      <p className="notice">{m.intro}</p>
      <p>{m.privacy}</p>
      {['idle', 'error'].includes(phase) && <>
        <label>{m.count} <select value={count} onChange={event => setCount(Number(event.target.value))}>
          {[7, 8, 9, 10].map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>{' '}
        <button onClick={generate}><Sparkles aria-hidden="true" />{phase === 'error' ? m.retry : m.generate}</button>
      </>}
      {phase === 'loading' && <p role="status">{m.loading} <button onClick={() => {
        request.current.abort();
        setPhase('idle');
      }}>{m.cancel}</button></p>}
      {phase === 'error' && <p role="alert">{m.error} {error}</p>}
      {phase === 'review' && <>
        <h3>{m.review}</h3>
        <ol className="exercises review-questions">
          {questions.map((question, index) => <li key={index}>
            <label>{m.question} {index + 1}
              <textarea value={question.prompt} maxLength={1200} onChange={event => updateQuestion(index, { prompt: event.target.value })} />
            </label>
            <fieldset><legend>{m.correct}</legend>
              {question.choices.map((choice, choiceIndex) => <div className="review-choice" key={choiceIndex}>
                <input type="radio" name={`correct-${index}`} aria-label={`${m.correct}: ${m.choice} ${choiceIndex + 1}`}
                  checked={question.answerIndex === choiceIndex} onChange={() => updateQuestion(index, { answerIndex: choiceIndex })} />
                <label>{m.choice} {choiceIndex + 1}
                  <input value={choice} maxLength={300} onChange={event => {
                    const choices = [...question.choices];
                    choices[choiceIndex] = event.target.value;
                    updateQuestion(index, { choices });
                  }} />
                </label>
              </div>)}
            </fieldset>
            <label>{m.explanation}
              <textarea value={question.explanation} maxLength={1200} onChange={event => updateQuestion(index, { explanation: event.target.value })} />
            </label>
          </li>)}
        </ol>
        {!valid && <p role="alert">{m.invalid}</p>}
        <div className="controls">
          <button disabled={!valid} onClick={() => { setResponses({}); setChecked(false); setPhase('practice'); }}>{m.practice}</button>
          <button disabled={!valid} onClick={() => setPhase('test')}>{m.test}</button>
          <button disabled={!valid} onClick={() => print(false)}><Printer aria-hidden="true" />{m.print}</button>
          <button disabled={!valid} onClick={() => print(true)}><Printer aria-hidden="true" />{m.printKey}</button>
        </div>
      </>}
      {phase === 'practice' && <>
        <div className="controls">
          <button onClick={() => setPhase('review')}>{m.edit}</button>
          <button onClick={() => setPhase('test')}>{m.test}</button>
          <button onClick={() => print(false)}><Printer aria-hidden="true" />{m.print}</button>
          <button onClick={() => print(true)}><Printer aria-hidden="true" />{m.printKey}</button>
        </div>
        <ol className="exercises">
          {questions.map((question, index) => <li key={index}>
            <p className="generated-text">{question.prompt}</p>
            <fieldset><legend>{t.answer}</legend>
              {question.choices.map((choice, choiceIndex) => <label className="generated-choice" key={choiceIndex}>
                <input type="radio" name={`practice-${index}`} checked={responses[index] === choiceIndex} onChange={() => {
                  setResponses(current => ({ ...current, [index]: choiceIndex }));
                  setChecked(false);
                }} />
                {choice}
              </label>)}
            </fieldset>
            {checked && <><strong>{responses[index] === undefined ? t.unanswered : responses[index] === question.answerIndex ? t.correct : t.incorrect}</strong>
              {responses[index] !== undefined && <><p>{m.correctLabel}: {question.choices[question.answerIndex]}</p><p>{question.explanation}</p></>}</>}
          </li>)}
        </ol>
        <button onClick={() => setChecked(true)}><CheckCircle aria-hidden="true" />{m.check}</button>
        {checked && <p role="status">{m.result}: {score} / {questions.length} {m.points}</p>}
      </>}
      {phase === 'test' && <>
        {!challengeActive && <div className="controls">
          <button onClick={() => setPhase('practice')}>{m.practice}</button>
          <button onClick={() => setPhase('review')}>{m.edit}</button>
        </div>}
        <Challenge topic={0} language={language} t={t} initialQuestions={exercises} onActiveChange={onActiveChange} />
      </>}
    </div>
    {questions.length > 0 && <div className="generated-print">
      <h2>{t.subjects[subject]} · {t.grade} {grade} · {topic}</h2>
      <p>{m.printedNote}</p>
      <ol className="exercises">
        {questions.map((question, index) => <li key={index}>
          <p className="generated-text">{question.prompt}</p>
          <ol type="A">{question.choices.map((choice, choiceIndex) => <li key={choiceIndex}>{choice}</li>)}</ol>
          <div className="print-correct"><strong>{m.correctLabel}: {question.choices[question.answerIndex]}</strong><p>{question.explanation}</p></div>
        </li>)}
      </ol>
    </div>}
  </section>;
}
