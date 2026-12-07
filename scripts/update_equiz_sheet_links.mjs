#!/usr/bin/env node
/** Update existing Certificates sheet rows with newly uploaded Drive URLs & metadata, preserving Certificate IDs. */

import fs from 'node:fs/promises';
import process from 'node:process';
import dotenv from 'dotenv';
import { google } from 'googleapis';

dotenv.config({ path: '.env.local' });
dotenv.config();

function arg(name, fallback = '') {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] || fallback : fallback;
}

async function authClient() {
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is required to update certificates');
  }
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return auth.getClient();
}

async function main() {
  const input = arg('--input', 'output/pdf/equiz_appreciation/manifest.json');
  const spreadsheetId = arg(
    '--spreadsheet-id',
    process.env.GOOGLE_CERTIFICATES_SHEET_ID || process.env.GOOGLE_SHEET_ID || ''
  );
  if (!spreadsheetId) throw new Error('GOOGLE_CERTIFICATES_SHEET_ID or GOOGLE_SHEET_ID is required');

  const manifest = JSON.parse(await fs.readFile(input, 'utf8'));
  if (!Array.isArray(manifest) || manifest.length === 0) throw new Error('Manifest is empty');

  const auth = await authClient();
  const sheets = google.sheets({ version: 'v4', auth });
  const tab = 'Certificates';

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${tab}!A:M`,
  });
  const rows = res.data.values || [];
  if (rows.length <= 1) throw new Error('Certificates tab has no data rows');

  const rowById = new Map();
  for (let i = 1; i < rows.length; i++) {
    const id = String(rows[i][0] || '').trim();
    if (id) rowById.set(id, { rowNumber: i + 1, row: rows[i] });
  }

  const updates = [];
  const missingIds = [];

  for (const item of manifest) {
    const certId = String(item.certificate_id || '').trim();
    const match = rowById.get(certId);
    if (!match) {
      missingIds.push(certId);
      continue;
    }

    let existingExtra = {};
    try {
      existingExtra = match.row[7] ? JSON.parse(match.row[7]) : {};
    } catch {
      existingExtra = {};
    }

    const mergedExtra = {
      ...existingExtra,
      eventDates: item.event_dates || existingExtra.eventDates || '',
      organization: item.organization || existingExtra.organization || '',
      score: item.score || existingExtra.score || '',
      filename: item.filename || existingExtra.filename || '',
      driveFolderId: item.drive_folder_id || existingExtra.driveFolderId || '',
    };

    if (item.drive_url) {
      updates.push({
        range: `${tab}!H${match.rowNumber}:I${match.rowNumber}`,
        values: [[JSON.stringify(mergedExtra), item.drive_url]],
      });
    }
  }

  if (updates.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: {
        valueInputOption: 'RAW',
        data: updates,
      },
    });
  }

  console.log(
    JSON.stringify(
      {
        updatedRows: updates.length,
        missingIdsCount: missingIds.length,
        missingIds: missingIds.slice(0, 10),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
