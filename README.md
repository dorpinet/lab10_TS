# Практична робота № 10

Варіант: 2 (книжковий онлайн-магазин)

Тема: комунікація у реальному часі та система нотифікацій.

Опис: до сервісу каталогу книг з попередніх робіт додано WebSocket-шлюз на базі Socket.IO (`EventsGateway`), кімнати підписників на очікуваний тираж книги, потокову трансляцію системних показників через Server-Sent Events (SSE) та тестовий клієнтський інтерфейс `client.html`.

Параметри варіанта:

| Параметр | Значення |
|---|---|
| Предметна область | книжковий онлайн-магазин |
| Кімната (Room) | `preorder_<bookId>` |
| WebSocket-подія | `bookStockArrived` |
| Тематика сповіщення | надходження очікуваного тиражу книги |

Виконано рівні 1 та 2.

## Встановлення та запуск

```bash
git clone https://github.com/dorpinet/lab10_TS.git
cd lab10_TS
docker compose up -d
npm install
npm run migration:run
npm run start:dev
```

Сервер запускається за адресою: http://localhost:3000

Тестовий клієнт: http://localhost:3000/client.html (відкривається у кількох вкладках браузера).

PostgreSQL у контейнері доступний на порту `5433` хоста (у контейнері — `5432`).

Перевірка збірки без помилок:

```bash
npm run build
```

Ручне тестування REST-частини: файл `requests.http` (розширення REST Client для VS Code).

## Протокол подій

Клієнт → сервер (Socket.IO):

| Подія | Дані | Результат |
|---|---|---|
| `ping` | немає | клієнту повертається `pong` з поточним таймстемпом |
| `broadcastNotification` | рядок | усім підключеним клієнтам розсилається `globalAlert` |
| `joinRoom` | `{ roomId }` | клієнт додається до кімнати, у відповідь `joined`; при некоректному імені `roomError` |
| `leaveRoom` | `{ roomId }` | клієнт виходить з кімнати, у відповідь `left` |

Сервер → клієнти кімнати:

| Подія | Дані |
|---|---|
| `bookStockArrived` | `{ bookId, title, copies, at }` |

REST та SSE:

| Маршрут | Доступ | Опис |
|---|---|---|
| `GET /notifications/events/stream` | публічний | SSE-потік, подія кожні 5 секунд: `tick`, `status`, `clients`, `serverTime` |
| `POST /notifications/preorders/:bookId/stock-arrived` | `EDITOR`, `ADMIN` | повідомляє підписників кімнати `preorder_<bookId>` про надходження тиражу, повертає `{ room, subscribers }` |

## Структура змін

```
public/
└── client.html                              (тестовий клієнт Socket.IO + EventSource)
src/
├── main.ts                                  (роздача статичних файлів з public)
├── app.module.ts                            (NotificationsModule)
├── auth/guards/jwt-auth.guard.ts            (пропуск не-HTTP контекстів)
├── books/books.module.ts                    (exports: BooksService)
└── notifications/
    ├── dto/stock-arrived.dto.ts
    ├── events.gateway.ts                    (EventsGateway)
    ├── notifications.constants.ts           (префікс кімнати, назва події)
    ├── notifications.controller.ts          (SSE та POST stock-arrived)
    ├── notifications.module.ts
    └── notifications.service.ts
```

## Реалізація

**Рівень 1:**
- встановлено `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io`;
- створено `EventsGateway` з декоратором `@WebSocketGateway({ cors: { origin: '*' } })` та `NotificationsModule`;
- реалізовано `OnGatewayConnection` та `OnGatewayDisconnect`: у консоль сервера виводяться повідомлення про підключення та відключення клієнтів з їхнім `socket.id`;
- обробник `@SubscribeMessage('ping')` повертає відправнику подію `pong` з поточним таймстемпом;
- обробник `@SubscribeMessage('broadcastNotification')` приймає текст і транслює його всім активним сокетам через `this.server.emit('globalAlert', data)`, порожні та нетекстові повідомлення відкидаються, довжина обмежена 500 символами;
- створено `public/client.html` з полем введення, кнопками та списками подій, які оновлюються без перезавантаження сторінки; сторінку віддає сам застосунок через `useStaticAssets`, а клієнтську бібліотеку `socket.io-client` сервер роздає за адресою `/socket.io/socket.io.js`, тому окремого CDN чи Live Server не потрібно.

