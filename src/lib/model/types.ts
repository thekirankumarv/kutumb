export type Gender = "m" | "f" | "o";
export type Kind = "human" | "pet";
export type Role = "owner" | "editor" | "viewer";
export type BranchColor = "b1" | "b2" | "b3" | "b4" | "b5" | "b6" | "b7" | "b8" | "b9" | "b10" | "b11" | "b12";
export type Relation = "parent" | "partner" | "child" | "sibling" | "pet";

export interface PersonFields {
  name: string;
  shortName?: string;
  gender: Gender;
  dob: string;
  dod: string;
  deceased: boolean;
  birthPlace: string;
  city: string;
  state?: string;
  country: string;
  work: string;
  notes: string;
  photo: string;
}

export const FIELD_LABELS: Record<keyof PersonFields, string> = {
  name: "Name",
  shortName: "Name on tree",
  gender: "Gender",
  dob: "Date of birth",
  dod: "Date of passing",
  deceased: "Passed away",
  birthPlace: "Born in",
  city: "Lives in",
  state: "State",
  country: "Country",
  work: "Work",
  notes: "Notes",
  photo: "Photo",
};

export interface Person extends PersonFields {
  id: string;
  kind: Kind;
  ownerId?: string;
  trashed?: boolean;
}

export interface Union {
  id: string;
  partners: string[];
  children: string[];
  date?: string;
  place?: string;
  /** children are in the order someone set by hand, not sorted by birth date */
  ordered?: boolean;
}

export interface PersonRef {
  id: string;
  name: string;
  gender: Gender;
  kind: Kind;
  branchId: string;
  branchName: string;
}

export interface BranchLink {
  id: string;
  personId: string;
  branchId: string;
  branchName: string;
  direction: "up" | "down";
}

export interface Snapshot {
  people: Record<string, Person | null>;
  unions: Record<string, Union | null>;
  refs: Record<string, PersonRef | null>;
  links: Record<string, BranchLink | null>;
}

export interface LogEntry {
  id: string;
  at: number;
  by: string;
  text: string;
  before: Snapshot;
  undone?: boolean;
}

export interface Invite {
  id: string;
  email: string;
  role: Role | null;
  at: number;
  by: string;
  error?: string;
}

export interface BranchDoc {
  version: 1;
  id: string;
  name: string;
  color: BranchColor;
  people: Person[];
  unions: Union[];
  refs: PersonRef[];
  links: BranchLink[];
  log: LogEntry[];
  invites?: Invite[];
}

export interface Branch {
  doc: BranchDoc;
  role: Role;
  ownerName: string;
}

export interface Account {
  id: string;
  name: string;
  email: string;
}

export interface Member {
  email: string;
  name: string;
  role: Role;
}

export type Suggestion =
  | {
      id: string;
      type: "edit";
      branchId: string;
      by: string;
      byName: string;
      personId: string;
      changes: Partial<PersonFields>;
      status: "pending" | "approved" | "declined";
    }
  | {
      id: string;
      type: "access";
      branchId: string;
      by: string;
      byName: string;
      status: "pending" | "approved" | "declined";
    };

export interface WorkspaceData {
  account: Account;
  me: string | null;
  branches: Branch[];
}
