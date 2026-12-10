# Настройки и доступы

Здесь хранится только шаблон `.env.example`. Реальных ключей в нём нет.
Личные файлы этой папки исключены из Git.

## Где хранить ключи

- Токен Telegram-бота и секрет webhook — в Supabase → Edge Functions → Secrets.
- Доступ к аккаунтам — в менеджере паролей.
- При необходимости локальной настройки: скопировать `.env.example` в `.env.local` внутри этой папки и заполнить только на своём компьютере.

Шаблон — памятка. Сайт не читает этот файл автоматически. `telegram-bot/connect.mjs` сам запрашивает токен скрыто и передаёт настройки на сервер.

`SUPABASE_URL` и публичный ключ можно использовать в браузере. Токен бота и `service_role` — только на сервере. Supabase предоставляет серверной функции `SUPABASE_URL` и `SUPABASE_SERVICE_ROLE_KEY` автоматически.

Ссылки без секретов:

- Supabase: https://supabase.com/dashboard/project/cprluwubsbishqwexlso
- Репозиторий: https://github.com/geometry-software/pereplet-bookshelf
- Бот: https://t.me/pereplet_bookshelf_bot

При передаче проекта передавайте доступ к аккаунтам, а не копии токенов в переписке.
