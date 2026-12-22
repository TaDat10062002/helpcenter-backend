import pg from 'pg';
import { cleanSlug, toSearchText } from '../src/common/utils/text.ts';
import { articles } from './data/articles.mjs';

// Cần có sẵn category, section và các user bên dưới.
// `--dry-run` chạy toàn bộ câu lệnh rồi rollback.
const TENANT_ID = '18ba90a5-ce2f-4d2a-9b13-5c0bd109531d';
const OWNERS = {
  admin: 'e6f20cf9-bda3-4eb9-8c6f-3a42c78f4ca1', // Cellphones - ADMIN
  dat: '3baa6ca3-ec89-4741-bceb-2f303e753a53', // Đạt Tạ
  minhanh: '6a6f93ba-a4fe-42f4-907a-62c2aed06566', // Trần Minh Anh
  thao: '69b5a3c5-20a9-4822-99e8-c2dca193fac9', // Hoàng Phương Thảo
  lan: '6462efdb-fc41-4931-a6b4-be9f43b8e9bc', // Lê Ngọc Lan
  nam: 'c04a032c-5496-487a-95b6-eb793bbf9eaa', // Phạm Văn Nam
};
const START = Date.UTC(2026, 11, 15, 9, 30); // Ngay sau khi các section được tạo.
const DAY = 86_400_000;
const HOUR = 3_600_000;
const dryRun = process.argv.includes('--dry-run');

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('BEGIN');
  // Cùng khóa với API, nên không ghi chen với người đang sửa bài.
  const tenant = await client.query(
    'SELECT 1 FROM tenants WHERE id = $1 FOR UPDATE',
    [TENANT_ID],
  );
  if (tenant.rowCount !== 1) throw new Error(`Tenant ${TENANT_ID} not found`);

  const owners = Object.values(OWNERS);
  const users = await client.query(
    `SELECT id FROM users WHERE tenant_id = $1 AND status = 'ACTIVE' AND id = ANY($2)`,
    [TENANT_ID, owners],
  );
  if (users.rowCount !== owners.length)
    throw new Error('Some owners are missing or not ACTIVE');

  const { rows } = await client.query(
    `SELECT id, category_id, slug FROM sections WHERE tenant_id = $1 AND status <> 'DELETED'`,
    [TENANT_ID],
  );
  const now = Date.now();
  const count = { created: 0, skipped: 0, revisions: 0 };

  for (const [index, article] of articles.entries()) {
    const matches = rows.filter((row) => row.slug === article.section);
    if (matches.length !== 1)
      throw new Error(`Expected one section ${article.section}, found ${matches.length}`);
    const [section] = matches;
    const slug = cleanSlug(article.title);

    // Tính cả bài trong thùng rác, nên chạy lại không tạo thêm bài.
    const existing = await client.query(
      `SELECT 1 FROM articles
       WHERE tenant_id = $1 AND (lower(title) = lower($2) OR slug = $3)`,
      [TENANT_ID, article.title, slug],
    );
    if (existing.rowCount) {
      count.skipped++;
      continue;
    }

    const owner = OWNERS[article.owner];
    const versions = [...(article.previous ?? []), article];
    // Mỗi phiên bản cách nhau vài giờ, không vượt quá hiện tại.
    const times = versions.map(
      (_, i) =>
        new Date(
          Math.min(
            START + article.day * DAY + (index % 7) * HOUR + i * 5 * HOUR,
            now - (versions.length - i) * 60_000,
          ),
        ),
    );
    const last = times.at(-1);
    const deleted = article.status === 'DELETED';
    const updatedAt = deleted ? new Date(Math.min(+last + 6 * HOUR, now)) : last;

    const {
      rows: [{ id }],
    } = await client.query(
      `INSERT INTO articles (tenant_id, category_id, section_id, owner_id, title, title_search, slug,
         status, current_version, created_at, updated_at, created_by, updated_by, deleted_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $4, $4, $12)
       RETURNING id`,
      [
        TENANT_ID, section.category_id, section.id, owner, article.title,
        toSearchText(article.title), slug, deleted ? 'DELETED' : 'PRIVATE',
        versions.length, times[0], updatedAt, deleted ? owner : null,
      ],
    );
    for (const [i, version] of versions.entries())
      await client.query(
        `INSERT INTO article_revisions
           (article_id, version, tenant_id, title, content, restored_from, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          id, i + 1, TENANT_ID, version.title ?? article.title, version.content,
          version.restoredFrom ?? null, owner, times[i],
        ],
      );
    if (article.status === 'PUBLISHED')
      await client.query(
        `UPDATE articles SET status = 'PUBLISHED', published_version = $3
         WHERE tenant_id = $1 AND id = $2`,
        [TENANT_ID, id, article.published ?? versions.length],
      );
    count.created++;
    count.revisions += versions.length;
  }

  await client.query(dryRun ? 'ROLLBACK' : 'COMMIT');
  console.log(
    `${dryRun ? '[dry run] ' : ''}Created ${count.created} articles with ${count.revisions} revisions, skipped ${count.skipped}`,
  );
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
