# Урок 6. Промисы и async/await

## 1. Простое объяснение

В кафе вы делаете заказ и получаете номерок. Номерок это ещё не кофе, а обещание: кофе либо приготовят, либо скажут, что зёрна закончились. Пока его готовят, вы не стоите у кассы, и касса принимает других.

**Промис** (promise) это такой номерок. **`await`** означает: «продолжу эту функцию, когда по номерку придёт ответ».

## 2. Техническое объяснение

JavaScript выполняет ваш код в одном потоке. Если бы он ждал ответ базы 50 мс, стоя на месте, остальные пользователи ждали бы тоже. Поэтому долгие операции (сеть, диск, таймеры) выполняются в стороне, а их продолжение ставится в очередь. Очередью управляет **event loop** (цикл событий).

У промиса три состояния: `pending` (ждём), `fulfilled` (есть значение), `rejected` (есть ошибка). Из второго и третьего он уже не выходит.

- `async` перед функцией означает: она всегда возвращает промис.
- `await` приостанавливает **только эту функцию**, а не всю программу.
- Ошибка промиса под `await` превращается в обычное исключение, её ловит `try/catch`.

| Инструмент           | Когда использовать                                             |
| -------------------- | -------------------------------------------------------------- |
| `await a; await b;`  | Второе действие зависит от первого                             |
| `Promise.all`        | Действия независимы, нужны все. Одна ошибка прерывает ожидание |
| `Promise.allSettled` | Нужны все результаты, даже если часть упала                    |
| `Promise.race`       | Нужен первый завершившийся                                     |

## 3. Пример из проекта

Список уведомлений требует двух независимых запросов: страница строк и их общее число.

```js
const [page, count] = await Promise.all([
  pool.query('SELECT ... LIMIT $4 OFFSET $5', [...]),
  pool.query('SELECT COUNT(*) ...', [...]),
]);
```

Если каждый занимает 20 мс, вместе они займут около 20 мс, а не 40.

## 4. Файлы

- [server/src/repositories/notificationRepository.js](../../server/src/repositories/notificationRepository.js): `Promise.all`
- [server/src/integrations/mockProvider.js](../../server/src/integrations/mockProvider.js): последовательный `await` в цикле
- [server/src/services/syncService.js](../../server/src/services/syncService.js): `try/catch` вокруг `await`
- [server/src/config/database.js](../../server/src/config/database.js): `withTransaction` и `finally`

## 5. Построчный разбор

Чтение страниц в `mockProvider.js`:

```js
async function getAllPages(path, schema, { signal, ...query } = {}) {
  const rows = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const address = new URL(path, url);
    address.search = new URLSearchParams({ ...query, page, limit: PAGE_SIZE });

    const body = parseResponse(schema, await getJson(address, { headers, signal }));
    rows.push(...body.data);
    if (page >= body.pagination.total_pages) {
      return rows;
    }
  }
  throw new ProviderError('INVALID_RESPONSE', 'The provider sent too many pages');
}
```

| Строка                         | Что делает                                                                  |
| ------------------------------ | --------------------------------------------------------------------------- |
| `async function`               | Вызов сразу вернёт промис, а не массив                                      |
| `await getJson(...)`           | Функция ждёт страницу. Сервер в это время отвечает другим пользователям     |
| `page >= ...total_pages`       | Сколько страниц, известно только из ответа. Поэтому запросы идут по очереди |
| `return rows`                  | Промис переходит в `fulfilled` со значением `rows`                          |
| `throw new ProviderError(...)` | Промис переходит в `rejected`                                               |

А почему в [syncService.js](../../server/src/services/syncService.js) `await` стоит внутри `try`? Без `await` функция вышла бы из `try` раньше, чем случится ошибка, и `catch` её бы не увидел.

## 6. Частые ошибки новичков

- Забыть `await`. В переменной окажется промис, а условие `if (promise)` всегда истинно.
- `items.forEach(async (item) => { await save(item); })`. `forEach` не ждёт. Нужен `for...of` или `Promise.all(items.map(...))`.
- `Promise.all` на тысячу запросов. Они начнутся одновременно и перегрузят базу.
- Промис без обработки ошибки. Node.js по умолчанию завершит процесс.
- Долгое вычисление внутри `async`. `async` не создаёт новый поток, цикл на миллиард шагов всё равно остановит сервер.

## 7 и 8. Вопросы с собеседования и ответы

**1. Что такое промис?**
Объект, который представляет результат ещё не завершённой операции. Состояния: `pending`, `fulfilled`, `rejected`.

**2. Блокирует ли `await` программу?**
Нет. Приостанавливается только эта функция, а event loop выполняет другие задачи.

**3. Чем `Promise.all` отличается от `Promise.allSettled`?**
`all` отклоняется при первой ошибке. `allSettled` ждёт всех и возвращает статус каждого.

**4. Что выполнится раньше: `setTimeout(fn, 0)` или `Promise.resolve().then(fn)`?**
Промис. Микрозадачи выполняются сразу после текущего кода, до следующего таймера.

**5. Как обработать ошибку в `async` функции?**
`try/catch` вокруг `await`. В Express 5 ошибка из `async` обработчика сама попадает в `errorHandler`.

## 9. Упражнение

Предскажите порядок вывода, потом проверьте в Node.js:

```js
console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
(async () => {
  console.log('4');
  await null;
  console.log('5');
})();
console.log('6');
```

## 10. Дополнительно

`Promise.all` прерывает **ожидание**, но не сами операции. Найдите в `httpClient.js` способ, которым операцию действительно останавливают.
