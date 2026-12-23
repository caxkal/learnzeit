import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import TopicVideos from './TopicVideos';

it('loads a YouTube player only after a click and reports unavailable topics', () => {
  const div = document.createElement('div');
  document.body.appendChild(div);
  act(() => { ReactDOM.render(<TopicVideos topic={1292} language="en" />, div); });
  expect(div.querySelector('iframe')).toBeNull();
  act(() => { div.querySelector('button').click(); });
  expect(div.querySelector('iframe').src).toBe('https://www.youtube-nocookie.com/embed/p7vgybC1zA0');
  act(() => { ReactDOM.render(<TopicVideos topic={1295} language="en" />, div); });
  expect(div.querySelector('iframe')).toBeNull();
  expect(div.textContent).toContain('No video has been selected');
  act(() => { ReactDOM.unmountComponentAtNode(div); });
  div.remove();
});
