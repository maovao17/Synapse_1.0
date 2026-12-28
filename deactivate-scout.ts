import { prisma } from "./src/db/client.js";

async function main() {
  await prisma.agent.update({
    where: {
      id: "cmy77qwco0000tg2wjv0bx447",
    },
    data: {
      status: "inactive",
    },
  });

  console.log("Original Scout deactivated successfully.");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });