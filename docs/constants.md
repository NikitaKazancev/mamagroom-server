# Тексты и показатели сайта

Первичный ключ в таблице constants состоит из language (ru или en), type и name. Переводы независимы. Источник разрешённых сочетаний — src/entities/constant/utils/constant.types.ts.

| Раздел | Поля |
| --- | --- |
| vacancies-page | main-title и main-description |
| masters-page, cats-page, dogs-page | те же два поля, about-us-title, about-us-description, values-title |
| home-page | те же пять полей и procedures-for-dogs-title, procedures-for-dogs-description, procedures-for-cats-title, procedures-for-cats-description |
| reviews | title, rating, amount, personal-rating, personal-amount, clean-rating, clean-amount |

GET /api/constants принимает любые из трёх фильтров ключа. Например, GET /api/constants?language=ru&type=home-page&name=main-title возвращает массив из одной записи либо пустой массив. Запрос без фильтров возвращает все языки. Не храни здесь секреты.

POST /api/constants требует constantPost и создаёт запись (201). При совпадении ключа вернётся 409. PUT требует constantPut и заменяет только value (200). DELETE требует constantDelete и весь ключ в query. Удаление окончательное. Для отсутствующего ключа PUT и DELETE возвращают 404. Все три операции доступны с fullAccess.

Пример тела POST или PUT

```json
{"language":"ru","type":"masters-page","name":"about-us-title","value":"Наша команда"}
```

Значения передаются строками. Текст должен содержать хотя бы один непробельный символ. Общий рейтинг от 0 до 5, personal-rating и clean-rating от 0 до 1 (0.8 означает 80%). Для дробей используй точку. Количество отзывов задаётся целым неотрицательным числом.

В форме сайта режим сохранения зависит от наличия записи при открытии. Конфликт создания не перезаписывает чужую запись. Обнови страницу перед повторной правкой. Для полей с формами seed не обязателен. Поля, используемые только в разметке для поисковиков, можно заполнить через API.

Приложение читает константы из основной БД. Next.js кэширует публичные запросы на 1800 секунд. При наличии cookie входа читает без кэша. Успешная запись через Server Action сбрасывает тег constants на обслужившей запрос реплике. Прямой вызов API кэш Next.js не обновляет.

Добавляя поле, согласуй серверный перечень, типы клиента, форму, вывод в обоих языках, тесты и демоданные prisma/seed.cjs. Для новой пары ключей миграция не нужна.
