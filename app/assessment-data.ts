export type Language = "en" | "it";
export type LocalText = [string, string];
export type Category = "accounting" | "labor" | "marketing" | "legal" | "general";
export type Status = "draft" | "open" | "closed";
export const ASSESSMENT_QUESTION_COUNT = 100;
export const ANSWER_CHOICE_COUNT = 6;

export const categories: Record<Category, LocalText> = {
  accounting: ["Accounting", "Contabilità"],
  labor: ["Labor consultancy (CDL)", "Consulenza del lavoro (CDL)"],
  marketing: ["Marketing", "Marketing"],
  legal: ["Legal", "Legale"],
  general: ["General knowledge", "Cultura generale"],
};

export const teams = ["accounting", "labor", "marketing", "legal"] as const;
export type Team = (typeof teams)[number];

export type Question = {
  id: string;
  category: Category;
  text: LocalText;
  options: LocalText[];
  correct: number;
};

export function distinctAnswerChoices(options: LocalText[]) {
  return [0, 1].every((language) =>
    new Set(options.map((option) => option[language].trim().normalize("NFC").toLowerCase())).size === options.length,
  );
}

export type Participant = { id: string; name: string; team: Team };
export type Session = {
  id: string;
  name: LocalText;
  date: string;
  opens: string;
  closes: string;
  type: "annual" | "midyear";
  status: Status;
  format?: "100x6";
  questions: Question[];
  participants: Participant[];
};

export type Result = {
  sessionId: string;
  person: Participant;
  started: string;
  submitted: string;
  score: number;
  total: number;
  answers: { question: Question; selected: number }[];
};

export type WorkspaceData = { questions: Question[]; sessions: Session[]; results: Result[] };

export function subjectPerformance(results: Result[]) {
  const counts = new Map<Category, { answered: number; mistakes: number }>();
  for (const result of results) {
    for (const { question, selected } of result.answers) {
      const count = counts.get(question.category) ?? { answered: 0, mistakes: 0 };
      count.answered++;
      if (selected !== question.correct) count.mistakes++;
      counts.set(question.category, count);
    }
  }
  return counts;
}

