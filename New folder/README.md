# Mobile-First мини-сайт для заявок в WhatsApp (+ Webhook и UTM)

Быстрый мобильный мини-сайт без тяжёлых фреймворков и лишних зависимостей для 3 сценариев конверсии:
- **Запись** (`mode: 'booking'`) — услуги, детали в шторке, выбор времени и запись в WhatsApp (`beauty` — LUMIÈRE).
- **Заказ** (`mode: 'shop'`) — каталог, корзина в `localStorage`, точный расчёт доставки/самовывоза и оформление (`flowers` — BOTANICA).
- **Расчёт по квизу** (`mode: 'quiz'`) — пошаговый расчёт с автосохранением прогресса и сметой (`kitchens` — MONOLITH).

## Структура проекта

```text
├── index.html                   # Точка входа (mobile-first, interactive-widget=resizes-content)
├── app.js                       # Контроллер приложения, роутинг по ?niche=, шторки и состояние
├── styles.css                   # Адаптивные стили (от 360px + центрированная рамка 460px на десктопе)
├── data/
│   └── niches.js                # Конфигурация всех ниш и клиентов
├── utils/
│   ├── utm.js                   # Сбор и хранение UTM в sessionStorage + строка «Источник: ...»
│   ├── analytics.js             # Единая отправка событий (Meta Pixel, Метрика, GA4, debug-лог)
│   ├── formatLead.js            # Формирование текста WhatsApp, расчёт доставки, отправка webhookUrl
│   ├── storage.js               # Изолированный localStorage отдельно для каждой ниши
│   └── phone.js                 # Маска и валидация телефона +7 (XXX) XXX-XX-XX
├── components/                  # Модульные UI-компоненты и нижние шторки (bottom sheets)
├── tests/core.test.mjs          # Автотесты логики расчёта, UTM, маски и вебхука
└── vercel.json                  # Конфигурация статического деплоя на Vercel
```

Локальный запуск и проверка тестов (нужен только Node.js):
```bash
npm run dev   # http://127.0.0.1:4173/?showcase=1&utm_source=instagram&utm_campaign=demo&debug=1
npm test      # запуск автотестов логики
```

---

## 1. Как за 5 минут добавить новую нишу или клиента в `data/niches.js`

1. Откройте файл `data/niches.js`.
2. Скопируйте внутри объекта `NICHES` один из готовых шаблонов под нужный сценарий:
   - `beauty` — если нужна **онлайн-запись на услуги** (`mode: 'booking'`);
   - `flowers` — если нужен **каталог с корзиной, доставкой и самовывозом** (`mode: 'shop'`);
   - `kitchens` — если нужен **квиз-расчёт стоимости** (`mode: 'quiz'`).
3. Задайте уникальный ключ и `id` (например, `barbershop` — он используется в ссылке `?niche=barbershop` и изолирует `localStorage`).
4. Замените данные клиента:
   - `brand`, `category`, `city`, `address`, `hours`
   - `whatsapp`: номер в международном формате **только цифры**, без `+` и пробелов (например, `'79991234567'`)
   - `webhookUrl` *(опционально)*: URL из Make, n8n, Telegram-бота или CRM — заявка уйдёт туда JSON-ом параллельно с открытием WhatsApp (сбой вебхука никогда не блокирует WhatsApp)
   - `theme`: цвета бренда (`bg`, `accent`, `highlight` и т. д.)
   - `services` / `products` / `quiz`: позиции, цены, описания (при желании добавьте `image: '/images/photo.jpg'` в любую карточку — картинка подхватится автоматически)
5. При необходимости укажите `DEFAULT_NICHE_ID = 'barbershop'`, чтобы этот клиент открывался по корневому домену без параметров.

---

## 2. Какие ссылки отправлять таргетологам и бизнесу

Допустим, проект опубликован на домене `https://your-project.vercel.app`.

### Для таргетологов, агентств и демонстрации кейсов
Отправляйте ссылку с режимом витрины, тестовыми UTM и панелью отладки:
```text
https://your-project.vercel.app/?showcase=1&utm_source=instagram&utm_campaign=demo&debug=1
```
Что увидит таргетолог:
- Верхний переключатель всех ниш (`?showcase=1`) + кнопку «Ссылка клиенту».
- Захват `utm_source` / `utm_campaign` в `sessionStorage` и строку `Источник: instagram / demo` в конце сообщения WhatsApp.
- Кнопку **Debug** в правом верхнем углу (`?debug=1`) с живым журналом событий аналитики, UTM и статусом вебхука.

### Напрямую бизнесу (презентация конкретному клиенту)
Без `showcase=1` и `debug=1` — чистый фирменный мини-сайт без лишнего интерфейса:
- Косметология (запись): `https://your-project.vercel.app/?niche=beauty`
- Флористика (заказ + корзина): `https://your-project.vercel.app/?niche=flowers`
- Кухни на заказ (квиз): `https://your-project.vercel.app/?niche=kitchens`

### В рекламные кабинеты (боевой трафик)
Добавляйте рабочие UTM-метки к чистой ссылке клиента — они автоматически попадут в WhatsApp и JSON-вебхук:
```text
https://your-project.vercel.app/?niche=flowers&utm_source=instagram&utm_campaign=bouquets_march
```

---

## 3. Как задеплоить проект на Vercel

Проект не требует сборки (`npm run build` не нужен) — это чистые ES-модули, поэтому деплой занимает 1 минуту.

### Вариант A: Через GitHub (рекомендуется)
1. Залейте папку проекта в репозиторий на GitHub.
2. Зайдите на [vercel.com](https://vercel.com) → **Add New → Project** и выберите репозиторий.
3. В настройках оставьте **Framework Preset: Other**, поля **Build Command** и **Output Directory** — пустыми.
4. Нажмите **Deploy** — через ~20 секунд получите HTTPS-ссылку. Любой `git push` будет автоматически обновлять сайт.

### Вариант B: Через Vercel CLI (из терминала)
```bash
npm i -g vercel
vercel --prod
```
На вопросы мастера подтвердите текущую директорию и оставьте шаг сборки пустым — Vercel сразу выдаст готовую production-ссылку.
