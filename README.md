# MamagrooM API

Для разработки нужны Node.js 24.15+ в ветке 24, npm и PostgreSQL 15+. В корне сервера создайте локальный `.env` с адресом `DATABASE_MAIN_URL`, `NODE_ENV=development`, ключом JWT и параметрами OAuth и reCAPTCHA. Для production задайте также `DATABASE_READ_URL`. Секреты в Git не добавляйте.

[Схема базы, связи и проверка миграций](docs/database.md). Для создания и обновления БД используйте миграции. Часть ограничений задана вручную в SQL и не воспроизводится через `prisma db push`.

## Запуск на пустой локальной БД

```sh
npm ci
npm run generate
npm run migrate-deploy
npm run dev
```

API доступен на http://localhost:8080/api. Загрузки находятся в `static/`. При изменении Prisma-схемы заново выполните `npm run generate`.

## Проверки

- `npm run typecheck` проверяет исходники и тесты.
- `npm run lint` выполняет ESLint без записи. Для исправлений есть `npm run lint:fix`.
- `npm run build` собирает сервер, `npm run prod` запускает `dist/src/main.js`.
- `npm test` выполняет E2E последовательно. Требуется отдельная локальная база с именем, оканчивающимся на `_test`. Укажите её URL без параметров в `DATABASE_TEST_URL`. Для подготовки этой БД задайте её адрес как `DATABASE_MAIN_URL` только на время запуска `npm run migrate-deploy`. Тесты сами создают тестового администратора и удаляют помеченные записи. Используйте пустую базу без рабочих данных.

## Выпуск

Образ собирается с npm. Скрипт из mamagroom-deploy запускает миграции отдельным Kubernetes Job перед обновлением подов. Инструкция находится в `mamagroom-deploy/.agents/deploy.md`. В кластере API получает файл доверенных публичных сертификатов через `PG_TLS_CA_FILE` и ожидаемое имя сертификата через `PG_TLS_SERVER_NAME`. Локально эти переменные не нужны.


### Окончательная очистка

Сначала запроси GET /api/delete-marked-for-deletion с правом deleteMarkedForDeletion. Проверь counts, включая зависимые цены, пункты меню и сессии. Только после подтверждения передай revision в заголовке x-purge-revision запроса DELETE по тому же адресу. При 409 заново проверь состав.
