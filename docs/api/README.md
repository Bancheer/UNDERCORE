# REST API

Базовый адрес: `http://localhost:3000/api/v1`. Данные передаются в формате JSON.

До Phase 4 входа нет: запросы выполняются от имени первого администратора, а сервер отвечает только на том компьютере, где запущен.

## Как попробовать

1. Запустите базу и сервер: `npm run dev:server`.
2. Откройте в браузере <http://localhost:3000/api/v1/campaigns?limit=2>.
3. Для остальных методов импортируйте в Postman файл [undercore.postman_collection.json](undercore.postman_collection.json). Запускайте папки сверху вниз: запрос **Create a campaign** запоминает номер новой кампании для следующих.

То же самое в PowerShell:

```powershell
$api = "http://localhost:3000/api/v1"
(Invoke-RestMethod "$api/dashboard/summary").data.current

$body = @{ dailyBudget = "250.00" } | ConvertTo-Json
Invoke-RestMethod "$api/campaigns/433" -Method Patch -ContentType "application/json" -Body $body
```

## Адреса

| Метод и адрес                    | Что делает                                                | Успех |
| -------------------------------- | --------------------------------------------------------- | ----- |
| `GET /health`, `GET /ready`      | Состояние сервера и базы                                  | 200   |
| `GET /campaigns`                 | Список кампаний с показателями                            | 200   |
| `GET /campaigns/:id`             | Одна кампания                                             | 200   |
| `POST /campaigns`                | Создаёт кампанию                                          | 201   |
| `PATCH /campaigns/:id`           | Меняет переданные поля                                    | 200   |
| `DELETE /campaigns/:id`          | Отправляет в архив, повтор безопасен                      | 204   |
| `POST /campaigns/:id/restore`    | Возвращает из архива со статусом `paused`                 | 200   |
| `POST /campaigns/:id/duplicate`  | Создаёт копию: черновик без статистики                    | 201   |
| `POST /campaigns/bulk-archive`   | Архивирует до 100 кампаний, все или ни одной              | 200   |
| `GET /campaigns/:id/notes`       | Заметки, новые сверху                                     | 200   |
| `POST /campaigns/:id/notes`      | Добавляет заметку                                         | 201   |
| `GET /campaigns/:id/statistics`  | Дни одной кампании, новые сверху                          | 200   |
| `POST /campaigns/:id/statistics` | Вносит день вручную, заменяет импортированные данные      | 201   |
| `GET /statistics`                | Дневные записи всех кампаний, по страницам                | 200   |
| `PATCH /statistics/:id`          | Меняет запись, внесённую вручную                          | 200   |
| `GET /dashboard/summary`         | Итоги периода и сравнение с предыдущим                    | 200   |
| `GET /dashboard/chart`           | Итоги по дням                                             | 200   |
| `GET /dashboard/sources`         | Доли источников трафика                                   | 200   |
| `GET /dashboard/top-campaigns`   | Лучшие (`order=desc`) или худшие (`order=asc`) по прибыли | 200   |
| `GET /traffic-sources`           | Все источники с показателями                              | 200   |

## Период и фильтры

Все `GET` с показателями принимают `from` и `to` в формате `YYYY-MM-DD`. Обе границы входят в период, дни считаются по UTC, максимум 366 дней. Без дат берутся последние 30 полных дней, то есть без сегодняшнего.

| Параметр                                               | Где работает                                         |
| ------------------------------------------------------ | ---------------------------------------------------- |
| `sourceId`, `userId`, `country`, `vertical`            | `/campaigns` и `/dashboard/*`                        |
| `campaignId`                                           | `/statistics`, `/dashboard/*`, кроме `top-campaigns` |
| `dataSource`: `manual`, `mock`, `binom`                | `/statistics`                                        |
| `status`: `draft`, `active`, `paused`, `archived`      | `/campaigns`                                         |
| `performance`: `high` (ROI от 30%), `low` (ROI ниже 0) | `/campaigns`                                         |
| `search`: часть названия или `CMP-00433`               | `/campaigns`                                         |
| `sort` и `order` (`asc`, `desc`)                       | `/campaigns`, по умолчанию `spend` и `desc`          |
| `page`, `limit` (до 100, по умолчанию 20)              | `/campaigns`, `/statistics`                          |
| `limit` (до 20, по умолчанию 5), `order`               | `/dashboard/top-campaigns`                           |

Сортировать кампании можно по полям `id`, `name`, `status`, `trafficSource`, `assignedUser`, `countryCode`, `vertical`, `dailyBudget`, `createdAt` и по любому показателю. Кампании без значения всегда в конце.

Неизвестный параметр это ошибка 422. Иначе опечатка `?stauts=active` молча вернула бы все кампании.

## Тело запроса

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

`trafficSourceId` должен указывать на неархивный источник, `assignedUserId` на активного медиабайера.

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

**Массовый архив:** `{ "ids": [433, 434] }`. **Заметка:** `{ "body": "Text" }`.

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

| Статус | `code`                             | Когда                                                              |
| ------ | ---------------------------------- | ------------------------------------------------------------------ |
| 400    | `INVALID_JSON`, `BAD_REQUEST`      | Тело или адрес нельзя прочитать                                    |
| 403    | `FORBIDDEN`                        | Запрос не с этого компьютера или `NODE_ENV=production`, до Phase 4 |
| 404    | `NOT_FOUND`                        | Нет такого адреса или записи                                       |
| 409    | `CONFLICT`                         | Запрос правильный, но состояние данных мешает: кампания в архиве   |
| 413    | `PAYLOAD_TOO_LARGE`                | Тело больше 100 КБ                                                 |
| 422    | `VALIDATION_ERROR`                 | Неправильные значения                                              |
| 500    | `INTERNAL_ERROR`                   | Ошибка в коде. Подробности в логе сервера                          |
| 503    | `DATABASE_UNAVAILABLE`, `NO_USERS` | База недоступна или пуста                                          |

В каждом ответе есть заголовок `X-Request-Id`. По этому номеру запрос можно найти в логе.
