import { opportunitiesData } from './programs.js';

const toggleBtn = document.getElementById('chat-toggle');
const popup = document.getElementById('chat-popup');
const closeBtn = document.getElementById('chat-close');
const form = document.getElementById('chat-form');
const input = document.getElementById('chat-input');
const messages = document.getElementById('chat-messages');
const chipsContainer = document.getElementById('chat-chips');

toggleBtn.addEventListener('click', () => {
  popup.classList.toggle('hidden');
  if (!popup.classList.contains('hidden')) {
    input.focus();
  }
});

closeBtn.addEventListener('click', () => popup.classList.add('hidden'));

const compactData = opportunitiesData
  .filter(op => op.isOpen)
  .map(({ id, name, category, city, hours, age, commitment, bgCheck, training, schedule, description, responsibilities }) => ({
    id, name, category, city, hours, age, commitment, bgCheck, training, schedule, description, responsibilities
  }));

// Safe HTML escaper so user input or raw text can't break layout
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Convert basic Markdown (**bold**, bullets, line breaks) into clean HTML
function formatMarkdown(text) {
  let html = escapeHtml(text);

  // Bold: **text** -> <strong>text</strong>
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  const lines = html.split('\n');
  let output = [];
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (/^[-*]\s+/.test(line)) {
      if (!inList) {
        output.push('<ul class="chat-list">');
        inList = true;
      }
      const content = line.replace(/^[-*]\s+/, '');
      output.push(`<li>${content}</li>`);
    } else {
      if (inList) {
        output.push('</ul>');
        inList = false;
      }
      if (line.length > 0) {
        output.push(`<p>${line}</p>`);
      }
    }
  }

  if (inList) output.push('</ul>');
  return output.join('');
}

function addMessage(text, sender, isHtml = false) {
  const div = document.createElement('div');
  div.className = `msg ${sender}`;
  if (isHtml) {
    div.innerHTML = text;
  } else {
    div.textContent = text;
  }
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return div;
}

function addTypingIndicator() {
  const div = document.createElement('div');
  div.className = 'msg bot typing';
  div.innerHTML = '<span></span><span></span><span></span>';
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return div;
}

async function sendQuestion(question) {
  if (!question) return;

  if (chipsContainer) chipsContainer.remove();

  addMessage(question, 'user');
  input.value = '';
  const loadingMsg = addTypingIndicator();

  try {
    const res = await fetch('/.netlify/functions/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, opportunities: compactData })
    });
    const data = await res.json();
    const reply = data.reply || 'Sorry, I could not find an answer.';
    loadingMsg.classList.remove('typing');
    loadingMsg.innerHTML = formatMarkdown(reply);
  } catch (err) {
    loadingMsg.classList.remove('typing');
    loadingMsg.textContent = 'Connection error. Please try again.';
  }
  messages.scrollTop = messages.scrollHeight;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  sendQuestion(input.value.trim());
});

if (chipsContainer) {
  chipsContainer.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      sendQuestion(chip.dataset.query);
    });
  });
}