export type Difficulty = 1 | 2 | 3 | 4 | 5;
export type CurriculumTopic = "budget" | "habits" | "savings" | "banking" | "credit" | "investing" | "taxes" | "security";

export type Source = {
  id: string;
  author: string;
  title: string;
  section: string;
  url: string;
  checkedOn: string;
  kind: "official" | "research" | "textbook" | "author";
  status: "verified" | "reviewed_reference";
};

export type Concept = {
  id: string;
  title: string;
  aliases: string[];
  difficulty: Difficulty;
  summary: string;
  detail: string;
  use: string;
  mistake: string;
  example: string;
  related: string[];
  sources: string[];
  status: "verified";
  basis: "concept" | "behavior" | "conditions" | "author";
};

export type Operation =
  | "difference" | "sum" | "product" | "divide" | "percent" | "remaining" | "net"
  | "compound" | "simple" | "real-return" | "price-index" | "change-percent"
  | "break-even" | "loan-overpayment" | "weighted-share";

export type DecisionFormat = "choice" | "error" | "compare" | "purchase" | "market" | "exchange";
export type Decision = { kind: DecisionFormat; options: string[]; correct: number };
export type Dialogue = { kind: "dialogue"; options: string[]; correct: number;
  followUp: { question: string; options: string[]; correct: number } };
export type Calculation = { kind: "calculator"; operation: Operation; inputs: { label: string; value: number }[]; expected: number; unit: string };
export type Allocation = { kind: "allocation" | "plan"; budget: number; buckets: { label: string; min: number; max: number }[] };
export type MatchCards = { kind: "cards"; pairs: { term: string; meaning: string }[] };
export type Story = { kind: "story"; scenario: string };
export type Multiple = { kind: "multiple"; options: string[]; correct: number[] };
export type OpenResponse = { kind: "open"; example: string; criteria: string[] };
export type Activity = Decision | Dialogue | Calculation | Allocation | MatchCards | Story | Multiple | OpenResponse;

export type Exercise = {
  id: string;
  title: string;
  topic: CurriculumTopic;
  skill: string;
  difficulty: Difficulty;
  situation: string;
  prompt: string;
  activity: Activity;
  explanation: string;
  hint: string;
  mistake: string;
  concepts: string[];
  sources: string[];
  reward: number;
  repeat: "spaced";
};

export type Scenario = {
  id: string;
  title: string;
  description: string;
  start: number;
  steps: {
    title: string;
    question: string;
    choices: { label: string; cash: number; reserve: number; effect: string }[];
  }[];
};
