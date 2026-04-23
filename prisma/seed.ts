import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.board.count();
  if (existing > 0) {
    console.log("DB already has boards; skipping seed.");
    return;
  }

  const board = await prisma.board.create({
    data: {
      name: "Editorial Desk",
      description: "Sample board: ideas → drafted → reviewed → published.",
      codePrefix: "ED",
      columns: {
        create: [
          { name: "Ideas", order: 0 },
          { name: "Drafting", order: 1 },
          { name: "Review", order: 2 },
          { name: "Published", order: 3 },
        ],
      },
      fields: {
        create: [
          {
            key: "priority",
            label: "Priority",
            type: "select",
            order: 0,
            optionsJson: JSON.stringify({ choices: ["P0", "P1", "P2"] }),
          },
          { key: "owner", label: "Owner", type: "text", order: 1 },
          { key: "due", label: "Due date", type: "date", order: 2 },
          { key: "brief", label: "Brief", type: "longtext", order: 3 },
        ],
      },
    },
    include: { columns: true },
  });

  const samples = [
    { col: "Ideas", title: "Q3 launch overview", priority: "P1", owner: "Maya" },
    { col: "Ideas", title: "Customer testimonial roundup", priority: "P2", owner: "Jules" },
    { col: "Drafting", title: "Pricing page rewrite", priority: "P0", owner: "Sasha" },
    { col: "Review", title: "Investor letter — Q2", priority: "P1", owner: "Theo" },
  ];

  for (const [i, s] of samples.entries()) {
    const col = board.columns.find((c) => c.name === s.col)!;
    await prisma.task.create({
      data: {
        boardId: board.id,
        columnId: col.id,
        code: `${board.codePrefix}-${String(i + 1).padStart(3, "0")}`,
        title: s.title,
        order: i,
        fieldValuesJson: JSON.stringify({ priority: s.priority, owner: s.owner }),
      },
    });
  }

  await prisma.playbook.create({
    data: {
      name: "Draft summarizer",
      description: "Sample playbook stub. Replace ID/key with a real WRITER playbook.",
      playbookId: "REPLACE_ME",
      apiKey: "REPLACE_ME",
      declaredInputsJson: JSON.stringify([
        { id: "query", label: "Prompt", type: "text", required: true },
        { id: "priority", label: "Priority", type: "text" },
      ]),
    },
  });

  console.log("Seeded 1 board, 4 tasks, 1 placeholder playbook.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
