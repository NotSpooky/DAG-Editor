// The page of the app: what its buttons ask the backend for, and where the answers go.

import { invoke, listen } from './espuki.js';

// Writes what a request gives, or why it failed, in an element of the page.
async function show(id, request) {
  const output = document.getElementById(id);
  try {
    output.textContent = await request;
  } catch (failure) {
    output.textContent = failure.message;
  }
}

document.getElementById('greet').addEventListener('submit', (submission) => {
  submission.preventDefault();
  show('greeting', invoke('greet', document.getElementById('name').value));
});

document.getElementById('countdown').addEventListener('submit', (submission) => {
  submission.preventDefault();
  show('left', invoke('count down', document.getElementById('seconds').valueAsNumber));
});

listen('tick', (left) => {
  document.getElementById('left').textContent = left;
});
