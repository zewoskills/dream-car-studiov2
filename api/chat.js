// Серверная функция Vercel: принимает вопрос, обращается к ИИ (Groq, затем Gemini) и возвращает совет.
// Ключи хранятся только в переменных окружения и никогда не попадают в браузер.

const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY = 6;
const MAX_TOKENS = 1500; // запас на «размышления» модели
const RETRY_STATUSES = [429, 500, 503];
const KEY_ERROR_STATUSES = [400, 401, 403];

const SYSTEM_PROMPT = `Ты опытный консультант по тюнингу и дизайну авто. Пользователь настраивает в 3D Audi R8.
Отвечай по-русски, коротко и дружелюбно: в одном-двух предложениях объясни, почему так будет смотреться лучше (сочетание цветов, диски, пропорции).
При необходимости добавь одну фразу о законности и безопасности (например, тонировка стёкол).
Ответь ТОЛЬКО JSON без пояснений: {"reply":"текст","config":{...} или null}.
config содержит только те поля, которые нужно изменить. Допустимые поля:
color (#rrggbb, цвет кузова), finish (gloss | matte | metallic),
wheelStyle (stock | vossen_hf5 | shiny_rim), wheelSize (19 | 20 | 21), wheelColor (#rrggbb, например бронза #a87948),
caliperColor (#rrggbb, цвет тормозных суппортов),
tint (число от 0 до 1, 1 это тёмная тонировка), glow (none или #rrggbb, подсветка днища),
suspension (stock | sport | low — клиренс пневмоподвески), environment (studio | winter | autumn — сцена),
plateText (строка до 8 символов для госномера), plateFrame (zdw | carbon | chrome | none — рамка номера),
camber (число от 0 до 10, отрицательный развал колёс в градусах).
Обвес изменить нельзя.`;

// Провайдеры по порядку: первый с рабочим ключом отвечает, остальные служат запасными.
// Имена моделей можно менять через переменные окружения, если провайдер их переименует.
function getProviders() {
  const env = process.env;
  return [
    {
      name: 'groq',
      key: env.GROQ_API_KEY,
      url: 'https://api.groq.com/openai/v1/chat/completions',
      models: [env.GROQ_MODEL || 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
    },
    {
      name: 'gemini',
      key: env.GEMINI_API_KEY,
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      models: [env.GEMINI_MODEL || 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
    },
  ].filter((provider) => provider.key);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Перебирает провайдеров и модели. При перегрузке (503) и лимите (429) повторяет запрос.
async function requestAI(messages) {
  let lastError = null;
  for (const provider of getProviders()) {
    for (const [index, model] of [...new Set(provider.models)].entries()) {
      const attempts = index === 0 ? 2 : 1;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const response = await fetch(provider.url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${provider.key}` },
          body: JSON.stringify({ model, max_tokens: MAX_TOKENS, messages }),
        });
        if (response.ok) return { data: await response.json() };
        lastError = { status: response.status };
        console.error(`Ошибка ИИ (${provider.name}, ${model}):`, response.status, await response.text());
        if (KEY_ERROR_STATUSES.includes(response.status)) break; // с этим ключом дальше нет смысла
        if (!RETRY_STATUSES.includes(response.status)) break;
        await sleep(800);
      }
      if (lastError && KEY_ERROR_STATUSES.includes(lastError.status)) break;
    }
  }
  return { error: lastError };
}

function parseModelAnswer(text) {
  try {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    const data = JSON.parse(text.slice(start, end + 1));
    return { reply: String(data.reply || text), config: data.config || null };
  } catch {
    return { reply: text, config: null };
  }
}

// Оставляет только корректную историю, которая начинается с сообщения пользователя.
function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  const items = history
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));
  while (items.length && items[0].role !== 'user') items.shift();
  return items;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается.' });
  if (!getProviders().length) return res.status(500).json({ error: 'На сервере не настроен ключ ИИ (GROQ_API_KEY или GEMINI_API_KEY).' });

  const { message, state, history } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) return res.status(400).json({ error: 'Введите сообщение для стилиста.' });
  if (message.length > MAX_MESSAGE_LENGTH) return res.status(400).json({ error: `Сообщение слишком длинное: максимум ${MAX_MESSAGE_LENGTH} символов.` });

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...cleanHistory(history),
    { role: 'user', content: `Текущие настройки: ${JSON.stringify(state || {})}\nПользователь: ${message.trim()}` },
  ];

  try {
    const result = await requestAI(messages);
    if (result.error) {
      const busy = [429, 503].includes(result.error.status);
      return res.status(502).json({ error: busy ? 'ИИ сейчас перегружен. Попробуйте ещё раз через минуту.' : 'ИИ-сервис временно недоступен. Попробуйте позже.' });
    }
    const text = result.data.choices?.[0]?.message?.content || '';
    return res.status(200).json(parseModelAnswer(text));
  } catch (error) {
    console.error('Сбой запроса к ИИ:', error.message);
    return res.status(502).json({ error: 'Не удалось связаться с ИИ-сервисом.' });
  }
}
