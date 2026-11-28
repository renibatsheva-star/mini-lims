require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// API: שליפת כל הדגימות (ממוין מהחדשה לישנה)
app.get('/api/samples', async (req, res) => {
  try {
    const samples = await prisma.sample.findMany({
      include: {
        results: true,
        auditLogs: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    res.json(samples);
  } catch (error) {
    console.error('Error fetching samples:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// API: יצירת דגימה חדשה עם מניעת כפילות ברקוד ואימות קלטים
app.post('/api/samples', async (req, res) => {
  try {
    const { barcode, sampleType, status, results } = req.body;

    if (!barcode || typeof barcode !== 'string' || !barcode.trim()) {
      return res.status(400).json({ error: 'Barcode is required' });
    }
    if (!sampleType || typeof sampleType !== 'string' || !sampleType.trim()) {
      return res.status(400).json({ error: 'Sample type is required' });
    }

    const trimmedBarcode = barcode.trim();
    const existing = await prisma.sample.findUnique({ where: { barcode: trimmedBarcode } });
    if (existing) {
      return res.status(400).json({ error: 'Barcode already exists' });
    }

    const validStatuses = ['RECEIVED', 'IN_PROCESS', 'COMPLETED', 'REJECTED'];
    const sampleStatus = validStatuses.includes(status) ? status : 'RECEIVED';

    if (Array.isArray(results)) {
      for (const r of results) {
        if (parseFloat(r.refMin) > parseFloat(r.refMax)) {
          return res.status(400).json({ error: 'refMin cannot be greater than refMax' });
        }
      }
    }

    const parsedResults = Array.isArray(results) ? results.map(r => {
      const val = parseFloat(r.value);
      const rMin = parseFloat(r.refMin);
      const rMax = parseFloat(r.refMax);
      return {
        testName: String(r.testName || '').trim(),
        value: isNaN(val) ? 0 : val,
        unit: String(r.unit || '').trim(),
        refMin: isNaN(rMin) ? 0 : rMin,
        refMax: isNaN(rMax) ? 0 : rMax,
        isOutOfRange: !isNaN(val) && !isNaN(rMin) && !isNaN(rMax) && (val < rMin || val > rMax)
      };
    }) : [];

    const newSample = await prisma.sample.create({
      data: {
        barcode: trimmedBarcode,
        sampleType: sampleType.trim(),
        status: sampleStatus,
        results: {
          create: parsedResults
        },
        auditLogs: {
          create: {
            action: 'CREATED',
            details: `Sample ${trimmedBarcode} registered via API`
          }
        }
      },
      include: {
        results: true,
        auditLogs: true
      }
    });

    res.status(201).json(newSample);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Barcode already exists' });
    }
    console.error('Error creating sample:', error);
    res.status(500).json({ error: 'Failed to create sample' });
  }
});

// API: עדכון סטטוס דגימה באופן אטומי (Transaction) עם בדיקת תקינות סטטוס
app.patch('/api/samples/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['RECEIVED', 'IN_PROCESS', 'COMPLETED', 'REJECTED'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        error: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
      });
    }

    const [updatedSample] = await prisma.$transaction([
      prisma.sample.update({
        where: { id },
        data: { status },
        include: {
          results: true,
          auditLogs: true
        }
      }),
      prisma.auditLog.create({
        data: {
          sampleId: id,
          action: 'STATUS_UPDATE',
          details: `Status updated to ${status}`
        }
      })
    ]);

    res.json(updatedSample);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Sample not found' });
    }
    console.error('Error updating status:', error);
    res.status(500).json({ error: 'Failed to update status' });
  }
});


// API: מחיקת דגימה עם שמירת לוג ביקורת
app.delete('/api/samples/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // שליפת הדגימה כדי לשמור את הברקוד שלה בלוג לפני המחיקה
    const sample = await prisma.sample.findUnique({ where: { id } });
    if (!sample) {
      return res.status(404).json({ error: 'Sample not found' });
    }

    // ביצוע המחיקה ויצירת הלוג בטרנזקציה אחת
    await prisma.$transaction([
      prisma.auditLog.create({
        data: {
          barcode: sample.barcode,
          action: 'DELETED',
          details: `Sample ${sample.barcode} was permanently deleted`
        }
      }),
      prisma.sample.delete({
        where: { id }
      })
    ]);

    res.json({ message: 'Sample deleted successfully', id });
  } catch (error) {
    console.error('Error deleting sample:', error);
    res.status(500).json({ error: 'Failed to delete sample' });
  }
});

// API: שליפת כל הלוגים וההיסטוריה (ממוין לפי timestamp)
app.get('/api/audit-logs', async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: {
        sample: {
          select: {
            barcode: true,
            sampleType: true
          }
        }
      },
      orderBy: {
        timestamp: 'desc'
      }
    });
    res.json(logs);
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// הפעלת השרת רק כשהקובץ מורץ ישירות (ולא בזמן בדיקות אוטומטיות)
if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });

  const gracefulShutdown = async () => {
    console.log('Shutting down server gracefully...');
    server.close(async () => {
      await prisma.$disconnect();
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', gracefulShutdown);
  process.on('SIGTERM', gracefulShutdown);
}

module.exports = { app, prisma, pool };