**Рівень 2:**
- додано обробники `joinRoom` та `leaveRoom` (`client.join()` / `client.leave()`): приєднання відбувається на стороні сервера, а назва кімнати перевіряється регулярним виразом за шаблоном варіанта `preorder_<id>`, тож клієнт не може підписатись на довільний канал;
- реалізовано метод `emitToRoom(roomId, event, data)`, який відправляє подію виключно сокетам зазначеної кімнати (`this.server.to(roomId).emit(...)`), та допоміжний `roomSize()` для підрахунку підписників кімнати;
- `NotificationsController` містить ендпоінт `@Sse('events/stream')`: потік будується через RxJS `interval(5000)` та `map()` і повертає об'єкти `MessageEvent` із системними даними (статус сервера, кількість активних підключень, час сервера); ендпоінт позначено `@Public()`, оскільки `JwtAuthGuard` з попередньої роботи глобальний;
- ендпоінт `POST /notifications/preorders/:bookId/stock-arrived` захищено ролями `EDITOR` та `ADMIN`; сервіс перевіряє існування книги (`404` для неіснуючої, `400` для некоректного UUID) і надсилає подію `bookStockArrived` у кімнату `preorder_<bookId>`;
- глобальний `JwtAuthGuard` доповнено перевіркою типу контексту, тож він не втручається в обробку WebSocket-повідомлень;
- `client.html` доповнено блоком кімнат (поле, кнопки `join` та `leave`, список подій кімнати) і секцією `EventSource`, яка підключається до SSE-ендпоінта та виводить потокові оновлення.

Порядок перевірки кімнат: у двох вкладках `client.html` ввести `preorder_<id книги>` і натиснути `join`, третю вкладку залишити без кімнати, після чого відправити `POST /notifications/preorders/<id книги>/stock-arrived` з токеном ролі `EDITOR`. Подія `bookStockArrived` надходить лише у вкладки, що приєднались до кімнати, а відповідь ендпоінта містить кількість підписників. Запит без токена повертає `401`, з токеном `READER` повертає `403`. Access-токен живе 15 хвилин, після чого запити з ним також повертають `401`.

## Скріншоти

### Підготовка

Запуск контейнера бази даних та перевірка, що він працює (`docker start`, `docker ps`):

![docker start](screenshots/Screenshot%202026-12-06%20174638.png)

Встановлення залежностей для WebSocket:

![npm install websockets](screenshots/Screenshot%202026-12-06%20174819.png)

### Рівень 1

Перша вкладка клієнта підключена до сервера, відображається `socket.id`:

![client tab 1](screenshots/Screenshot%202026-12-06%20175420.png)

Друга вкладка клієнта підключена з іншим `socket.id`:

![client tab 2](screenshots/Screenshot%202026-12-06%20175425.png)

Повідомлення, надіслане з однієї вкладки, з'явилось у другій без перезавантаження сторінки:

![broadcast received](screenshots/Screenshot%202026-12-06%20175435.png)

Обидві вкладки поруч: повідомлення транслюється всім клієнтам (broadcast):

![broadcast two tabs](screenshots/Screenshot%202026-12-06%20175454.png)

Лог сервера про відключення клієнта після закриття вкладки:

![client disconnected](screenshots/Screenshot%202026-12-06%20175547.png)

### Рівень 2

Публічний `GET /books` без токена повертає список книг, з нього береться `id` для назви кімнати `preorder_<bookId>`:

![GET books](screenshots/Screenshot%202026-12-06%20175928.png)

Запит до захищеного ендпоінта `POST /notifications/preorders/:bookId/stock-arrived` без токена → `401 Unauthorized`:

![stock-arrived without token](screenshots/Screenshot%202026-12-06%20175933.png)

Запит із недійсним (простроченим) токеном відхиляється глобальним гардом → `401 Unauthorized`:

![stock-arrived expired token](screenshots/Screenshot%202026-12-06%20175942.png)

Ті самі відхилені запити у логах сервера (`POST ... stock-arrived 401`):

![stock-arrived server log](screenshots/Screenshot%202026-12-06%20175955.png)

Ще один запит до захищеного ендпоінта з недійсним токеном та лог сервера:

![stock-arrived server log 2](screenshots/Screenshot%202026-12-06%20180009.png)

Повторний `GET /books` після повторного входу, у терміналі сервера видно SQL-запит з підвантаженням видавництв та жанрів:

![GET books with sql log](screenshots/Screenshot%202026-12-06%20180045.png)

# Висновки

Під час роботи систему інтернет-магазину доповнено комунікацією в реальному часі. За допомогою Socket.IO створено двосторонній канал між клієнтом та сервером: шлюз відстежує підключення й відключення, відповідає на `ping`, транслює повідомлення всім клієнтам (broadcasting), а механізм кімнат дозволяє адресно сповіщати лише підписників конкретної книги, не навантажуючи решту клієнтів. Приєднання до кімнат контролюється сервером, що не дозволяє підписатися на довільний канал. Для односторонньої потокової передачі показників використано Server-Sent Events на реактивних потоках RxJS, що працює поверх звичайного HTTP і не потребує повноцінного WebSocket. Нові ендпоінти інтегровано в наявну систему безпеки: стрім є публічним, а розсилка сповіщень про надходження тиражу доступна лише ролям `EDITOR` та `ADMIN`, а запити без чинного токена відхиляються з помилкою `401`.
