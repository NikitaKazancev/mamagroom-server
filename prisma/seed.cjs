// Explicit demo data only. Never run from a migration or application startup.
require("dotenv/config");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

function connect() {
  const connectionString = process.env.DATABASE_MAIN_URL;
  const { hostname } = new URL(connectionString);
  if (["localhost", "127.0.0.1", "[::1]"].includes(hostname)) {
    return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }
  if (
    !process.argv.includes("--production-demo") ||
    !process.env.PG_TLS_CA_FILE
  ) {
    throw Error("Remote demo requires --production-demo and PostgreSQL TLS");
  }
  const { PrismaService } = require("../dist/src/prisma.service");
  return new PrismaService();
}

const breeds = [
  ["smallDog", "smallDog", "Шпиц", "Pomeranian"],
  ["mediumDog", "mediumDog", "Корги", "Corgi"],
  ["bigDog", "bigDog", "Лабрадор", "Labrador"],
  ["cat", "cat", "Мейн-кун", "Maine Coon"],
  ["malt", "smallDog", "Мальтипу", "Maltipoo"],
  ["york", "smallDog", "Йоркширский терьер", "Yorkshire Terrier"],
  ["bichon", "smallDog", "Бишон фризе", "Bichon Frise"],
  ["poodle", "smallDog", "Той-пудель", "Toy Poodle"],
  ["brit", "cat", "Британская", "British Shorthair"],
  ["scot", "cat", "Шотландская", "Scottish Fold"],
  ["siberian", "cat", "Сибирская", "Siberian"],
  ["short", "cat", "Домашняя короткошёрстная", "Domestic Shorthair"],
  ["husky", "bigDog", "Хаски", "Husky"],
  ["golden", "bigDog", "Золотистый ретривер", "Golden Retriever"],
  ["beagle", "mediumDog", "Бигль", "Beagle"],
  ["spaniel", "mediumDog", "Кокер-спаниель", "Cocker Spaniel"],
];
const services = [
  ["Вычёсывание", "Brushing"],
  ["Стрижка когтей", "Nail trim"],
  ["Комплексный уход", "Full grooming"],
  ["Мытьё и сушка", "Bath and blow-dry"],
  ["Знакомство щенка с салоном", "Puppy introduction"],
  ["Гигиенический уход", "Hygiene care"],
  ["Модельная стрижка", "Breed styling"],
  ["Экспресс-линька", "De-shedding"],
];
async function seed(db) {
  const data = { breed: [], procedure: [], price: [] };
  for (const language of ["ru", "en"]) {
    const ru = language === "ru",
      prefix = "demo-" + language + "-";
    for (const [j, pair] of services.entries())
      data.procedure.push({
        id: prefix + "service-" + j,
        language,
        name: ru ? pair[0] + " (демо)" : pair[1] + " (demo)",
      });
    for (const [i, [slug, type, russian, english]] of breeds.entries()) {
      const breedId = prefix + slug,
        cat = type === "cat";
      data.breed.push({
        id: breedId,
        type,
        language,
        name: ru ? russian : english,
      });
      const [kg, start] = {
        smallDog: [3, 2400],
        mediumDog: [10, 3100],
        bigDog: [25, 4200],
        cat: [4, 2700],
      }[type];
      const add = (
        j,
        price,
        time,
        weight = null,
        maxPrice = null,
        description = null,
        suffix = "",
      ) =>
        data.price.push({
          id: breedId + "-" + j + suffix,
          breedId,
          procedureId: prefix + "service-" + j,
          price,
          time,
          weight,
          maxPrice,
          description,
        });
      add(0, 1200 + (i % 4) * 200, 45 + (i % 4) * 5);
      add(1, 450, 15);
      add(
        2,
        start,
        90,
        kg,
        null,
        ru
          ? "Мытьё, сушка, расчёсывание и когти"
          : "Bath, drying, brushing and nails",
      );
      add(
        2,
        start + 400,
        120,
        kg,
        start + 800,
        ru
          ? "Дополнительное время для густой шерсти"
          : "Extra time for a dense coat",
        "-long",
      );
      add(2, start + 900, 120, kg * 2, null, null, "-large");
      add(3, start - 700, 60);
      if (!cat)
        add(
          4,
          1100,
          30,
          null,
          null,
          ru ? "Первый короткий визит" : "Short first visit",
        );
      add(5, 850, 30);
      if (["malt", "bichon", "poodle", "york", "spaniel"].includes(slug))
        add(6, start + 800, 150, kg, start + 1400);
      else add(7, start - 500, 75, kg);
    }
  }
  const summary = [];
  await db.$transaction(
    async (tx) => {
      for (const [model, rows] of Object.entries(data)) {
        if (model !== "price") {
          const matches = await tx[model].findMany({
            where: {
              OR: rows.flatMap(({ id, language, name }) => [
                { id },
                { language, name },
              ]),
            },
          });
          for (const row of matches)
            if (
              row.isDeleted ||
              !rows.some(
                (r) =>
                  r.id === row.id &&
                  r.name === row.name &&
                  r.language === row.language &&
                  r.type === row.type,
              )
            )
              throw Object.assign(new Error(), {
                code: "Catalog conflict before demo insert: " + model,
              });
        }
        const { count } = await tx[model].createMany({
          data: rows,
          skipDuplicates: true,
        });
        summary.push({
          model,
          inserted: count,
          total: await tx[model].count(),
        });
      }
    },
    { isolationLevel: "Serializable", timeout: 30000 },
  );
  console.table(summary);
}

const db = connect();
seed(db)
  .catch((error) => {
    console.error("Demo seed failed", error.code || error.name);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
