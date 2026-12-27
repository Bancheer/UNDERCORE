# UNDERCORE

Внутренняя платформа для аналитики и управления рекламными кампаниями. Проект решает две задачи: это рабочее full-stack приложение и учебный материал для подготовки к позиции Junior Full-Stack Developer.

**Текущее состояние:** готовы фундамент (Phase 1), интерфейс всех страниц, база данных (Phase 2), API кампаний, статистики и dashboard (Phase 3), вход, роли и права (Phase 4), все страницы работают с API (Phase 5), синхронизация с внешней системой (Phase 6), расписание, уведомления и Telegram (Phase 7), личные настройки и страницы сотрудников (Phase 8), дополнительные тесты и исправления после проверки кода (Phase 9), production-сборка, Docker-образ и инструкция по Railway (Phase 10), учебные материалы (Phase 11). Проект никуда не опубликован. Адаптер Binom написан по документации и не проверен на настоящем трекере. Точный список сделанного находится в [PROGRESS.md](PROGRESS.md), план работ в [ROADMAP.md](ROADMAP.md).

## Технологии

| Часть       | Что используется                                                |
| ----------- | --------------------------------------------------------------- |
| Frontend    | React 19, Vite 8, React Router 8, CSS Modules, Recharts, Lucide |
| Backend     | Node.js, Express 5, Zod, Helmet, JWT, bcrypt                    |
| База данных | PostgreSQL 16, драйвер `pg`, SQL без ORM                        |
| Качество    | Vitest, Supertest, React Testing Library, ESLint, Prettier      |

## Запуск на Windows 11 (PowerShell)

### 1. Проверьте инструменты

```powershell
node -v
npm -v
git --version
```

