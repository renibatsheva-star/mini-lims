const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const { app, prisma, pool } = require('../server');

describe('🧪 Mini-LIMS API Integration Tests', async () => {
    let server;
    let baseUrl;

    before(async () => {
        // הפעלת שרת על פורט אקראי לצורך בדיקות
        server = app.listen(0);
        const port = server.address().port;
        baseUrl = `http://localhost:${port}`;
    });

    after(async () => {
        server.close();
        await prisma.$disconnect();
        await pool.end();
    });

    test('1. GET /api/samples - מחזיר 200 OK ומערך דגימות', async () => {
        const res = await fetch(`${baseUrl}/api/samples`);
        assert.strictEqual(res.status, 200);
        const data = await res.json();
        assert.ok(Array.isArray(data));
    });

    test('2. POST /api/samples - דוחה יצירת דגימה ללא ברקוד (400)', async () => {
        const res = await fetch(`${baseUrl}/api/samples`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sampleType: 'Blood' })
        });
        assert.strictEqual(res.status, 400);
        const data = await res.json();
        assert.strictEqual(data.error, 'Barcode is required');
    });

    test('3. POST /api/samples - דוחה טווח שגוי כאשר refMin > refMax (400)', async () => {
        const res = await fetch(`${baseUrl}/api/samples`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                barcode: `TEST-RANGE-${Date.now()}`,
                sampleType: 'Serum',
                results: [
                    { testName: 'Glucose', value: 100, unit: 'mg/dL', refMin: 150, refMax: 80 }
                ]
            })
        });
        assert.strictEqual(res.status, 400);
        const data = await res.json();
        assert.strictEqual(data.error, 'refMin cannot be greater than refMax');
    });

    test('4. מחזור חיים מלא: יצירה, עדכון סטטוס, מחיקה ווידוא לוג Audit שנשמר', async () => {
        const testBarcode = `TEST-LIFE-${Date.now()}`;

        // א. יצירת דגימה
        const createRes = await fetch(`${baseUrl}/api/samples`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                barcode: testBarcode,
                sampleType: 'Plasma',
                status: 'RECEIVED',
                results: [
                    { testName: 'Cholesterol', value: 180, unit: 'mg/dL', refMin: 120, refMax: 200 }
                ]
            })
        });
        assert.strictEqual(createRes.status, 201);
        const createdSample = await createRes.json();
        assert.strictEqual(createdSample.barcode, testBarcode);

        // ב. עדכון סטטוס ל-COMPLETED
        const updateRes = await fetch(`${baseUrl}/api/samples/${createdSample.id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'COMPLETED' })
        });
        assert.strictEqual(updateRes.status, 200);
        const updatedSample = await updateRes.json();
        assert.strictEqual(updatedSample.status, 'COMPLETED');

        // ג. מחיקת הדגימה
        const deleteRes = await fetch(`${baseUrl}/api/samples/${createdSample.id}`, {
            method: 'DELETE'
        });
        assert.strictEqual(deleteRes.status, 200);

        // ד. ווידוא שלוג המחיקה (Audit Trail) נשמר במסד הנתונים
        const logsRes = await fetch(`${baseUrl}/api/audit-logs`);
        const logs = await logsRes.json();
        const deleteLog = logs.find(l => l.barcode === testBarcode && l.action === 'DELETED');
        assert.ok(deleteLog, 'לוג המחיקה חייב להישמר ב-Audit Logs גם לאחר שהדגימה נמחקה!');
    });
});