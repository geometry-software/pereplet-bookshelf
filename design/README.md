# Оформление

- Название: `pereplet bookshelf`.
- Логотип: `assets/logo.jpg`. Версия без надписи. Исходник сохранён в `assets/logo-original.jpg`.
- Основной цвет: бирюзовый `#427f8a`.
- Фон страницы: `#f5f1e8`.
- Фон карточки: `#fffdf7`.
- Второстепенный текст: `#817e77`.
- Основной шрифт всего сайта: Open Sans из Google Fonts.
- Номер карточки: системный моноширинный шрифт.
- Название книги: Georgia. Название в шапке тоже использует Georgia.
- «книги»: 22 px. «добавить»: 18 px.
- На телефоне карточки идут в один столбец.
- Названия книг сохраняют введённые пользователем заглавные буквы.
- Подпись внизу: made by vera_slastenova 2026. Имя ведёт на https://t.me/vera_slastenova.

Рабочие стили: `frontend/catalog.css` и `frontend/auth.css`.
В эту папку можно добавлять эскизы и примеры экранов.

Верхний левый угол каталога использует тот же блок логотипа, что и страница входа: крупная книга слева и название `PEREPLET / BOOKSHELF` справа. Общий компонент — `BrandIdentity`. На маленьких экранах размеры уменьшаются вместе.

## Первая страница

Приветствие расположено над единым блоком: увеличенная книга слева и `PEREPLET / BOOKSHELF` справа в две строки. Высота надписи согласована с высотой книги. Для названия используется BM Kirang Haerang: на Mac — установленный шрифт, на остальных устройствах — веб-версия Kirang Haerang под лицензией OFL из Google Fonts. Оригиналы изображений сохранены. Крупный вид книги получен оформлением на странице.

Под логотипом одна кнопка «Подключиться к Telegram». Карточка для шести цифр появляется после нажатия.

При проверке шестизначного кода страница блокируется, а поверх неё показывается только небольшая крутилка без окна, видимого текста и размытия. Блокировка действует до ответа сервера и создания сессии. Во время загрузки профиля отображается «Открываем книги…». При ошибке блокировка снимается.

Логотип на обеих страницах использует `assets/logo-book.png` с настоящей прозрачностью. Исходные JPG сохранены. Отступы карточек каталога немного уменьшены. Форма книги стала компактнее; заголовок уменьшен с 28 до 18,67 px, перед выбором языка добавлен отступ 28 px. Срок для «одолжу» необязателен и сохраняется как NULL, если не заполнен.

Названия обычных районов в карточках и списках показываются латиницей из общего справочника. В выборе места передачи книги первым идёт «✦ принесу на Новый год» с мягким золотистым выделением. Этот пункт не показывается среди районов проживания при регистрации.

На телефонах книга и название на странице входа уменьшены примерно на 15%; приветствие увеличено до 18 px. Кнопка называется «зайти через Telegram». Поля всех шагов книги на сенсорных устройствах используют текст не меньше 16 px, чтобы iPhone не приближал форму при вводе. При загрузке карточек сохраняется `district_id`, поэтому новогодняя метка не теряет выделение после обновления.

Доступные книги идут перед недоступными; внутри каждого статуса — от новых к старым. Видимые номера пересчитываются по текущему количеству карточек без пропусков. Внутренние отступы карточек и строка владельца уплотнены. Заголовки «Добавить книгу на полку» и «Удалить книгу с полки» — 17 px. Заголовок «книг на полке: количество» и текст кнопки добавления — 15 px; отступы кнопки — 7 px по вертикали и 11 px по горизонтали.

На мобильной стартовой странице приветствие и подпись автора подстраиваются под фактическую ширину текста «зайти через Telegram» после загрузки шрифта. У текста кнопки размер 16 px, сама кнопка сохраняет высоту 52 px и прежнюю ширину. Отступ от номера карточки до названия уменьшен; метка доступности ниже, с прежними боковыми отступами.

Под хедером — небольшая рисованная полка. Корешки формируются из текущего каталога и обновляются при добавлении, переименовании и удалении книг. Основа — прозрачный спрайт `assets/catalog-shelf-sprites.png`, поверх которого выводятся разные цвета, шрифты и небольшие орнаменты примерно у 45% книг. Книги стоят ровно, вплотную; надписи выровнены по центру. Длинные названия сокращаются до первых 2–3 слов без многоточий и незавершённых предлогов. «Harry Potter» и «The God of Small Things» имеют отдельные варианты надписей. Полные названия сохраняются в карточках и доступном описании иллюстрации. Статус занятой книги — «на руках»; такие карточки идут после доступных.