Нужен Node.js **22.22.2 или новее**, рекомендуется 24 LTS с [nodejs.org](https://nodejs.org). Версии 23 и 25 не подходят для запуска тестов.

Если PowerShell отвечает, что выполнение сценариев отключено, разрешите локальные сценарии для своей учётной записи:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### 2. Установите зависимости и создайте `.env`

Команды выполняются в корне проекта, там, где лежит `docker-compose.yml`.

```powershell
npm install
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Последняя команда печатает случайную строку. Откройте `.env` и вставьте её после `JWT_SECRET=`. Этим секретом сервер подписывает сессии, поэтому никому его не показывайте.

### 3. Запустите PostgreSQL одним из двух способов

**Способ А: Docker Desktop.** Обе базы, основная и тестовая, создадутся сами.

```powershell
docker compose up -d
docker compose ps
```

**Способ Б: PostgreSQL, установленный в Windows.** Замените `16` на свою версию, нужна 15 или новее. Команды спросят пароль пользователя `postgres`, который вы задали при установке.

```powershell
$psql = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
& $psql -U postgres -c "CREATE ROLE undercore LOGIN PASSWORD 'undercore_dev'"
& $psql -U postgres -c "CREATE DATABASE undercore_dev OWNER undercore"
& $psql -U postgres -c "CREATE DATABASE undercore_test OWNER undercore"
```

Используйте только один способ: оба занимают порт 5432.

### 4. Создайте таблицы и демо-данные

```powershell
npm run db:migrate
npm run db:seed
```

### 5. Запустите приложение

```powershell
npm run dev
```

Откройте <http://localhost:5173/login> и нажмите **Fill in demo account**, затем **Sign in**. Это администратор. Чтобы увидеть приложение глазами медиабайера, войдите как `nina@undercore.example` с паролем `underdemo`. На странице <http://localhost:5173/system> блоки API и Database должны показать `Online`. Остановка: `Ctrl+C`.

После входа проверить API можно прямо в браузере: <http://localhost:5173/api/v1/dashboard/summary>. Все адреса описаны в [документации API](docs/api/README.md).

## Команды

| Команда                    | Что делает                                                    |
| -------------------------- | ------------------------------------------------------------- |
| `npm run dev`              | Запускает сервер (порт 3000), клиент (5173) и mock API (4000) |
| `npm test`                 | Тесты клиента и сервера, база данных не нужна                 |
| `npm run test:integration` | Тесты с настоящей базой `undercore_test`                      |
| `npm run db:migrate`       | Создаёт или обновляет таблицы                                 |
| `npm run db:status`        | Показывает, какие миграции выполнены                          |
| `npm run db:seed`          | Заполняет пустую базу демо-данными                            |
| `npm run db:reset`         | **Удаляет всё** в локальной базе и создаёт заново             |
| `npm run db:create-admin`  | Создаёт администратора, см. ниже                              |
| `npm run db:query 01`      | Выполняет учебный SQL-запрос с этим номером                   |
| `npm run lint`             | Ищет ошибки в коде                                            |
| `npm run format`           | Форматирует файлы                                             |
| `npm run build`            | Собирает клиент для production в `client/dist`                |

### Первый администратор без демо-данных

```powershell
npm run db:create-admin name@company.com "Full Name"
```

Команда придумает пароль и покажет его один раз. После входа смените его на странице Settings.

### Всё приложение в Docker, как в production

```powershell
docker compose --profile app up --build
```

Откройте <http://localhost:8080>. Миграции выполнятся сами, база та же, что и в способе А. Подробнее в [уроке 27](docs/learning/27-docker.md).

## Если что-то не работает

| Что видно                               | Причина и решение                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------- |
| `Invalid environment variables`         | Нет файла `.env` или в нём ошибка. Имя переменной указано в сообщении                  |
| `relation "users" does not exist`       | Таблиц ещё нет. Выполните `npm run db:migrate`                                         |
| `was changed after it had been applied` | Выполненную миграцию изменили. Верните файл, а изменение запишите в новую миграцию     |
| `JWT_SECRET: must have at least 32`     | В `.env` нет секрета. Создайте его командой из шага 2                                  |
| `Email or password is incorrect`        | Пустая база или опечатка. Для демо-пользователей выполните `npm run db:seed`           |
| `INVALID_ORIGIN`                        | Адрес в браузере не совпадает с `APP_ORIGIN`. Откройте именно `http://localhost:5173`  |
| `TOO_MANY_ATTEMPTS`                     | Пять неправильных паролей. Подождите 15 минут или перезапустите сервер                 |
| `EADDRINUSE`                            | Порт 3000 занят. Найти процесс: `Get-NetTCPConnection -LocalPort 3000`                 |
| На странице Database: `Offline`         | PostgreSQL не запущен или неверен `DATABASE_URL`. Причина записана в терминале сервера |
| В логе `password authentication failed` | Пароль в `DATABASE_URL` не совпадает с паролем пользователя `undercore`                |
| На странице API: `Offline`              | Сервер не запущен. Посмотрите строки `[server]` в терминале                            |

## Документация

**Для учёбы:** [порядок занятий](docs/learning/phase-11.md#в-каком-порядке-учиться), [практические задания](docs/PRACTICE.md), [113 вопросов к собеседованию](docs/INTERVIEW_PREPARATION.md), [как показать проект](docs/PROJECT_WALKTHROUGH.md)

- [Архитектура](docs/architecture/overview.md)
- [REST API](docs/api/README.md) и [коллекция Postman](docs/api/undercore.postman_collection.json)
- [Интеграции: mock API и Binom](docs/integrations/README.md)
- [Развёртывание на Railway](docs/deployment/railway.md) и [готовность к production](docs/deployment/production-readiness.md)
- [Дизайн-система](docs/design/design-system.md)
- [Схема базы данных](docs/database/schema.md)
- [Примеры SQL-запросов](docs/database/queries.md)
- [PostgreSQL и MySQL: различия](docs/database/postgresql-vs-mysql.md)
- Разбор этапов, упражнения и вопросы: [Phase 1](docs/learning/phase-01.md), [Phase 2](docs/learning/phase-02.md), [Phase 3](docs/learning/phase-03.md), [Phase 4](docs/learning/phase-04.md), [Phase 5](docs/learning/phase-05.md), [Phase 6](docs/learning/phase-06.md), [Phase 7](docs/learning/phase-07.md), [Phase 8](docs/learning/phase-08.md), [Phase 9](docs/learning/phase-09.md), [Phase 10](docs/learning/phase-10.md), [Phase 11](docs/learning/phase-11.md)
- Разбор дизайна: [первая итерация](docs/learning/design-iteration-01.md), [остальные страницы](docs/learning/design-iteration-02.md)
- Уроки: [обзор проекта](docs/learning/01-project-overview.md), [основы JavaScript](docs/learning/02-javascript-fundamentals.md), [переменные и типы](docs/learning/03-variables-and-data-types.md), [функции](docs/learning/04-functions-and-scope.md), [массивы и объекты](docs/learning/05-arrays-and-objects.md), [промисы и async/await](docs/learning/06-async-await-and-promises.md), [Node.js](docs/learning/07-nodejs.md), [Express](docs/learning/08-express.md), [HTTP и HTTPS](docs/learning/09-http-and-https.md), [IP, DNS и порты](docs/learning/10-ip-dns-and-ports.md), [клиент и сервер](docs/learning/11-client-server-architecture.md), [REST API](docs/learning/12-rest-api.md), [JSON](docs/learning/13-json.md), [middleware](docs/learning/14-middleware.md), [PostgreSQL](docs/learning/15-postgresql.md), [основы SQL](docs/learning/16-sql-basics.md), [связи и JOIN](docs/learning/17-joins-and-relations.md), [вход и права](docs/learning/18-authentication.md), [JWT и cookie](docs/learning/19-jwt-and-cookies.md), [React](docs/learning/20-react.md), [хуки React](docs/learning/21-react-hooks.md), [внешние API](docs/learning/22-external-api-integration.md), [обработка ошибок](docs/learning/23-error-handling.md), [фоновые задачи](docs/learning/24-background-jobs.md), [Git и GitHub](docs/learning/25-git-and-github.md), [Linux и терминал](docs/learning/26-linux-and-terminal.md), [Docker](docs/learning/27-docker.md), [развёртывание на Railway](docs/learning/28-railway-deployment.md), [отладка и логи](docs/learning/29-debugging-and-logs.md), [архитектура](docs/learning/30-application-architecture.md)
