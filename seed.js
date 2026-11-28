require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

// הגדרת חיבור דרך ה-Pool וה-Adapter עבור Prisma 7
const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('מנקה נתונים קודמים...');
  await prisma.auditLog.deleteMany();
  await prisma.testResult.deleteMany();
  await prisma.sample.deleteMany();

  console.log('יוצר דגימת מעבדה ראשונה...');
  const sample1 = await prisma.sample.create({
    data: {
      barcode: 'SMP-2026-001',
      sampleType: 'Blood',
      status: 'RECEIVED',
      results: {
        create: [
          {
            testName: 'Hemoglobin',
            value: 13.5,
            unit: 'g/dL',
            refMin: 12.0,
            refMax: 15.5,
            isOutOfRange: false,
          },
          {
            testName: 'Glucose',
            value: 110.0,
            unit: 'mg/dL',
            refMin: 70.0,
            refMax: 99.0,
            isOutOfRange: true, // חורג מהנורמה
          },
        ],
      },
      auditLogs: {
        create: {
          action: 'CREATED',
          details: 'Sample registered in the system',
        },
      },
    },
  });

  console.log('הוכנסה בהצלחה דגימה עם מזהה:', sample1.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });