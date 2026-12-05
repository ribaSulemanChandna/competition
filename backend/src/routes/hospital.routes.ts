import { Router } from 'express';
import { getDb } from '../db/database.js';

const router = Router();

router.get('/', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const area = typeof req.query.area === 'string' ? req.query.area.trim() : '';
  const verifiedOnly = req.query.verifiedOnly === 'true';

  const db = getDb();
  const where: string[] = ["LOWER(city) = 'karachi'"];
  const params: Array<string | number> = [];

  if (q) {
    where.push('(LOWER(name) LIKE LOWER(?) OR LOWER(address) LIKE LOWER(?) OR LOWER(area) LIKE LOWER(?))');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (area && area.toLowerCase() !== 'all') {
    where.push('LOWER(area) = LOWER(?)');
    params.push(area);
  }
  if (verifiedOnly) {
    where.push('blood_bank_verified = 1');
  }

  const hospitals = db
    .prepare(
      `SELECT id, name, area, address, city, contact_phone,
              has_blood_bank, blood_bank_verified, directory_note, latitude, longitude
       FROM hospitals
       WHERE ${where.join(' AND ')}
       ORDER BY blood_bank_verified DESC, name ASC`
    )
    .all(...params);

  res.json({
    ok: true,
    hospitals,
  });
});

export default router;
