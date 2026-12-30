BEGIN;

DROP TABLE "_ProcedureToResponseFromAI";
DROP TABLE "responses_from_ai";

ALTER TYPE "roles" RENAME TO "roles_old";
CREATE TYPE "roles" AS ENUM (
    'fullAccess',
    'deleteMarkedForDeletion',
    'userGet',
    'userPost',
    'userPut',
    'userDelete',
    'breedPost',
    'breedPut',
    'breedDelete',
    'constantPost',
    'constantPut',
    'constantDelete',
    'headerNavbarLinkPost',
    'headerNavbarLinkPut',
    'headerNavbarLinkDelete',
    'mainSliderPost',
    'mainSliderPut',
    'mainSliderDelete',
    'masterPost',
    'masterPut',
    'masterDelete',
    'pricePost',
    'pricePut',
    'priceDelete',
    'procedurePost',
    'procedurePut',
    'procedureDelete',
    'vacancyPost',
    'vacancyPut',
    'vacancyDelete',
    'valuePost',
    'valuePut',
    'valueDelete',
    'reviewPost',
    'reviewPut',
    'reviewDelete',
    'filePostPut'
);
ALTER TABLE "users" ALTER COLUMN "roles" TYPE "roles"[]
USING array_remove(array_remove(array_remove(array_remove(
    "roles"::text[], 'responseFromAIGet'), 'responseFromAIPost'),
    'responseFromAIPut'), 'responseFromAIDelete')::"roles"[];
DROP TYPE "roles_old";

COMMIT;
