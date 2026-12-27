# Схема базы данных

Таблицы создают миграции из [server/database/migrations/](../../server/database/migrations). Миграция это SQL-файл, который меняет структуру базы. Как они работают, описано [ниже](#как-работают-миграции), примеры запросов собраны в [queries.md](queries.md).

## Связи таблиц

`PK` это первичный ключ, уникальный номер строки. `FK` это внешний ключ, ссылка на строку другой таблицы. `UK` означает, что значения не повторяются.

```mermaid
erDiagram
  users ||--o{ campaigns : "assigned to"
  traffic_sources ||--o{ campaigns : "groups"
  integrations |o--o{ campaigns : "imports"
  campaigns ||--o{ campaign_statistics : "has daily"
  campaigns ||--o{ campaign_notes : "has"
  users ||--o{ campaign_notes : "writes"
  integrations ||--o{ synchronization_logs : "records"
  users |o--o{ synchronization_logs : "starts"
  users ||--o{ notifications : "receives"
  campaigns |o--o{ notifications : "about"
  telegram_messages {
    bigint id PK
    text dedupe_key UK
    text topic
    text body
    text status
    integer attempts
    timestamptz next_attempt_at
    timestamptz created_at
    timestamptz sent_at
  }
  users ||--|| notification_settings : "configures"
  users ||--|| user_preferences : "prefers"
  users |o--o{ activity_logs : "performs"

  users {
    bigint id PK
    text email UK
    text password_hash
    text full_name
    text role
    boolean is_active
    integer token_version
    timestamptz last_login_at
    timestamptz created_at
    timestamptz updated_at
  }
  traffic_sources {
    bigint id PK
    text name UK
    timestamptz archived_at
    timestamptz created_at
    timestamptz updated_at
  }
  campaigns {
    bigint id PK
    text name
    text status
    bigint traffic_source_id FK
    bigint assigned_user_id FK
    char(2) country_code
    text vertical
    numeric daily_budget
    bigint integration_id FK
    text external_id
    timestamptz archived_at
    timestamptz created_at
    timestamptz updated_at
  }
  campaign_statistics {
    bigint id PK
    bigint campaign_id FK
    date date
    bigint impressions
    bigint clicks
    bigint conversions
    numeric spend
    numeric revenue
    text data_source
    timestamptz created_at
    timestamptz updated_at
  }
  campaign_notes {
    bigint id PK
    bigint campaign_id FK
    bigint author_id FK
    text body
    timestamptz created_at
    timestamptz updated_at
  }
  integrations {
    bigint id PK
    text provider UK
    boolean is_enabled
    text connection_status
    integer sync_interval_minutes
    jsonb config
    timestamptz last_checked_at
    timestamptz created_at
    timestamptz updated_at
  }
  synchronization_logs {
    bigint id PK
    bigint integration_id FK
    bigint triggered_by_user_id FK
    text trigger_type
    text status
    integer records_processed
    text error_code
    text error_message
    timestamptz started_at
    timestamptz finished_at
  }
  notifications {
    bigint id PK
    bigint user_id FK
    bigint campaign_id FK
    text type
    text title
    text message
    numeric value
    text dedupe_key
    timestamptz read_at
    timestamptz created_at
  }
  notification_settings {
    bigint user_id PK
    boolean negative_profit_enabled
    boolean budget_exceeded_enabled
    boolean low_roi_enabled
    boolean sync_result_enabled
    numeric min_roi_percent
    timestamptz updated_at
  }
  user_preferences {
    bigint user_id PK
    text theme
    text timezone
    text default_date_range
    timestamptz updated_at
  }
  activity_logs {
    bigint id PK
    bigint user_id FK
    text action
    text entity_type
    bigint entity_id
    text entity_name
    jsonb details
    timestamptz created_at
  }
```

В схеме 12 таблиц. Служебная таблица `schema_migrations` помнит, какие миграции уже выполнены.

Три строки `integrations` (`mock`, `binom`, `telegram`) вставляет сама миграция. Создать интеграцию в интерфейсе нельзя, поэтому эти строки нужны в любой базе, включая production. Остальные данные приходят из seed или от пользователей.

В `activity_logs` поле `entity_id` указывает на разные таблицы, в зависимости от `entity_type`. Внешний ключ так не умеет, поэтому рядом хранится `entity_name`: имя объекта в момент действия. После переименования кампании старая запись журнала не изменится.

В `notification_settings` и `user_preferences` первичный ключ `user_id` одновременно ссылается на `users`. Так у пользователя не может быть двух строк настроек.

## Выбор типов

| Тип                                   | Где                        | Почему                                                                      |
| ------------------------------------- | -------------------------- | --------------------------------------------------------------------------- |
| `BIGINT GENERATED ALWAYS AS IDENTITY` | `id`                       | База сама выдаёт номер                                                      |
| `NUMERIC(14, 2)`                      | `daily_budget`             | Точные деньги                                                               |
| `NUMERIC(14, 4)`                      | `spend`, `revenue`         | Рекламные системы отдают доли цента, округление каждой строки исказит сумму |
| `TIMESTAMPTZ`                         | события                    | Хранит точный момент времени, показываем в UTC                              |
| `DATE`                                | `campaign_statistics.date` | Отчётный день в UTC, без времени                                            |
| `TEXT` и `CHECK`                      | статусы, роли              | Новое значение добавить проще, чем в тип `ENUM`                             |
| `JSONB`                               | `config`, `details`        | Набор полей зависит от провайдера или действия                              |

Секреты интеграций в базу не попадают. Они хранятся в переменных окружения, а `config` содержит только открытые настройки.

## Правила, которые защищает база

**Одна строка статистики на кампанию в день.** `UNIQUE (campaign_id, date)`. Повторная синхронизация обновит строку, а не создаст вторую.

**Ручные данные важнее импортированных.** Поле `data_source` принимает значения `manual`, `mock` или `binom`. Импорт выполняет UPSERT, то есть вставку, которая при совпадении ключа превращается в обновление:

```sql
INSERT INTO campaign_statistics
  (campaign_id, date, impressions, clicks, conversions, spend, revenue, data_source)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
ON CONFLICT (campaign_id, date) DO UPDATE
SET impressions = EXCLUDED.impressions,
    clicks      = EXCLUDED.clicks,
    conversions = EXCLUDED.conversions,
    spend       = EXCLUDED.spend,
    revenue     = EXCLUDED.revenue,
    data_source = EXCLUDED.data_source,
    updated_at  = now()
WHERE campaign_statistics.data_source <> 'manual';
```

`EXCLUDED` это строка, которую пытались вставить. Последнее условие не даёт импорту затереть ручную запись. Когда человек вносит данные за день, где уже есть импорт, строка становится `manual`. Двойного учёта нет, потому что строка всегда одна.

**Только одна синхронизация одновременно.** Частичный уникальный индекс действует только на строки, подходящие под условие:

```sql
CREATE UNIQUE INDEX one_running_sync_per_integration
ON synchronization_logs (integration_id)
WHERE status = 'running';
```

Если сервер упадёт посреди синхронизации, строка останется в статусе `running`. Поэтому перед запуском слишком старые записи `running` помечаются как `failed`.

**Число события хранится отдельно от текста.** Поле `value` в `notifications` содержит убыток или превышение бюджета в долларах, а для `low_roi` проценты. У событий без числа там `NULL`.

**Сообщение Telegram не теряется и не дублируется.** Таблица `telegram_messages` это очередь. Сообщение попадает в неё в одной транзакции с уведомлением. `dedupe_key` уникален, а `topic` (тип и кампания без даты) нужен для паузы между похожими сообщениями.

**Уведомления не повторяются.** `UNIQUE (user_id, dedupe_key)`. Ключ строится из типа, кампании и дня, например `negative_profit:42:2026-01-15`.

**Кампания импортируется один раз.** `UNIQUE (integration_id, external_id)`. Оба поля заполнены или оба пусты: внешний номер без системы, которая его выдала, ничего не значит.

**Архив согласован со статусом.** `CHECK ((status = 'archived') = (archived_at IS NOT NULL))`. Восстановленная кампания получает статус `paused`, чтобы ничего не стало активным случайно.

**Значения допустимы.** `CHECK` запрещает отрицательные показы, клики, конверсии и расходы, неизвестные роли и статусы, нулевой бюджет.

**Пароль нельзя сохранить открытым текстом.** `CHECK` принимает только строку, похожую на хеш bcrypt: начинается с `$2`, длина 60 символов.

**`updated_at` база не меняет сама.** Каждый `UPDATE` в коде пишет `updated_at = now()` явно. Триггер сделал бы это незаметно, а здесь запрос показывает всё, что он делает.

## Как работают миграции

`npm run db:migrate` запускает [migrator.js](../../server/database/migrator.js). Файлы выполняются по порядку номеров, каждый один раз.

- **Одна транзакция.** Ошибка в любом новом файле отменяет весь запуск, и база остаётся прежней.
- **Блокировка.** Если миграции запущены дважды сразу, второй запуск ждёт первого (`pg_advisory_xact_lock`).
- **Контрольная сумма.** В `schema_migrations` хранится отпечаток каждого выполненного файла. Если файл изменили, команда остановится с ошибкой `was changed after it had been applied`. Исправление всегда записывается в новую миграцию.

`npm run db:status` показывает, какие миграции выполнены.

## Удаление

Кампании и источники не удаляются, а помечаются архивными. Это называется мягким удалением: история сохраняется, старые отчёты не меняются. Пользователей можно только деактивировать. Внешние ключи используют `ON DELETE RESTRICT`, поэтому база не даст удалить пользователя с кампаниями.

### Срок хранения истории

Эти таблицы растут постоянно, поэтому задача `cleanup` каждую ночь в 03:30 UTC удаляет старые строки. Числа находятся в [cleanupRepository.js](../../server/src/repositories/cleanupRepository.js).

| Что                           | Срок     | Почему                                                            |
| ----------------------------- | -------- | ----------------------------------------------------------------- |
| `synchronization_logs`        | 30 дней  | Нужны для поиска сбоев. Последний успешный запуск остаётся всегда |
| `telegram_messages`           | 30 дней  | Повтор события старше суток невозможен, а пауза не длиннее недели |
| `notifications`, прочитано    | 90 дней  | Событие уже увидели                                               |
| `notifications`, не прочитано | 180 дней | Запас на долгий отпуск                                            |
| `activity_logs`               | 365 дней | Ответ на вопрос «кто это изменил» бывает нужен через месяцы       |

Статистика, кампании, заметки и пользователи не удаляются никогда.

## Индексы

Индекс ускоряет поиск, но занимает место и замедляет запись. Поэтому он нужен только под реальные запросы.

| Индекс                                                    | Какой запрос ускоряет                      |
| --------------------------------------------------------- | ------------------------------------------ |
| `campaign_statistics (campaign_id, date)`, уникальный     | История одной кампании                     |
| `campaign_statistics (date)`                              | Dashboard за период                        |
| `campaigns (assigned_user_id, status)`                    | Кампании одного баера                      |
| `campaigns (traffic_source_id)`                           | Кампании одного источника                  |
| `campaign_notes (campaign_id, created_at DESC)`           | Заметки одной кампании                     |
| `notifications (user_id, created_at DESC)`                | Последние уведомления пользователя         |
| `synchronization_logs (integration_id, started_at DESC)`  | История синхронизаций                      |
| `activity_logs (entity_type, entity_id, created_at DESC)` | Журнал действий одной кампании             |
| `activity_logs (created_at DESC)`                         | Общий журнал, новые записи сверху          |
| `traffic_sources (lower(name))`, уникальный               | Запрет одинаковых названий источников      |
| `users (lower(email))`, уникальный                        | Вход, `A@x.com` и `a@x.com` это один адрес |

## Как считаются показатели

```sql
SELECT
  SUM(spend)                                                AS spend,
  SUM(revenue)                                              AS revenue,
  SUM(revenue) - SUM(spend)                                 AS profit,
  (SUM(revenue) - SUM(spend)) / NULLIF(SUM(spend), 0) * 100 AS roi,
  SUM(spend) / NULLIF(SUM(conversions), 0)                  AS cpa
FROM campaign_statistics
WHERE date BETWEEN $1 AND $2;
```

`NULLIF(x, 0)` превращает ноль в `NULL`, а деление на `NULL` даёт `NULL` вместо ошибки. Клиент покажет вместо него длинное тире. Все отношения считаются из сумм, а не из средних.
