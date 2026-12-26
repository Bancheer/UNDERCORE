# PostgreSQL и MySQL на примерах UNDERCORE

Обе системы реляционные: таблицы, SQL, внешние ключи, транзакции. Основная часть запросов выглядит одинаково. Ниже места, где код UNDERCORE пришлось бы менять.

Сравнение сделано для PostgreSQL 16 и MySQL 8.4 и новее с движком InnoDB. Проект в MySQL не запускался. Всё, что касается PostgreSQL, проверено тестами проекта.

## Коротко

| Тема                    | PostgreSQL в проекте                  | MySQL                                                |
| ----------------------- | ------------------------------------- | ---------------------------------------------------- |
| Номер строки            | `GENERATED ALWAYS AS IDENTITY`        | `AUTO_INCREMENT`                                     |
| Параметры запроса       | `$1, $2`                              | `?, ?`                                               |
| UPSERT                  | `ON CONFLICT ... DO UPDATE ... WHERE` | `ON DUPLICATE KEY UPDATE`, без `WHERE`               |
| Получить вставленный id | `RETURNING id`                        | Отдельно: `LAST_INSERT_ID()` или `insertId` драйвера |
| Индекс с условием       | `CREATE UNIQUE INDEX ... WHERE`       | Нет, нужен обходной путь                             |
| Структура в транзакции  | `CREATE TABLE` можно отменить         | `CREATE TABLE` сразу фиксирует транзакцию            |
| Момент времени          | `TIMESTAMPTZ`                         | `TIMESTAMP`, только до 2038 года                     |
| JSON                    | `JSONB`                               | `JSON`                                               |
| Да или нет              | `BOOLEAN`                             | `BOOLEAN` это другое имя `TINYINT(1)`: 0 или 1       |
| Деление на ноль         | Ошибка                                | В `SELECT` вернёт `NULL`                             |
| `1 / 2`                 | `0`, целочисленное деление            | `0.5000`                                             |
| `'A' = 'a'`             | Нет                                   | Да, с настройкой сравнения по умолчанию              |

## UPSERT и ручные данные

PostgreSQL:

```sql
INSERT INTO campaign_statistics (campaign_id, date, spend, data_source)
VALUES ($1, $2, $3, 'mock')
ON CONFLICT (campaign_id, date) DO UPDATE
SET spend = EXCLUDED.spend
WHERE campaign_statistics.data_source <> 'manual';
```

В MySQL у обновления нет `WHERE`, поэтому условие переезжает в каждое поле:

```sql
INSERT INTO campaign_statistics (campaign_id, date, spend, data_source)
VALUES (?, ?, ?, 'mock') AS new
ON DUPLICATE KEY UPDATE
  spend = IF(campaign_statistics.data_source = 'manual', campaign_statistics.spend, new.spend);
```

Есть и второе отличие. `ON CONFLICT (campaign_id, date)` называет конкретное правило. `ON DUPLICATE KEY` срабатывает на любой уникальный ключ таблицы.

## Одна синхронизация одновременно

PostgreSQL проверяет уникальность только среди строк `running`:

```sql
CREATE UNIQUE INDEX ... ON synchronization_logs (integration_id) WHERE status = 'running';
```

В MySQL индексов с условием нет. Обычно используют то, что `NULL` может повторяться в уникальном индексе:

```sql
CREATE UNIQUE INDEX one_running_sync
ON synchronization_logs ((IF(status = 'running', integration_id, NULL)));
```

У завершённых записей значение `NULL`, и они друг другу не мешают.

## Миграции

В PostgreSQL создание таблиц можно отменить. Поэтому `migrator.js` выполняет все новые файлы в одной транзакции: ошибка в шестом файле отменит и первые пять. Это проверяет тест `leaves nothing behind when one of the files fails`.

MySQL при `CREATE TABLE` сам выполняет `COMMIT`. После ошибки часть таблиц останется, и исправлять придётся вручную. Поэтому там миграции делают маленькими: одно изменение на файл.

## Регистр букв

В PostgreSQL `Nina@x.com` и `nina@x.com` разные строки. Отсюда индекс `users (lower(email))`. В MySQL с обычной настройкой они равны, и хватило бы `UNIQUE (email)`. Зато поиск точного регистра потребует отдельной настройки.

## Как видит изменения параллельная транзакция

По умолчанию PostgreSQL использует `READ COMMITTED`: каждый запрос видит всё, что сохранено к его началу. MySQL использует `REPEATABLE READ`: транзакция до конца видит снимок, сделанный при первом чтении. Уровень можно поменять в обеих системах.

## Почему здесь PostgreSQL

Он указан в требованиях, и проект использует его сильные стороны: индекс с условием, UPSERT с `WHERE`, отмену структуры, `FILTER`. На MySQL всё это тоже решается, но дольше.

**Коротко для собеседования:** обе базы подходят для веб-приложений. PostgreSQL богаче возможностями SQL и строже к данным, MySQL очень распространён в веб-хостинге. Важнее знать общую часть: ключи, `JOIN`, индексы, транзакции.

Источники: руководство MySQL о [CREATE INDEX](https://dev.mysql.com/doc/refman/9.7/en/create-index.html), [INSERT](https://dev.mysql.com/doc/en/insert.html) и [неявном COMMIT](https://dev.mysql.com/doc/refman/9.7/en/implicit-commit.html).
