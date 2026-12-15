// Чат с ИИ-стилистом в плавающем окне. Запросы идут на серверную функцию /api/chat.
import { QUICK_PROMPTS, MAX_MESSAGE_LENGTH } from './config.js';
import { sanitizeConfig } from './state.js';

async function requestAdvice(message, state, history) {
  let response;
  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, state, history }),
    });
  } catch {
    throw new Error('Нет соединения с сервером. Проверьте интернет и попробуйте снова.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'ИИ-стилист временно недоступен.');
  return data;
}

export function initChat(store) {
  const drawer = document.querySelector('#chat');
  const toggleBtn = document.querySelector('#ai-toggle');
  const closeBtn = document.querySelector('#ai-close');
  const messages = document.querySelector('#messages');
  const input = document.querySelector('#chat-input');
  const sendButton = document.querySelector('#send');
  const quick = document.querySelector('#quick');
  const history = [];

  const setOpen = (open) => {
    drawer.hidden = !open;
    toggleBtn.hidden = open;
    toggleBtn.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  };

  toggleBtn.onclick = () => setOpen(true);
  closeBtn.onclick = () => setOpen(false);

  function addMessage(role, text, config = null) {
    const node = document.createElement('div');
    node.className = `msg ${role}`;
    node.textContent = text;
    if (config && Object.keys(config).length) {
      const apply = document.createElement('button');
      apply.className = 'btn on apply';
      apply.type = 'button';
      apply.textContent = 'Применить стиль';
      apply.onclick = () => store.update(config);
      node.append(apply);
    }
    messages.append(node);
    messages.scrollTop = messages.scrollHeight;
    return node;
  }

  async function send(text) {
    const message = text.trim();
    if (!message) return addMessage('ai error', 'Введите сообщение для стилиста.');
    if (message.length > MAX_MESSAGE_LENGTH) return addMessage('ai error', `Максимум ${MAX_MESSAGE_LENGTH} символов.`);

    addMessage('user', message);
    input.value = '';
    sendButton.disabled = true;
    const waiting = addMessage('ai', 'Подбираю образ…');
    waiting.classList.add('typing');
    try {
      const data = await requestAdvice(message, store.get(), history.slice(-6));
      waiting.remove();
      addMessage('ai', data.reply, sanitizeConfig(data.config));
      history.push({ role: 'user', content: message }, { role: 'assistant', content: data.reply });
    } catch (error) {
      waiting.remove();
      addMessage('ai error', error.message);
    } finally {
      sendButton.disabled = false;
    }
  }

  QUICK_PROMPTS.forEach((prompt) => {
    const button = document.createElement('button');
    button.className = 'quick-btn';
    button.type = 'button';
    button.textContent = prompt;
    button.onclick = () => send(prompt);
    quick.append(button);
  });

  sendButton.onclick = () => send(input.value);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(input.value); });
  addMessage('ai', 'Привет! Опиши, каким ты видишь свой Audi R8 — я подберу цвет, диски и акценты.');
}
