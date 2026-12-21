import { opportunitiesData } from './programs.js';

const toggleBtn = document.getElementById('chat-toggle');
const popup = document.getElementById('chat-popup');
const closeBtn = document.getElementById('chat-close');
const form = document.getElementById('chat-form');
const input = document.getElementById('chat-input');
const messages = document.getElementById('chat-messages');

toggleBtn.addEventListener('click', () => popup.classList.toggle('hidden'));
closeBtn.addEventListener('click', () => popup.classList.add('hidden'));

// Strip unused fields (like coords/imageSrc) to keep the payload tiny and fast
const compactData = opportunitiesData
  .filter(op => op.isOpen)
  .map(({ id, name, category, city, hours, age, commitment, bgCheck, training, schedule, description, responsibilities }) => ({
    id, name, category, city, hours, age, commitment, bgCheck, training, schedule, description, responsibilities
  }));

function addMessage(text, sender) {
  const div = document.createElement('div');
  div.className = `msg ${sender}`;
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const question = input.value.trim();
  if (!question) return;

  addMessage(question, 'user');
  input.value = '';
  addMessage('Searching opportunities...', 'bot');
  const loadingMsg = messages.lastElementChild;

  try {
    const res = await fetch('/.netlify/functions/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, opportunities: compactData })
    });
    const data = await res.json();
    loadingMsg.textContent = data.reply || 'Sorry, I could not find an answer.';
  } catch (err) {
    loadingMsg.textContent = 'Connection error. Please try again.';
  }
});