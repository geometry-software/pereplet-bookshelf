# Серверная часть

- `migrations/` — история изменений базы.
- `functions/telegram-auth/` — общий обработчик входа для сайта и Telegram-бота.
- `config.toml` — настройки запуска функции.

Пути сохранены стандартными для Supabase.

Проект: geometry-software (`cprluwubsbishqwexlso`).
Миграция `20261210030000_telegram_accounts.sql` применена через панель Supabase 10 декабря 2026 года.
Не применяйте все миграции автоматически: предыдущие изменения уже вносились через панель Supabase.
Не включайте новые права доступа до готовности бота.

Миграция `20261210160000_club_membership.sql` применена через официальный CLI 10 декабря 2026 года. Поля регистрации, общий список районов и функции участников подключены. Данные сохранены. Актуальные проверки регистрации и прав: `tests/club-membership.sql` (только с откатом).

Миграция `20261210180000_optional_loan_term.sql` применена через CLI: срок для «одолжу» необязателен. Сохранение с пустым сроком, с указанным сроком и его очистка проверены в транзакции с откатом.

Миграция `20261210190000_new_year_pickup.sql` применена через CLI: в справочнике добавлены тип места и новогодняя передача с постоянным ID `new-year-event`. Проверки сохранения книги и запрета регистрации по месту мероприятия: `tests/new-year-pickup.sql`, с откатом.

Миграция `20261211010000_stable_catalog_numbers.sql` применена через CLI. Текущим видимым книгам присвоены прежние номера; новые получают постоянные номера автоматически. Старые удалённые записи сохранены. `tests/catalog-numbers.sql` проверяет выдачу нового номера и сохранение номера при изменениях, с откатом.

Миграция `20261212220000_profile_contact.sql` применена через CLI. Контакт `bookshelf_profiles.telegram_url` заполняется из Telegram username при первом входе и для существующих профилей. Изменение через `bookshelf_update_contact` доступно только владельцу и обновляет контакты его активных книг. Смена контакта не меняет Telegram ID или права входа. RPC сохранения книги берёт контакт из профиля владельца, игнорируя присланный параметр ссылки. Проверка с откатом: `tests/profile-contact.sql`.
## Profile and role management

Applied migration: `20261212230000_profile_and_member_management.sql`. `bookshelf_update_profile` saves name and contact atomically and synchronizes all owned books, including removed ones. A NOT VALID profile foreign key enforces new ownership links while preserving four legacy books whose profiles were removed.

`bookshelf_update_member` requires administrator access and changes role and membership. It prevents removing the last administrator. Telegram login no longer restores a revoked administrator role. Reloading the app reads current privileges from the database; RPC and RLS also enforce them independently of the UI. The member list uses Latin district names and includes the read-only detail fields. Rollback-only regression checks: `tests/profile-and-roles.sql`.

Applied migrations `20261212233000_telegram_first_name.sql` and `20261212234500_remove_book_status.sql`. Telegram first_name is captured separately through the private challenge and service-only RPC overloads and persisted to the profile. Existing combined login names provide a best-effort first-token backfill; subsequent logins replace this with the exact first_name field. telegram-auth was redeployed retaining the existing verify_jwt=false webhook configuration and existing webhook-secret and one-time browser-bound code validation. Clients can no longer update the legacy available column; its stored values are retained but unused. Rollback-only verification: `tests/telegram-first-name.sql`.

Current owner-only model (migration `20261212235900_owner_only_admin.sql`): the administrator is bound exclusively to the already verified Vera Telegram ID in private auth_settings. Registration restores that account's administrator membership; matching usernames cannot grant it. An insert/update guard protects bookshelf_admins, bookshelf_is_admin also checks the verified ID, and the role/membership mutation RPC has been removed. The admin-only bookshelf_member_books endpoint returns all books of the selected member, including removed books. Member details are read-only. The latest `tests/profile-and-roles.sql` verifies this model and rolls back every fixture.

Authorized application reset completed on 2026-12-12: all 44 book rows, 4 profiles, app administrator memberships, 5 app Auth accounts, login challenges and 11 legacy app session rows were removed in one transaction. Standard districts and private verified-owner/bot settings were retained. One unrelated email Auth account was excluded after automatic review rejected its deletion. The profile foreign key was then validated. Client storage keys are versioned to v2 so the new registration flow ignores invalidated sessions and challenges. The destructive one-off reset is deliberately not part of replayable migrations.

Visitor registration flow (`20261213010000_visitor_registration_stages.sql`): anonymous sign-ins are enabled. Auth creates a UUID on the first visit; a protected trigger records it in bookshelf_visitors. First visit, latest explicit Telegram request and club-registration completion have separate timestamps. OTP verification alone does not complete club registration. Repeated link clicks update the Telegram-request date, while link preparation on page load does not. Service-only challenge ownership checks bind the OTP to the authenticated visitor. A new visitor is upgraded to a permanent Telegram account using the same Auth UUID; visits from another browser that verify an existing account are grouped under its profile in the admin list. No client may assign its own verified stage or another profile.

`20261213012000_telegram_full_name.sql` stores the exact Telegram first_name and last_name separately through service-only RPC overloads. New profile display names initially contain both. Header labels use the first whitespace-separated part of the editable display_name; book owner names use the full display_name and remain synchronized by the profile-update transaction.

Live API verification was performed using one isolated anonymous fixture, without sending a Telegram message: first visit, repeated requested timestamps, challenge ownership, same-UUID promotion, separate first/last names, and registration_completed_at only after completion all passed. The fixture Auth account and related rows were deleted by its exact test UUID afterward.

Sale-price validation is enforced by `20261213013000_three_digit_book_price.sql`: 1–3 ASCII digits only for sale offers. Existing stored values are preserved; new saves reject invalid formats. Rollback-only verification: `tests/three-digit-price.sql`.

Optional book author is stored by `20261213014000_book_author.sql` as nullable text up to 160 trimmed characters. A new save RPC overload accepts p_author; the original overload remains compatible and preserves author on legacy edits. Client queries and member-book details include the field. Rollback-only verification: `tests/book-author.sql`.
