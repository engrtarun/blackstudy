-- The real BCA III Semester DBMS paper (course 0322302) held on 8 December
-- 2026 at Shri Ram College (Autonomous), Maa Shakumbhari University, plus the
-- college model answer key. Apply after seed/seed.sql. Idempotent.
--
-- The subject row moves from the older GGSIPU demo data to the MSU paper code
-- that /exams already links to, so the paper, the date sheet and the subject
-- page all describe the same course.

UPDATE subjects
SET code = '0322302',
    university = 'Maa Shakumbhari University',
    description = 'Relational model, SQL, normalisation, transactions, and indexing for the MSU BCA III paper (0322302).'
WHERE slug = 'dbms';

-- The paper itself carries "Max. Marks: 50"; the old demo row said 70.
UPDATE exam_papers SET marks = 50 WHERE code = '0322302';

INSERT INTO resources (
  id, slug, kind, title, description, subject_id, semester, chapter, topic, tags,
  external_url, youtube_id, channel, difficulty, recommendation_reason, university,
  exam_type, academic_year, max_marks, contributor_name, status, featured,
  syllabus_unit_id, source_publisher, source_institution, source_author, licence,
  copyright_status, verification_status, last_verified_at, next_review_at,
  link_status, link_checked_at, created_at, updated_at
) VALUES (
  '20000000-0000-4000-8000-000000000030',
  'dbms-2026-question-paper',
  'paper',
  'BCA III Semester DBMS question paper (0322302), 8 December 2026',
  'The actual Data Base Management System paper held on 8 December 2026 at Shri Ram College (Autonomous), with the college model answer key mapped below.',
  '10000000-0000-4000-8000-000000000011',
  3,
  NULL,
  'End-semester paper',
  '["paper","dbms","0322302","2026","msu","shri-ram-college"]',
  '/exams/bca-iii-dbms-2026.pdf',
  NULL,
  NULL,
  NULL,
  'The paper that was actually held today, paired with the college model answer key. Use it for question practice, not as a guess at next year''s pattern.',
  'Maa Shakumbhari University',
  'End semester',
  2026,
  50,
  'BlackStudy',
  'published',
  1,
  NULL,
  'Shri Ram College (Autonomous)',
  'Maa Shakumbhari University',
  NULL,
  NULL,
  'fair_reference',
  'source_verified',
  '2026-12-08T12:30:00.000Z',
  '2027-06-30T00:00:00.000Z',
  'working',
  '2026-12-08T12:30:00.000Z',
  '2026-12-08T12:30:00.000Z',
  '2026-12-08T12:30:00.000Z'
)
ON CONFLICT(id) DO UPDATE SET
  slug = excluded.slug,
  kind = excluded.kind,
  title = excluded.title,
  description = excluded.description,
  subject_id = excluded.subject_id,
  semester = excluded.semester,
  chapter = excluded.chapter,
  topic = excluded.topic,
  tags = excluded.tags,
  external_url = excluded.external_url,
  youtube_id = excluded.youtube_id,
  channel = excluded.channel,
  difficulty = excluded.difficulty,
  recommendation_reason = excluded.recommendation_reason,
  university = excluded.university,
  exam_type = excluded.exam_type,
  academic_year = excluded.academic_year,
  max_marks = excluded.max_marks,
  contributor_name = excluded.contributor_name,
  status = excluded.status,
  featured = excluded.featured,
  syllabus_unit_id = excluded.syllabus_unit_id,
  source_publisher = excluded.source_publisher,
  source_institution = excluded.source_institution,
  source_author = excluded.source_author,
  licence = excluded.licence,
  copyright_status = excluded.copyright_status,
  verification_status = excluded.verification_status,
  last_verified_at = excluded.last_verified_at,
  next_review_at = excluded.next_review_at,
  link_status = excluded.link_status,
  link_checked_at = excluded.link_checked_at,
  updated_at = excluded.updated_at;

INSERT INTO paper_solutions (
  id, resource_id, subject_id, title, solution_type, solution_url, youtube_id,
  summary, exam_year, verified_status, created_at, updated_at
) VALUES (
  '60000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-000000000030',
  '10000000-0000-4000-8000-000000000011',
  'Model answer key: BCA III DBMS (0322302), 8 December 2026',
  'worked_pdf',
  '/exams/bca-iii-dbms-2026-answer-key.pdf',
  NULL,
  'College model answers for all sections of the 8 December 2026 DBMS paper.',
  2026,
  'verified',
  '2026-12-08T12:30:00.000Z',
  '2026-12-08T12:30:00.000Z'
)
ON CONFLICT(id) DO UPDATE SET
  resource_id = excluded.resource_id,
  subject_id = excluded.subject_id,
  title = excluded.title,
  solution_type = excluded.solution_type,
  solution_url = excluded.solution_url,
  youtube_id = excluded.youtube_id,
  summary = excluded.summary,
  exam_year = excluded.exam_year,
  verified_status = excluded.verified_status,
  updated_at = excluded.updated_at;
