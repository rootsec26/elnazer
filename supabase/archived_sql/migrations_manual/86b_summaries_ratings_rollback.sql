-- Rollback for 86b: original summaries_with_ratings definition
-- original def md5: 0c4eea3cd692f70fe40b8c47f32dfcf5
create or replace view public.summaries_with_ratings as
 SELECT s.id, s.title, s.subject, s.year, s.department, s.content, s.pdf_url,
    s.contributor_name, s.status, s.user_id, s.created_at, s.updated_at,
    COALESCE(avg(r.rating), (0)::numeric) AS avg_rating,
    count(r.id) AS reviews_count
   FROM (summaries s
     LEFT JOIN reviews r ON ((s.id = r.summary_id)))
  GROUP BY s.id;
