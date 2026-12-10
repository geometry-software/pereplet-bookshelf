# Telegram-бот

Бот: https://t.me/pereplet_bookshelf_bot.
Администратор: @vera_slastenova.

Бот нужен для отправки кода входа. Бот подключён. Проверены настройки и создание запроса входа. Получение кода и первый вход администратора нужно подтвердить вручную.

- `connect.mjs` — подключает бота к Supabase; токен вводится скрыто.
- Обработчик сообщений: `supabase/functions/telegram-auth/index.ts`.
- Правила кодов: `supabase/functions/telegram-auth/protocol.mjs`.

Запуск из папки проекта:

```sh
node telegram-bot/connect.mjs
```

Сначала нужен вход в Supabase CLI. Полная инструкция: `docs/telegram-login.md`.
Не запускайте подключение повторно без необходимости: оно обновляет секрет webhook.
