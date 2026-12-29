# REST API

Базовый адрес: `http://localhost:3000/api/v1`. Данные передаются в формате JSON.

Все адреса, кроме `/health`, `/ready`, `/auth/login`, `/auth/demo` и `/auth/logout`, требуют входа. Сессия хранится в cookie `undercore_session`, браузер и Postman прикладывают её сами.

| Роль          | Что видит                                                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin`       | Все кампании и пользователей                                                                                                                                                        |
| `media_buyer` | Только назначенные кампании, их статистику, заметки и записи журнала. Dashboard, отчёты и источники считаются по ним. `/users`, `/integrations` и изменение источников отвечают 403 |

Чужая кампания отвечает 404, как несуществующая. Медиабайер может назначать кампании только себе, иначе 403.

В демо любое изменение отвечает 403 с кодом `DEMO_READ_ONLY`, а `/auth/me` содержит `isDemo: true`.

Запросы `POST`, `PATCH` и `DELETE` со страниц других сайтов отклоняются с кодом `INVALID_ORIGIN`.

## Как попробовать

1. Запустите базу и сервер: `npm run dev:server`.
2. Запустите ещё клиент, `npm run dev:client`, войдите и откройте <http://localhost:5173/api/v1/campaigns?limit=2>.
3. Для остальных методов импортируйте в Postman файл [undercore.postman_collection.json](undercore.postman_collection.json). Запускайте папки сверху вниз: запрос **Create a campaign** запоминает номер новой кампании для следующих.

То же самое в PowerShell:

```powershell
$api = "http://localhost:3000/api/v1"
$login = @{ email = "demo@undercore.example"; password = "underdemo" } | ConvertTo-Json
Invoke-RestMethod "$api/auth/login" -Method Post -ContentType "application/json" -Body $login -SessionVariable session

(Invoke-RestMethod "$api/dashboard/summary" -WebSession $session).data.current

