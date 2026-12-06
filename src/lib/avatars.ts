const FEMALE_AVATARS = [
  "/avatars/student-02.jpg",
  "/avatars/student-04.jpg",
  "/avatars/student-06.jpg",
  "/avatars/student-08.jpg",
  "/avatars/student-10.jpg",
] as const;

const MALE_AVATARS = [
  "/avatars/student-01.jpg",
  "/avatars/student-03.jpg",
  "/avatars/student-05.jpg",
  "/avatars/student-07.jpg",
  "/avatars/student-09.jpg",
] as const;

const ALL_AVATARS = [...MALE_AVATARS, ...FEMALE_AVATARS] as const;

const FEMALE_FIRST_NAMES = new Set([
  "aditi",
  "ananya",
  "bhavna",
  "deepika",
  "divya",
  "fatima",
  "isha",
  "ishita",
  "kavya",
  "kritika",
  "meera",
  "muskan",
  "nandini",
  "neha",
  "nidhi",
  "palak",
  "pooja",
  "priya",
  "radhika",
  "riya",
  "sana",
  "sanya",
  "saumya",
  "shreya",
  "simran",
  "sneha",
  "tanvi",
  "tanya",
  "vaishnavi",
  "zoya",
]);

const MALE_FIRST_NAMES = new Set([
  "aarav",
  "aditya",
  "aman",
  "ankit",
  "arjun",
  "aryan",
  "ayush",
  "dev",
  "gaurav",
  "harsh",
  "kabir",
  "karan",
  "kartik",
  "kunal",
  "manish",
  "mohit",
  "nikhil",
  "prateek",
  "rahul",
  "raj",
  "rohan",
  "rohit",
  "sagar",
  "sahil",
  "siddharth",
  "tarun",
  "utkarsh",
  "varun",
  "vikram",
  "yash",
]);

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Picks a consistent realistic portrait from `/avatars/student-*.jpg` for
 * legacy / seeded reviews that do not have a linked registered user account.
 */
export function pickRealisticSeedAvatar(seed: string, name?: string): string {
  const first = (name ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const hash = stableHash(seed || name || "student");
  if (FEMALE_FIRST_NAMES.has(first)) {
    return FEMALE_AVATARS[hash % FEMALE_AVATARS.length]!;
  }
  if (MALE_FIRST_NAMES.has(first)) {
    return MALE_AVATARS[hash % MALE_AVATARS.length]!;
  }
  return ALL_AVATARS[hash % ALL_AVATARS.length]!;
}
