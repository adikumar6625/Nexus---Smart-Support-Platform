const pool = require("../config/db");

async function analytics(req, res, next) {
  if (req.headers["x-user-role"] !== "admin")
    return res.status(403).json({ error: "Administrator access required." });
  try {
    const {
      rows: [summary],
    } = await pool.query(`
      WITH priced AS (
        SELECT id, status, (created_at AT TIME ZONE 'UTC') AS placed_at, items,
          COALESCE((SELECT SUM((line->>'price')::numeric * (line->>'quantity')::integer)
                    FROM jsonb_array_elements(items) AS line
                    WHERE jsonb_typeof(line->'price') = 'number'
                    AND (line->>'quantity') ~ '^[1-9][0-9]{0,8}$'), 0) AS value
        FROM orders
      ), days AS (
        SELECT generate_series((NOW() AT TIME ZONE 'UTC')::date - 29,
          (NOW() AT TIME ZONE 'UTC')::date, INTERVAL '1 day')::date AS day
      ), totals AS (
        SELECT status, COUNT(*)::integer AS count FROM priced GROUP BY status
      ), popular AS (
        SELECT line->>'productId' AS product_id, MAX(line->>'name') AS name,
          SUM((line->>'quantity')::integer)::integer AS units
        FROM priced CROSS JOIN LATERAL jsonb_array_elements(items) AS line
        WHERE status IN ('pending', 'processing', 'shipped', 'delivered')
          AND placed_at >= (NOW() AT TIME ZONE 'UTC')::date - 29
          AND line->>'productId' IS NOT NULL AND (line->>'quantity') ~ '^[1-9][0-9]{0,8}$'
        GROUP BY line->>'productId' ORDER BY units DESC, product_id LIMIT 5
      )
      SELECT COUNT(*)::integer AS total_orders,
        COALESCE(ROUND(SUM(value) FILTER (WHERE status = 'delivered'), 2), 0)::text AS delivered_value,
        COALESCE((SELECT jsonb_object_agg(status, count) FROM totals), '{}'::jsonb) AS statuses,
        COALESCE((SELECT jsonb_agg(to_jsonb(popular) ORDER BY units DESC, product_id) FROM popular), '[]'::jsonb) AS popular,
        (SELECT jsonb_agg(jsonb_build_object('day', day, 'count', count) ORDER BY day)
          FROM (SELECT days.day, COUNT(priced.id)::integer AS count FROM days
            LEFT JOIN priced ON priced.placed_at::date = days.day GROUP BY days.day) AS trend) AS trend
      FROM priced
    `);
    return res.json(summary);
  } catch (error) {
    return next(error);
  }
}

module.exports = analytics;