$body = @{ dailyBudget = "250.00" } | ConvertTo-Json
Invoke-RestMethod "$api/campaigns/433" -Method Patch -ContentType "application/json" -Body $body -WebSession $session
```

## Адреса

| Метод и адрес                       | Что делает                                                        | Успех |
| ----------------------------------- | ----------------------------------------------------------------- | ----- |
| `GET /health`, `GET /ready`         | Состояние сервера и базы                                          | 200   |
| `POST /auth/login`                  | Вход                                                              | 200   |
| `GET /auth/demo`                    | Есть ли на сервере публичное демо: `isAvailable`                  | 200   |
| `POST /auth/demo`                   | Вход в демо без пароля, `role`: `admin` или `media_buyer`         | 200   |
| `POST /auth/logout`                 | Выход в этом браузере, повтор безопасен                           | 204   |
| `GET /auth/me`                      | Кто вошёл, вместе с настройками `preferences`                     | 200   |
| `PATCH /auth/me`                    | Меняет своё имя                                                   | 200   |
| `PATCH /auth/password`              | Меняет свой пароль, завершает остальные сессии                    | 204   |
| `GET /users`, `GET /users/:id`      | Пользователи, только для администратора                           | 200   |
| `POST /users`                       | Создаёт пользователя, только для администратора                   | 201   |
| `PATCH /users/:id`                  | Меняет данные, роль, пароль или `isActive`, только он же          | 200   |
| `POST /users/:id/campaigns`         | Передаёт до 100 кампаний этому медиабайеру, только он же          | 200   |
| `GET /campaigns`                    | Список кампаний с показателями                                    | 200   |
| `GET /campaigns/:id`                | Одна кампания                                                     | 200   |
| `GET /campaigns/export`             | Все подходящие кампании файлом CSV                                | 200   |
| `GET /campaigns/options`            | Источники и медиабайеры для фильтров и форм                       | 200   |
| `POST /campaigns`                   | Создаёт кампанию                                                  | 201   |
| `PATCH /campaigns/:id`              | Меняет переданные поля                                            | 200   |
| `DELETE /campaigns/:id`             | Отправляет в архив, повтор безопасен                              | 204   |
| `POST /campaigns/:id/restore`       | Возвращает из архива со статусом `paused`                         | 200   |
| `POST /campaigns/:id/duplicate`     | Создаёт копию: черновик без статистики                            | 201   |
| `POST /campaigns/bulk-archive`      | Архивирует до 100 кампаний, все или ни одной                      | 200   |
| `GET /campaigns/:id/notes`          | Заметки, новые сверху                                             | 200   |
| `POST /campaigns/:id/notes`         | Добавляет заметку                                                 | 201   |
| `GET /campaigns/:id/statistics`     | Дни одной кампании, новые сверху                                  | 200   |
| `POST /campaigns/:id/statistics`    | Вносит день вручную, заменяет импортированные данные              | 201   |
| `GET /statistics`                   | Дневные записи всех кампаний, по страницам                        | 200   |
| `PATCH /statistics/:id`             | Меняет запись, внесённую вручную                                  | 200   |
| `GET /dashboard/summary`            | Итоги периода и сравнение с предыдущим                            | 200   |
| `GET /dashboard/chart`              | Итоги по дням                                                     | 200   |
| `GET /dashboard/trend`              | Каждый день рядом с тем же днём прошлого периода                  | 200   |
| `GET /dashboard/sources`            | Доли источников трафика                                           | 200   |
| `GET /dashboard/top-campaigns`      | Лучшие (`order=desc`) или худшие (`order=asc`) по прибыли         | 200   |
| `GET /traffic-sources`              | Все источники с показателями                                      | 200   |
| `POST /traffic-sources`             | Создаёт источник, только для администратора                       | 201   |
| `PATCH /traffic-sources/:id`        | Меняет название, только он же                                     | 200   |
| `DELETE /traffic-sources/:id`       | Отправляет в архив, только он же                                  | 204   |
| `POST /traffic-sources/:id/restore` | Возвращает из архива, только он же                                | 200   |
| `GET /reports`                      | Отчёт с группировкой и строкой Total                              | 200   |
| `GET /reports/export`               | Тот же отчёт файлом CSV                                           | 200   |
| `GET /activity-logs`                | Журнал действий, новые записи сверху                              | 200   |
| `GET /notifications`                | Свои уведомления и число непрочитанных                            | 200   |
| `PATCH /notifications/:id/read`     | Отмечает одно прочитанным                                         | 204   |
| `PATCH /notifications/read-all`     | Отмечает все прочитанными                                         | 200   |
| `GET /settings`                     | Свои настройки                                                    | 200   |
| `PATCH /settings/alerts`            | Меняет свои правила уведомлений                                   | 200   |
| `PATCH /settings/preferences`       | Меняет свою тему, часовой пояс и период                           | 200   |
| `GET /integrations`                 | Интеграции и их последний запуск, только для администратора       | 200   |
| `PATCH /integrations/:id`           | Меняет открытые настройки, только он же                           | 200   |
| `GET /integrations/:id/logs`        | История синхронизаций, только он же                               | 200   |
| `POST /integrations/:id/test`       | Проверяет соединение или отправляет тест в Telegram, только он же | 200   |
| `POST /integrations/:id/sync`       | Читает и сохраняет статистику, только он же                       | 200   |
| `GET /integrations/:id/campaigns`   | Кампании внешней системы и их связи, только он же                 | 200   |
| `POST /integrations/:id/links`      | Связывает кампанию и загружает 30 дней, только он же              | 201   |
| `DELETE /integrations/:id/links`    | Удаляет связь, статистика остаётся, только он же                  | 204   |
| `GET /sync-status`                  | Время последней успешной синхронизации, для всех                  | 200   |

## Период и фильтры

Все `GET` с показателями принимают `from` и `to` в формате `YYYY-MM-DD`. Обе границы входят в период, дни считаются по UTC, максимум 366 дней. Без дат берутся последние 30 полных дней, то есть без сегодняшнего.

| Параметр                                               | Где работает                                         |
| ------------------------------------------------------ | ---------------------------------------------------- |
| `sourceId`, `userId`, `country`, `vertical`            | `/campaigns`, `/dashboard/*`, `/reports`             |
| `campaignId`                                           | `/statistics`, `/dashboard/*`, кроме `top-campaigns` |
| `dataSource`: `manual`, `mock`, `binom`                | `/statistics`                                        |
| `status`: `draft`, `active`, `paused`, `archived`      | `/campaigns`                                         |
| `performance`: `high` (ROI от 30%), `low` (ROI ниже 0) | `/campaigns`                                         |
| `search`: часть названия или `CMP-00433`               | `/campaigns`                                         |
| `sort` и `order` (`asc`, `desc`)                       | `/campaigns`, по умолчанию `spend` и `desc`          |
| `page`, `limit` (до 100, по умолчанию 20)              | `/campaigns`, `/statistics`                          |
| `limit` (до 20, по умолчанию 5), `order`               | `/dashboard/top-campaigns`                           |

Для `/reports` параметр `groupBy` принимает `campaign`, `source`, `country`, `vertical`, `buyer`, `day`, `week`, `month`, `weekday`. Сортировка: `id`, `name`, `campaigns`, любой показатель и `spendChange`, `revenueChange`, `profitChange`. Фильтр `status` работает так же, как у `/campaigns`. У `/reports/export` есть ещё `columns`: список колонок через запятую.

Для `/activity-logs`: `search`, `userId`, `entityType` (`campaign`, `source`, `user`, `integration`, `settings`), `entityId`, `from` и `to`. Здесь можно прислать только одну дату. Для `/notifications`: `state=unread` и `type`. У обоих есть `page` и `limit`.

Сортировать кампании можно по полям `id`, `name`, `status`, `trafficSource`, `assignedUser`, `countryCode`, `vertical`, `dailyBudget`, `createdAt` и по любому показателю. Кампании без значения всегда в конце.

Неизвестный параметр это ошибка 422. Иначе опечатка `?stauts=active` молча вернула бы все кампании.

## Тело запроса

**Вход:** `{ "email": "...", "password": "...", "remember": true }`. Без `remember` сессия длится до 12 часов и исчезает вместе с браузером, с ним 30 дней.

**Смена пароля:** `{ "currentPassword": "...", "newPassword": "..." }`. Новый пароль: от 12 символов и до 72 байт.

**Пользователь.** При создании обязательны все четыре поля. Для `PATCH` хватит одного, там же доступно `isActive`.

```json
{
  "fullName": "Nora New",
  "email": "nora@example.com",
  "role": "media_buyer",
  "password": "a long first password"
}
```

Новый пароль и отключение завершают сессии этого пользователя. Нельзя отключить себя, снять с себя роль администратора и сделать администратором того, у кого есть кампании: ответ 409.

**Кампания.** При создании обязательны все поля, кроме `status` (по умолчанию `draft`). Для `PATCH` хватит одного.

```json
{
  "name": "Solar Quote / DE",
  "status": "draft",
  "trafficSourceId": 3,
  "assignedUserId": 2,
  "countryCode": "DE",
  "vertical": "Home services",
  "dailyBudget": "150.50"
}
```

`trafficSourceId` должен указывать на неархивный источник, `assignedUserId` на активного медиабайера. Медиабайер может не передавать `assignedUserId`: кампания достанется ему.

**Статистика.** Дата нужна только для `POST`: от сегодняшнего дня и до 89 дней назад. Кликов не больше, чем показов, конверсий не больше, чем кликов.

```json
{
  "date": "2026-01-15",
  "impressions": 1000,
  "clicks": 50,
  "conversions": 3,
  "spend": "40.00",
  "revenue": "66.50"
}
```

**Массовый архив и назначение кампаний:** `{ "ids": [433, 434] }`. **Источник:** `{ "name": "Bing Ads" }`.

**Правила уведомлений:** любые из полей `negativeProfit`, `budgetExceeded`, `lowRoi`, `syncResult` (`true` или `false`) и `minRoi` (целое число процентов).

**Интеграция:** `isEnabled`, `syncIntervalMinutes` (от 5 до 1440) для `mock` и `binom`, `chatId` для `telegram`. Ключи и токены через API не передаются никогда. **Связь:** `{ "externalId": "mock-433", "campaignId": 433 }`. Для удаления `externalId` передаётся в адресе. **Заметка:** `{ "body": "Text" }`.

**Деньги передаются текстом** в обе стороны. Число JSON превратилось бы в JavaScript в двоичную дробь и могло бы потерять точность.

## Ответы

Успех:

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 33,
    "statusCounts": { "all": 50, "active": 33, "paused": 8, "archived": 5, "draft": 4 }
  }
}
```

`meta` есть только у списков со страницами. `statusCounts` не зависит от фильтра `status`, чтобы на соседних вкладках оставались их числа.

Показатели: `impressions`, `clicks`, `conversions`, `spend`, `revenue`, `profit`, `roi`, `roas`, `conversionRate`, `ctr`, `cpa`, `cpc`. Если показатель нельзя посчитать, например CPA без конверсий, придёт `null`.

В `/dashboard/summary` поле `changes` содержит изменения в процентах, а для `roi` и `conversionRate` в пунктах. Если для прошлого периода нет полной истории, `changes` равно `null`.

Ошибка:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid data",
    "details": [
      { "field": "dailyBudget", "message": "Enter an amount from 0.01 to 1000000" }
    ]
  }
}
```

`details` есть только у `VALIDATION_ERROR`. Если лишнее поле, `field` равно `body` или `query`.

| Статус | `code`                                                                                                               | Когда                                                                |
| ------ | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 400    | `INVALID_JSON`, `BAD_REQUEST`                                                                                        | Тело или адрес нельзя прочитать                                      |
| 401    | `UNAUTHENTICATED`                                                                                                    | Нет сессии, она истекла или отозвана                                 |
| 401    | `INVALID_CREDENTIALS`                                                                                                | Неправильный email или пароль                                        |
| 403    | `FORBIDDEN`                                                                                                          | Действие не для этой роли                                            |
| 403    | `INVALID_ORIGIN`                                                                                                     | Запрос отправила страница другого сайта                              |
| 403    | `DEMO_READ_ONLY`                                                                                                     | Посетитель демо пытается что-то изменить                             |
| 404    | `NOT_FOUND`                                                                                                          | Нет такого адреса или записи                                         |
| 409    | `CONFLICT`                                                                                                           | Запрос правильный, но состояние данных мешает: кампания в архиве     |
| 413    | `PAYLOAD_TOO_LARGE`                                                                                                  | Тело больше 100 КБ                                                   |
| 422    | `VALIDATION_ERROR`                                                                                                   | Неправильные значения                                                |
| 429    | `TOO_MANY_ATTEMPTS`                                                                                                  | 5 неправильных паролей за 15 минут, ждать `Retry-After` секунд       |
| 500    | `INTERNAL_ERROR`                                                                                                     | Ошибка в коде. Подробности в логе сервера                            |
| 409    | `NOT_CONFIGURED`                                                                                                     | В окружении сервера нет адреса или ключа внешней системы             |
| 502    | `TIMEOUT`, `UNREACHABLE`, `RATE_LIMITED`, `PROVIDER_FAILED`, `ACCESS_DENIED`, `REQUEST_REJECTED`, `INVALID_RESPONSE` | Подвела внешняя система, см. [интеграции](../integrations/README.md) |
| 503    | `DATABASE_UNAVAILABLE`                                                                                               | База недоступна                                                      |

В каждом ответе есть заголовок `X-Request-Id`. По этому номеру запрос можно найти в логе.
