# Лайки книг

- `bookshelf_book_likes` связывает книгу и профиль составным первичным ключом `(book_id,user_id)`. Один участник может поставить книге только один лайк.
- `bookshelf_book_like_counts` хранит счётчик, монотонную ревизию и последнее изменение. Триггер обновляет их атомарно при добавлении/удалении лайка, включая каскадное удаление профиля.
- `bookshelf_set_book_like(book_id,liked)` принимает желаемое состояние, использует текущий `auth.uid()` и сериализует запросы одного пользователя к одной книге. Повторный запрос безопасен. Ответ содержит `likes_count`, `revision`, `liked`.
- `bookshelf_book_likers(book_id)` возвращает только ID и имена участников, по алфавиту. Нет Telegram, ролей и прочих данных профилей.
- Проверяются членство, блокировка и доступ к книге. Снятые книги скрыты от остальных участников; удалённые недоступны всем. Клиент не имеет прямых прав записи в таблицы лайков.
- Начальное число лайков и собственный лайк приходят вместе с книгами. Изменения счётчиков передаются через один Realtime-канал каталога, отдельно от изменений книг.
- `bookLikesStore` немедленно меняет сердечко/число, последовательно отправляет выбранные состояния и откатывает отображение при ошибке. Ревизии защищают от старых ответов, двойного подсчёта своего события и запоздалых данных каталога. Запрос лайка не запускает лоадер, не меняет таблицу книг и не перезагружает список.
- Нажатие на число открывает «Кому понравилось». Используется общий `NoticePanel` с предупреждением сети и стандартный `DialogHeader`. Список закрывается крестиком в DialogHeader; нижних кнопок нет. Комментарий, если есть, показан серым под именем.

Проверки: `frontend/src/lib/bookLikesStore.test.js`, `frontend/src/components/BookLikes.test.jsx`, `tests/book-likes.sql`. SQL-проверка полностью откатывает свои записи.

## Comments and confirmation

A heart opens a confirmation form with an optional, trimmed comment (up to 500 characters). Submitting uses `bookshelf_set_book_like(book_id,liked,comment)`; comments are stored on the like and shown below the participant name. Clicking a selected heart opens a removal confirmation. The two-argument endpoint remains compatible and uses the same owner guard. Both the client and server reject new likes on the caller's own books. No existing likes are deleted by the migration.

After confirmation the count updates optimistically without the catalog loader. A selected heart stays outlined and uses the primary color.
