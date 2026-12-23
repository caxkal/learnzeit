import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { resolveLink } from '../exercises';

function renderText(node, key) {
  if (node.type === 'math') {
    const html = katex.renderToString(node.src.replace(/\u200b/g, ''), {
      displayMode: !node.inline, throwOnError: false, trust: false,
    });
    return <span key={key} dangerouslySetInnerHTML={{ __html: html }} />;
  }
  if (typeof node.text === 'string') return <React.Fragment key={key}>{node.text}</React.Fragment>;
  const children = node.children.map(renderText);
  if (node.type === 'a') return <a key={key} href={resolveLink(node.href)} target="_blank" rel="noreferrer">{children}</a>;
  const tag = ['h1', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote'].includes(node.type) ? node.type : node.type === 'p' ? 'div' : 'span';
  return React.createElement(tag, { key }, children);
}

export function Content({ node }) {
  if (node.plugin === 'rows') return <>{node.state.map((row, i) => <Content key={i} node={row} />)}</>;
  return <>{node.state.map(renderText)}</>;
}

export function Answer({ exercise, value, onChange, disabled, label, optionLabel }) {
  if (exercise.answerType === 'choice') {
    return <fieldset disabled={disabled}><legend>{label}</legend>
      {exercise.choices.map((choice, index) => {
        const id = `choice-${exercise.id}-${index}`;
        return <div key={id} className="choice">
          <input id={id} type="radio" name={`choice-${exercise.id}`} value={String(index)} aria-describedby={`${id}-text`}
            checked={value === String(index)} onChange={event => onChange(event.target.value)} />
          <label htmlFor={id}>{optionLabel} {index + 1}</label>
          <div id={`${id}-text`}><Content node={choice} /></div>
        </div>;
      })}
    </fieldset>;
  }
  return <label>{label} <input value={value} disabled={disabled}
    onChange={event => onChange(event.target.value)}
    inputMode={exercise.answerType === 'text' ? 'text' : 'decimal'} /></label>;
}

export function Solution({ exercise }) {
  return <>
    {exercise.solution && <Content node={exercise.solution} />}
    {exercise.answerType === 'choice'
      ? exercise.answers.map(index => <Content key={index} node={exercise.choices[Number(index)]} />)
      : exercise.answers.length > 0 && <p>{exercise.answers.join(' / ')}</p>}
  </>;
}
