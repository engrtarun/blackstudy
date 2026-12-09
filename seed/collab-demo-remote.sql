-- Production-safe 3-account collaborative demo article using existing remote accounts:
-- Lead: tanyagupta (8c1f4a2e-6b3d-4f7a-9e21-5a0c8d3b7e42)
-- Co-author 1: EngrTarunDilwal (093b8b63-eab5-43a1-8983-1a9e40174949)
-- Co-author 2: tarun-kumar (ca7a667b-1b97-4973-9630-30b9fecb1fc3)

INSERT INTO articles (
  id,
  slug,
  author_id,
  subject_id,
  title,
  summary,
  cover_image_url,
  cover_image_credit,
  content,
  content_json,
  tags,
  status,
  published_at,
  created_at,
  updated_at,
  theme,
  accent,
  cover_color
) VALUES (
  '2026-12-07-python-memory-call-stack-collab',
  'python-memory-call-stack-exam-playbook',
  '8c1f4a2e-6b3d-4f7a-9e21-5a0c8d3b7e42',
  '10000000-0000-4000-8000-000000000017',
  'Python Call Stack, Mutable Defaults & Exam-Ready Patterns',
  'Three contributors unpack how Python binds names, reuses stack frames in recursion, and catches the mutable default trap before university practicals.',
  '/subjects/python-programming.jpg',
  'BlackStudy Python Studio · Collab edition',
  'Most BCA viva questions on Python do not fail because you forgot syntax. They fail because mental models break on two spots: how names point to objects across stack frames, and why default list parameters remember yesterday''s call.

@EngrTarunDilwal and @tarun-kumar teamed up on this walkthrough after comparing 18 practical answer scripts from Semester 3 students. Every section below maps straight to a common 5-mark question.

## Names point to objects, not memory boxes

In C, declaring `int x = 5` reserves a box labelled `x` and drops `5` inside it. Python flips that picture. Every assignment binds a sticky label (`x`) onto an object sitting on the heap.

```python
def append_score(score, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(score)
    return bucket

sem_a = append_score(84)
sem_b = append_score(91)
print(sem_a, sem_b)  # [84] [91]
```

> Never put a mutable list or dictionary as a default parameter value. Python evaluates function defaults once at `def` time, not on every function call.

## Call stack vs heap object lifetimes

When a recursive Python function calls itself, each active invocation pushes an isolated **frame** onto the CPython call stack holding its own local variable bindings. Meanwhile lists, tuples, and strings live on the heap until reference counts drop to zero.

| Concept | Stack Frame | Python Heap | Viva Keyword |
| :--- | :--- | :--- | :--- |
| Lifetime | Single function call | Until zero references | Reference counting |
| Reassignment (`x = x + 1`) | Rebinds local name | Allocates new int | Rebinding |
| In-place append (`arr.append(v)`) | Keeps same binding | Mutates shared object | Aliasing |
| Recursion guard | Fails at depth ~1000 | Stores active inputs | RecursionError |

Notice why tracing recursion row-by-row saves marks: even if an inner frame rebinds a parameter like `n = n - 1`, caller frames keep pointing at their own integer objects cleanly.

## Tracing mutable defaults safely

Students writing helper utilities with @EngrTarunDilwal often ask why `def add_item(item, cart=[]):` leaks items from one student cart into the next. Because `def` executes once when the module loads, `cart` binds permanently to that original empty list inside the function object''s `__defaults__` tuple.

- Check defaults with `fn.__defaults__` in REPL during lab viva demos.
- Use `None` as the sentinel default and allocate inside the body.
- Clone incoming lists with `list(items)` before sorting or popping in place.

## Practical viva checklist before lab submission

Verified against university marking schemes reviewed with @tarun-kumar: keep answers short, name the exact Python mechanism first, and draw one tiny reference diagram alongside code.

1. Explain `is` vs `==` in one line: identity (`id(a) == id(b)`) versus structural value equality.
2. State why small integers (`-5` to `256`) share identities in CPython without relying on caching behaviour in exam logic.
3. Show how `copy.copy()` duplicates outer containers while `copy.deepcopy()` decouples nested lists cleanly.

Once those three checks click, tricky alias bugs turn into predictable diagrams instead of guesswork under timer pressure.',
  NULL,
  '["python","call-stack","recursion","viva-prep","bca-notes"]',
  'published',
  '2026-12-07T06:30:00.000Z',
  '2026-12-07T06:30:00.000Z',
  '2026-12-07T06:30:00.000Z',
  'auto',
  'auto',
  '#04345d'
)
ON CONFLICT(id) DO UPDATE SET
  slug = excluded.slug,
  author_id = excluded.author_id,
  subject_id = excluded.subject_id,
  title = excluded.title,
  summary = excluded.summary,
  cover_image_url = excluded.cover_image_url,
  cover_image_credit = excluded.cover_image_credit,
  content = excluded.content,
  tags = excluded.tags,
  status = excluded.status,
  published_at = excluded.published_at,
  updated_at = excluded.updated_at,
  theme = excluded.theme,
  accent = excluded.accent,
  cover_color = excluded.cover_color;

DELETE FROM article_collaborators WHERE article_id = '2026-12-07-python-memory-call-stack-collab';

INSERT INTO article_collaborators (id, article_id, user_id, role, position, created_at)
VALUES
  (
    'collab-2026-12-07-tarun-1',
    '2026-12-07-python-memory-call-stack-collab',
    '093b8b63-eab5-43a1-8983-1a9e40174949',
    'coauthor',
    1,
    '2026-12-07T06:30:00.000Z'
  ),
  (
    'collab-2026-12-07-tarunkumar-2',
    '2026-12-07-python-memory-call-stack-collab',
    'ca7a667b-1b97-4973-9630-30b9fecb1fc3',
    'coauthor',
    2,
    '2026-12-07T06:30:00.000Z'
  );

INSERT INTO comments (
  id,
  target_type,
  target_id,
  parent_id,
  user_id,
  body,
  status,
  ip_hash,
  created_at,
  updated_at
) VALUES
  (
    'cmt-collab-demo-root-1',
    'article',
    '2026-12-07-python-memory-call-stack-collab',
    NULL,
    '093b8b63-eab5-43a1-8983-1a9e40174949',
    'Added the __defaults__ inspection tip here. @tarun-kumar verified this exact snippet in yesterday''s Sem-3 lab mock!',
    'approved',
    'seed-collab-demo-remote',
    '2026-12-07T06:35:00.000Z',
    '2026-12-07T06:35:00.000Z'
  ),
  (
    'cmt-collab-demo-reply-1',
    'article',
    '2026-12-07-python-memory-call-stack-collab',
    'cmt-collab-demo-root-1',
    'ca7a667b-1b97-4973-9630-30b9fecb1fc3',
    'Confirmed — external viva examiners love when students show fn.__defaults__ alongside the None sentinel fix @tanyagupta @EngrTarunDilwal.',
    'approved',
    'seed-collab-demo-remote',
    '2026-12-07T06:40:00.000Z',
    '2026-12-07T06:40:00.000Z'
  )
ON CONFLICT(id) DO UPDATE SET
  body = excluded.body,
  status = excluded.status,
  updated_at = excluded.updated_at;
