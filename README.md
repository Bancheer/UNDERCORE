# UNDERCORE

Внутренняя платформа для аналитики и управления рекламными кампаниями. Проект решает две задачи: это рабочее full-stack приложение и учебный материал для подготовки к позиции Junior Full-Stack Developer.

**Текущее состояние:** готовы фундамент (Phase 1), интерфейс всех страниц, база данных (Phase 2) и API кампаний, статистики и dashboard (Phase 3). Страницы пока показывают демо-данные из браузера: к API их подключит Phase 5. Настоящего входа ещё нет, поэтому API отвечает только на этом компьютере. Точный список сделанного находится в [PROGRESS.md](PROGRESS.md), план работ в [ROADMAP.md](ROADMAP.md).

## Технологии

| Часть       | Что используется                                                |
| ----------- | --------------------------------------------------------------- |
| Frontend    | React 19, Vite 8, React Router 8, CSS Modules, Recharts, Lucide |
| Backend     | Node.js, Express 5, Zod, Helmet                                 |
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
```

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

Откройте <http://localhost:5173/login> и нажмите **Fill in demo account**. На странице <http://localhost:5173/system> блоки API и Database должны показать `Online`. Остановка: `Ctrl+C`.

Проверить API можно прямо в браузере: <http://localhost:3000/api/v1/dashboard/summary>. Все адреса описаны в [документации API](docs/api/README.md).

## Команды

| Команда                    | Что делает                                        |
| -------------------------- | ------------------------------------------------- |
| `npm run dev`              | Запускает сервер (порт 3000) и клиент (порт 5173) |
| `npm test`                 | Тесты клиента и сервера, база данных не нужна     |
| `npm run test:integration` | Тесты с настоящей базой `undercore_test`          |
| `npm run db:migrate`       | Создаёт или обновляет таблицы                     |
| `npm run db:status`        | Показывает, какие миграции выполнены              |
| `npm run db:seed`          | Заполняет пустую базу демо-данными                |
| `npm run db:reset`         | **Удаляет всё** в локальной базе и создаёт заново |
| `npm run db:query 01`      | Выполняет учебный SQL-запрос с этим номером       |
| `npm run lint`             | Ищет ошибки в коде                                |
| `npm run format`           | Форматирует файлы                                 |
| `npm run build`            | Собирает клиент для production в `client/dist`    |

## Если что-то не работает

| Что видно                               | Причина и решение                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------- |
| `Invalid environment variables`         | Нет файла `.env` или в нём ошибка. Имя переменной указано в сообщении                  |
| `relation "users" does not exist`       | Таблиц ещё нет. Выполните `npm run db:migrate`                                         |
| `was changed after it had been applied` | Выполненную миграцию изменили. Верните файл, а изменение запишите в новую миграцию     |
| `NO_USERS` в ответе API                 | В базе нет пользователей. Выполните `npm run db:seed`                                  |
| `EADDRINUSE`                            | Порт 3000 занят. Найти процесс: `Get-NetTCPConnection -LocalPort 3000`                 |
| На странице Database: `Offline`         | PostgreSQL не запущен или неверен `DATABASE_URL`. Причина записана в терминале сервера |
| В логе `password authentication failed` | Пароль в `DATABASE_URL` не совпадает с паролем пользователя `undercore`                |
| На странице API: `Offline`              | Сервер не запущен. Посмотрите строки `[server]` в терминале                            |

## Документация

- [Архитектура](docs/architecture/overview.md)
- [REST API](docs/api/README.md) и [коллекция Postman](docs/api/undercore.postman_collection.json)
- [Дизайн-система](docs/design/design-system.md)
- [Схема базы данных](docs/database/schema.md)
- [Примеры SQL-запросов](docs/database/queries.md)
- [PostgreSQL и MySQL: различия](docs/database/postgresql-vs-mysql.md)
- Разбор этапов, упражнения и вопросы: [Phase 1](docs/learning/phase-01.md), [Phase 2](docs/learning/phase-02.md), [Phase 3](docs/learning/phase-03.md)
- Разбор дизайна: [первая итерация](docs/learning/design-iteration-01.md), [остальные страницы](docs/learning/design-iteration-02.md)
- Уроки: [обзор проекта](docs/learning/01-project-overview.md), [Node.js](docs/learning/07-nodejs.md), [Express](docs/learning/08-express.md), [клиент и сервер](docs/learning/11-client-server-architecture.md), [REST API](docs/learning/12-rest-api.md), [middleware](docs/learning/14-middleware.md), [PostgreSQL](docs/learning/15-postgresql.md), [основы SQL](docs/learning/16-sql-basics.md), [связи и JOIN](docs/learning/17-joins-and-relations.md), [обработка ошибок](docs/learning/23-error-handling.md)
