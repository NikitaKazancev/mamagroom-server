# Тексты и показатели

Один ключ type и name в catalog_constants хранит обе версии текста. Перечень допустимых пар задан в src/entities/constant/utils/constant.types.ts. Раздел studio используется на главной. Старые разделы сохранены для совместимости.

GET /api/constants/studio возвращает полный список действующих текстов из PostgreSQL. Поля value и valueEn содержат отображаемую пару, defaultValue и defaultValueEn показывают результат сброса. При отсутствии правки updatedAt равен null. Исходные переводы находятся в studio_text_defaults, правки в catalog_constants. Старый GET /api/constants?type=studio показывает только правки, совместим с предыдущим клиентом.

Первое сохранение через POST требует constantPost. Образец тела запроса

```json
{"type":"studio","name":"title","value":"Груминг","valueEn":"Grooming"}
```

PUT требует constantPut и дополнительно expectedUpdatedAt из GET. DELETE требует constantDelete, type, name и expectedUpdatedAt в query. Для studio сброс удаляет только правку и возвращает исходные переводы из БД. Конфликт версии или повторное создание возвращает 409. Все операции доступны с fullAccess. Не храни секреты в публичных текстах.

Оба текста должны содержать непробельный символ. У прежних числовых показателей reviews (кроме title) одно общее значение value, без valueEn. Оценка от 0 до 5, доля от 0 до 1, количество целое неотрицательное.

После записи через админку Next.js сбрасывает тег constants для обоих языков на репликах. Прямой вызов API кэш Next.js не обновляет.