export function localDay(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isAcceptingSubmissions(session: Pick<Session, "status" | "opens" | "closes">, day: string) {
  return session.status === "open" && day >= session.opens && day <= session.closes;
}

const questions: Question[] = [
  {
    id: "q1",
    category: "accounting",
    text: ["Which statement shows assets, liabilities, and equity at a specific date?", "Quale prospetto mostra attività, passività e patrimonio netto a una data precisa?"],
    options: [["Income statement", "Conto economico"], ["Balance sheet", "Stato patrimoniale"], ["Cash flow forecast", "Previsione dei flussi di cassa"], ["Sales ledger", "Registro delle vendite"]],
    correct: 1,
  },
  {
    id: "q2",
    category: "labor",
    text: ["Which document shows the deductions made from an employee’s gross pay?", "Quale documento riporta le trattenute sulla retribuzione lorda di un dipendente?"],
    options: [["Job description", "Descrizione del ruolo"], ["Expense report", "Nota spese"], ["Payslip", "Cedolino paga"], ["Timesheet", "Foglio presenze"]],
    correct: 2,
  },
  {
    id: "q3",
    category: "marketing",
    text: ["What does a conversion rate measure?", "Che cosa misura il tasso di conversione?"],
    options: [["The share of visitors who complete a target action", "La quota di visitatori che completa un’azione obiettivo"], ["The total number of ads published", "Il totale degli annunci pubblicati"], ["The value of the brand", "Il valore del marchio"], ["The cost of producing content", "Il costo di produzione dei contenuti"]],
    correct: 0,
  },
  {
    id: "q4",
    category: "legal",
    text: ["What is the term for a contractual promise to protect confidential information?", "Come si chiama l’impegno contrattuale a tutelare le informazioni riservate?"],
    options: [["Payment term", "Termine di pagamento"], ["Renewal option", "Opzione di rinnovo"], ["Delivery condition", "Condizione di consegna"], ["Confidentiality clause", "Clausola di riservatezza"]],
    correct: 3,
  },
  {
    id: "q5",
    category: "general",
    text: ["Which format is primarily used for structured tabular data?", "Quale formato è usato principalmente per i dati strutturati in tabelle?"],
    options: [["JPEG", "JPEG"], ["CSV", "CSV"], ["MP3", "MP3"], ["PNG", "PNG"]],
    correct: 1,
  },
  {
    id: "q6",
    category: "accounting",
    text: ["What does a receivable represent?", "Che cosa rappresenta un credito?"],
    options: [["An amount owed to the firm", "Un importo dovuto allo studio"], ["An amount payable by the firm", "Un importo che lo studio deve pagare"], ["A payroll deduction", "Una trattenuta in busta paga"], ["A sales discount", "Uno sconto di vendita"]],
    correct: 0,
  },
  {
    id: "q7",
    category: "marketing",
    text: ["What does an A/B test compare?", "Che cosa confronta un test A/B?"],
    options: [["Two tax rates", "Due aliquote fiscali"], ["Two billing cycles", "Due cicli di fatturazione"], ["Two versions of the same experience", "Due versioni della stessa esperienza"], ["Two staff schedules", "Due turni del personale"]],
    correct: 2,
  },
  {
    id: "q8",
    category: "legal",
    text: ["Which document typically records changes agreed after a contract is signed?", "Quale documento registra di norma le modifiche concordate dopo la firma di un contratto?"],
    options: [["An amendment", "Un accordo modificativo"], ["An invoice", "Una fattura"], ["An agenda", "Un ordine del giorno"], ["A receipt", "Una ricevuta"]],
    correct: 0,
  },
];

const names = [
  "Sofia Romano", "Marco Bianchi", "Giulia Conti", "Luca Moretti",
  "Elena Rossi", "Matteo Ferri", "Chiara Costa", "Andrea Gallo",
  "Francesca Ricci", "Davide Marino", "Sara Greco", "Paolo Bruno",
  "Martina Riva", "Alessandro Villa", "Valentina Caruso", "Simone De Luca",
  "Alice Leone", "Fabio Serra", "Laura Fontana", "Pietro Lombardi",
  "Anna Marchi", "Giorgio Sala", "Viola Bellini", "Stefano Fabbri",
];

export const participants: Participant[] = names.map((name, index) => ({
  id: `person-${index}`,
  name,
  team: teams[index % teams.length],
}));
export const demoEmployee = participants[0];

const sessions: Session[] = [
  { id: "annual-2026", name: ["Annual assessment 2026", "Valutazione annuale 2026"], date: "2026-12-01", opens: "2026-12-01", closes: "2026-12-15", type: "annual", status: "open", questions, participants },
  { id: "midyear-2026", name: ["Midyear assessment 2026", "Valutazione semestrale 2026"], date: "2026-06-08", opens: "2026-06-08", closes: "2026-06-19", type: "midyear", status: "closed", questions, participants },
  { id: "annual-2025", name: ["Annual assessment 2025", "Valutazione annuale 2025"], date: "2025-12-01", opens: "2025-12-01", closes: "2025-12-15", type: "annual", status: "closed", questions, participants },
];

const scoreProfiles = [
  [7, 6, 7, 6, 8, 7, 6, 7, 7, 6, 8, 7, 7, 6, 7, 6, 8, 7],
  [7, 6, 6, 7, 7, 6, 7, 6, 6, 7, 6, 6, 7, 5, 6, 7, 7, 6, 6, 5, 6, 7, 6, 7],
  [6, 5, 6, 5, 7, 6, 6, 6, 6, 7, 5, 6, 7, 6, 6, 5, 6, 6, 6, 6, 7, 5, 5, 6],
];

export const initialData: WorkspaceData = {
  questions,
  sessions,
  results: sessions.flatMap((session, sessionIndex) =>
    scoreProfiles[sessionIndex].map((score, index) => {
      const person = participants[sessionIndex === 0 ? index + 1 : index];
      const timestamp = `${session.date}T10:${String(index).padStart(2, "0")}:00`;
      return {
        sessionId: session.id,
        person,
        started: timestamp,
        submitted: timestamp,
        score,
        total: questions.length,
        answers: questions.map((question, questionIndex) => ({
          question,
          selected: (questionIndex + index) % questions.length < score
            ? question.correct
            : (question.correct + 1) % question.options.length,
        })),
      };
    }),
  ),
};