Хедер каталога: логотип слева, кнопка профиля с именем и иконкой пользователя и выход с иконкой справа. Роль видна в профиле. Отдельной строки аккаунта под полкой нет. Администратор открывает список пользователей кнопкой слева от добавления книги. Лоадер — бирюзовая листающаяся книга, полноэкранный модальный слой с прозрачным фоном и лёгким затемнением. Через 10 секунд появляется подсказка о сети и возможность скрыть лоадер; закрытие не отменяет запрос. Поле Telegram удалено из форм книг: контакт берётся из профиля и изменяется в окне профиля.
## Catalog and member layout

Catalog and members share the parent Catalog component and nested /admin route. Header, shelf and toolbar persist across navigation. Refresh shows a snackbar after success. The members table has name, Latin district name, status and a details action; only membership and role can be edited in the member dialog. All member pages are fetched internally without visible pagination.

The shelf reserves 315 px width (bounded by the viewport) and 189 px height. It shows the newest 15 books, newest first. Toppling starts 500 ms after books and districts finish loading. The header book image is 30% smaller; the wordmark is unchanged. SelectField provides styled district choices and keyboard navigation. Inputs and select triggers use a subtle teal focus shadow. Book form spacing is compact and section dividers are removed. Delete confirmation shows only a bold book title below its heading.

All UI icons now use lucide-react. The header account button uses the separate Telegram first_name field; labels over 15 Unicode characters are shortened with three dots and the button has a fixed maximum width. Accounts without a saved Telegram first name show Profile until a Telegram login supplies it. Counter and header/toolbar buttons use the same 16 px Open Sans font. Book metadata is one three-column row with Speech, Handshake and MapPin icons and uniform text styling; only event pickup retains a yellow background. Edit/delete are in the upper-right corner. Book availability controls, display, sorting and writes have been removed; books are ordered newest first.

Final member-card behavior: all profile values, club membership and role are read-only. Only the configured Vera Telegram ID can administer the club. The card includes a separate section listing all books created by that member. There are no role or membership editor controls.

Current shared form controls: InputField is used by profile, book, registration and custom-district inputs; SelectField uses the same control dimensions and teal focus shadow. Its menu uses the browser Popover top layer to escape dialog clipping, aligns text left and has 8 px vertical option padding. DialogHeader aligns a smaller title left and the close icon right. Opening a dialog focuses the dialog container, never a field or action button. All buttons darken slightly on hover; the profile button has no default background and grows with its first-name label.

Cancelling club registration closes the modal and returns to the Telegram action and code input, without a separate join-club button or a completion timestamp. The title is “ура! вы попали в PEREPLET”; the instruction is “Введите имя и район, чтобы завершить регистрацию в PEREPLET BOOKSHELF.”

The catalog main has no vertical auto margins, so the header stays at the top. The shelf reserves its size while loading, but is entirely omitted after a successful empty response. Vera's credit appears only on the welcome/registration screen. Existing bot username remains pereplet_bookshelf_bot: Telegram documents that an existing bot username cannot be renamed; adopting pereplet_bot requires a separately created bot if available.

Latest shared dialog style: DialogHeader titles are 19 px / weight 600, all ordinary dialogs have 16 px padding, and InputField/SelectField labels have a 4 px bottom gap. The root --primary-black token is #333, with --color-text kept as an alias. InputField reserves a 16 px-high inline validation region. Sale price accepts 1–3 ASCII digits, rejects other typed/pasted characters with an inline error, and is also validated by the save RPC. District options are alphabetic, bracketed by event pickup first and the medium-weight Other district option last.

Sign-out is only in the profile dialog, on the left of the action row. It uses crimson text and a 2 px crimson border, turning crimson with white text on hover. Member details start with participant ID, exact Telegram first/last names, Telegram link, district and a colored Membership chip. Personal display name, Telegram ID and role are omitted. Registration dates live in a closed-by-default timeline accordion. The divider before the member book section is removed.

BrowserRouter now uses real paths; members live at /users. The shared parent shows the normal full-screen loader on every route change and list refresh. GitHub Pages builds use /pereplet-bookshelf/ and emit a 404 fallback that redirects a deep path through __route; appRoute restores the clean URL before React starts. Old hash /admin links are migrated to /users. Development keeps the root base path.

Book form component spacing is now uniform: the form and each section use a 12 px gap, text fields are wrapped by InputField, and choice groups use OptionField with the same 4 px label gap and 16 px reserved validation area. Language options are vertical. The optional Author book field follows Title. Edit mode omits the event/district explanatory note. User-table columns are Name, Status, District; only the text-sized name button opens details. The old action column is removed, and the table's top margin is 9 px.
