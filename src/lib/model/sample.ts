import type { BranchDoc, Gender, Kind, Person, PersonRef, Role, Snapshot, Suggestion, Union } from "./types";

type Row = [
  id: string,
  name: string,
  gender: Gender,
  dob: string,
  birthPlace: string,
  city: string,
  country: string,
  work: string,
  notes?: string,
  dod?: string,
];

const person = ([id, name, gender, dob, birthPlace, city, country, work, notes = "", dod = ""]: Row, kind: Kind = "human", ownerId?: string): Person => ({
  id,
  name,
  gender,
  kind,
  dob,
  dod,
  deceased: Boolean(dod),
  birthPlace,
  city,
  country,
  work,
  notes,
  photo: "",
  ...(ownerId ? { ownerId } : {}),
});

const union = (id: string, partners: string[], children: string[], date: string, place: string): Union => ({ id, partners, children, date, place });

export const emptySnapshot = (): Snapshot => ({ people: {}, unions: {}, refs: {}, links: {} });

const ref = (p: Person, branchId: string, branchName: string): PersonRef => ({
  id: p.id,
  name: p.name,
  gender: p.gender,
  kind: p.kind,
  branchId,
  branchName,
});

const DAY = 86_400_000;

export function sampleDocs(now = Date.now()): BranchDoc[] {
  const sunita = person(["sunita", "Sunita Sharma", "f", "1973-07-07", "Lucknow", "Bengaluru", "India", "Physics teacher"]);
  const priya = person([
    "priya",
    "Priya Iyer",
    "f",
    "1999-12-22",
    "Chennai",
    "Bengaluru",
    "India",
    "UX researcher",
    "Joined the Sharma family in 2023 and brought the Iyer branch with her.",
  ]);
  const sneha = person(["sneha", "Sneha Kulkarni", "f", "1996-07-14", "Pune", "Mumbai", "India", "Interior designer"]);

  const sharma: BranchDoc = {
    version: 1,
    id: "sharma",
    name: "Sharma family",
    color: "b1",
    people: [
      person([
        "ramesh",
        "Ramesh Sharma",
        "m",
        "1945-03-12",
        "Jaipur",
        "Jaipur",
        "India",
        "Retired school principal",
        "Taught mathematics for 34 years. Still solves the newspaper sudoku in pen.",
      ]),
      person([
        "kamla",
        "Kamla Sharma",
        "f",
        "1949-08-02",
        "Ajmer",
        "Jaipur",
        "India",
        "Homemaker and tailor",
        "Known for her dal baati and for remembering every birthday without a calendar.",
      ]),
      person(["suresh", "Suresh Sharma", "m", "1972-05-09", "Jaipur", "Pune", "India", "Mechanical engineer"]),
      person(["anita", "Anita Sharma", "f", "1975-09-21", "Nagpur", "Pune", "India", "Pharmacist"]),
      person(["meena", "Meena Sharma", "f", "1976-12-03", "Jaipur", "New Delhi", "India", "Architect", "Designed the family home extension in 2008."]),
      person([
        "rajesh",
        "Rajesh Sharma",
        "m",
        "1970-02-14",
        "Jaipur",
        "Bengaluru",
        "India",
        "Bank manager",
        "Moved the family to Bengaluru in 1997 for a branch posting.",
      ]),
      sunita,
      person(["rohan", "Rohan Sharma", "m", "2000-01-26", "Pune", "Pune", "India", "Product designer"]),
      person([
        "kabir",
        "Kabir Sharma",
        "m",
        "1995-04-04",
        "Bengaluru",
        "Mumbai",
        "India",
        "Chartered accountant",
        "Built the Kulkarni branch after his wedding in 2022.",
      ]),
      sneha,
      person(["isha", "Isha Sharma", "f", "2001-12-19", "Bengaluru", "London", "United Kingdom", "Medical student"]),
      person(["arjun", "Arjun Sharma", "m", "1998-08-15", "Bengaluru", "Bengaluru", "India", "Data engineer", "Started this family tree in 2026."]),
      priya,
      person(["aanya", "Aanya Sharma", "f", "2024-12-18", "Bengaluru", "Bengaluru", "India", "", "Loves falling asleep to Nani-ji’s old radio recordings."]),
      person(
        ["bruno", "Bruno", "m", "2020-12-25", "Bengaluru", "Bengaluru", "India", "Indie dog", "Adopted from a Bengaluru shelter. Afraid of pressure cookers."],
        "pet",
        "arjun",
      ),
    ],
    unions: [
      union("u1", ["ramesh", "kamla"], ["suresh", "meena", "rajesh"], "1968-02-20", "Jaipur"),
      union("u3", ["suresh", "anita"], ["rohan"], "1998-12-06", "Pune"),
      union("u4", ["rajesh", "sunita"], ["kabir", "isha", "arjun"], "1994-11-25", "Lucknow"),
      union("u7", ["arjun", "priya"], ["aanya"], "2023-02-10", "Chennai"),
      union("u9", ["kabir", "sneha"], [], "2022-11-27", "Pune"),
    ],
    refs: [],
    links: [
      { id: "l1", personId: "sunita", branchId: "verma", branchName: "Verma family", direction: "up" },
      { id: "l2", personId: "priya", branchId: "iyer", branchName: "Iyer family", direction: "up" },
      { id: "l3", personId: "sneha", branchId: "kulkarni", branchName: "Kulkarni family", direction: "up" },
    ],
    log: [
      { id: "s1", at: now - 2 * DAY, by: "Kabir Sharma", text: "added his wedding date with Sneha", before: emptySnapshot() },
      { id: "s2", at: now - 21 * DAY, by: "Arjun Sharma", text: "created the Sharma family branch", before: emptySnapshot() },
    ],
  };

  const verma: BranchDoc = {
    version: 1,
    id: "verma",
    name: "Verma family",
    color: "b2",
    people: [
      person([
        "prakash",
        "Prakash Verma",
        "m",
        "1947-11-20",
        "Lucknow",
        "Lucknow",
        "India",
        "Retired railway engineer",
        "Worked on the Lucknow–Kanpur line. Keeps a tin box of old ticket stubs.",
      ]),
      person([
        "sushila",
        "Sushila Verma",
        "f",
        "1951-01-15",
        "Kanpur",
        "Lucknow",
        "India",
        "Classical singer",
        "Sang on All India Radio in the 1970s. Her recordings live in the Verma branch folder.",
        "2019-06-30",
      ]),
      person([
        "vikas",
        "Vikas Verma",
        "m",
        "1978-04-18",
        "Lucknow",
        "Toronto",
        "Canada",
        "Software architect",
        "Moved to Canada in 2009. Hosts the whole family on a Diwali video call every year.",
      ]),
      person(["neha", "Neha Verma", "f", "1980-10-11", "Indore", "Toronto", "Canada", "Dentist"]),
      person(["riya", "Riya Verma", "f", "2005-12-28", "Toronto", "Toronto", "Canada", "University student"]),
    ],
    unions: [
      union("u2", ["prakash", "sushila"], ["sunita", "vikas"], "1971-05-03", "Lucknow"),
      union("u5", ["vikas", "neha"], ["riya"], "2003-01-19", "Indore"),
    ],
    refs: [ref(sunita, "sharma", "Sharma family")],
    links: [],
    log: [{ id: "s3", at: now - 7 * DAY, by: "Vikas Verma", text: "updated Sushila Verma’s notes", before: emptySnapshot() }],
  };

  const iyer: BranchDoc = {
    version: 1,
    id: "iyer",
    name: "Iyer family",
    color: "b3",
    people: [
      person(["venkat", "Venkat Iyer", "m", "1968-06-25", "Madurai", "Chennai", "India", "Carnatic violinist"]),
      person(["lakshmi", "Lakshmi Iyer", "f", "1971-03-30", "Chennai", "Chennai", "India", "College librarian"]),
    ],
    unions: [union("u6", ["venkat", "lakshmi"], ["priya"], "1995-09-08", "Chennai")],
    refs: [ref(priya, "sharma", "Sharma family")],
    links: [],
    log: [],
  };

  const kulkarni: BranchDoc = {
    version: 1,
    id: "kulkarni",
    name: "Kulkarni family",
    color: "b4",
    people: [
      person(["anil", "Anil Kulkarni", "m", "1966-02-11", "Pune", "Pune", "India", "Retired bank officer"]),
      person(["vandana", "Vandana Kulkarni", "f", "1969-10-05", "Satara", "Pune", "India", "Marathi teacher"]),
    ],
    unions: [union("u8", ["anil", "vandana"], ["sneha"], "1993-05-16", "Pune")],
    refs: [ref(sneha, "sharma", "Sharma family")],
    links: [],
    log: [{ id: "s4", at: now - 2 * DAY, by: "Kabir Sharma", text: "added Anil and Vandana Kulkarni", before: emptySnapshot() }],
  };

  return [sharma, verma, iyer, kulkarni];
}

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  label: string;
  access: Record<string, Role>;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "arjun",
    name: "Arjun Sharma",
    email: "arjun@example.com",
    label: "Arjun (you)",
    access: { sharma: "owner", verma: "viewer", iyer: "viewer", kulkarni: "viewer" },
  },
  {
    id: "kabir",
    name: "Kabir Sharma",
    email: "kabir@example.com",
    label: "Kabir, your brother",
    access: { sharma: "editor", verma: "viewer", kulkarni: "owner" },
  },
  { id: "vikas", name: "Vikas Verma", email: "vikas@example.com", label: "Vikas, your Mama", access: { verma: "owner", sharma: "viewer" } },
  { id: "priya", name: "Priya Iyer", email: "priya@example.com", label: "Priya, your wife", access: { iyer: "owner", sharma: "viewer", verma: "viewer" } },
];

export function sampleSuggestions(docs: BranchDoc[]): Suggestion[] {
  const aanya = docs.find((d) => d.id === "sharma")!.people.find((p) => p.id === "aanya")!;
  return [
    {
      id: "sg1",
      type: "edit",
      branchId: "sharma",
      by: "priya",
      byName: "Priya Iyer",
      personId: "aanya",
      changes: { notes: `${aanya.notes} First word: “Bruno”.` },
      status: "pending",
    },
  ];
}
