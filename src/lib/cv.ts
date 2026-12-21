import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

export const SKILL_CATALOG: string[] = [
  // Engineering & data
  "JavaScript", "TypeScript", "Python", "Java", "Go", "Rust", "C#", "C++", "PHP", "Ruby",
  "Kotlin", "Swift", "React", "Next.js", "Vue", "Angular", "Node.js", "Express", "Django",
  "Flask", "FastAPI", "Laravel", "Spring Boot", ".NET", "Tailwind CSS", "HTML", "CSS",
  "GraphQL", "REST API", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Firebase", "Supabase",
  "AWS", "GCP", "Azure", "Docker", "Kubernetes", "CI/CD", "Terraform", "Linux", "Git",
  "TensorFlow", "PyTorch", "machine learning", "deep learning", "data analysis", "data science",
  "data engineering", "pandas", "NumPy", "SQL", "Power BI", "Tableau", "Excel", "Airflow",
  "cybersecurity", "networking", "DevOps", "SRE", "blockchain", "Web3", "Solidity",
  "embedded systems", "IoT", "Arduino", "Raspberry Pi",
  // Design & product
  "UI/UX", "Figma", "Adobe XD", "Photoshop", "Illustrator", "Sketch", "product management",
  "product design", "user research", "wireframing", "prototyping", "brand identity",
  "motion graphics", "video editing", "Premiere Pro", "After Effects",
  // Business, marketing & ops
  "digital marketing", "SEO", "SEM", "content writing", "copywriting", "social media",
  "email marketing", "growth marketing", "performance marketing", "Google Ads", "Meta Ads",
  "Salesforce", "HubSpot", "CRM", "customer service", "customer success", "call center",
  "project management", "agile", "scrum", "kanban", "risk management", "compliance",
  "QA", "testing", "Selenium", "business analysis", "business development", "sales",
  "account management", "negotiation", "procurement", "supply chain", "logistics",
  "operations management", "administration", "executive assistant", "virtual assistant",
  "HR", "recruitment", "talent acquisition", "payroll", "accounting", "bookkeeping",
  "QuickBooks", "financial analysis", "audit", "banking", "microfinance", "mobile money",
  "insurance", "fundraising", "grant writing", "nonprofit", "public relations", "journalism",
  "teaching", "curriculum design", "nursing", "public health", "pharmacy", "nutrition",
  "electrical engineering", "civil engineering", "mechanical engineering", "AutoCAD",
  "GIS", "survey", "construction", "quantity surveying", "architecture", "interior design",
  "legal", "paralegal", "company secretary", "company secretarial", "French", "translation",
  "transcription", "research", "data entry", "graphic design", "photography",
  "marketing strategy", "market research", "ESG", "sustainability", "ESG reporting",
];

export interface CvAnalysis {
  name: string | null;
  email: string | null;
  phone: string | null;
  headline: string | null;
  skills: string[];
  yearsExperience: number;
  achievements: string[];
  education: string[];
  summary: string;
  wordCount: number;
}

export async function extractTextFromFile(file: File): Promise<string> {
  const name = (file.name || "").toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(pdf);
    return text.filter(Boolean).join("\n");
  }

  if (name.endsWith(".docx") || file.type.includes("wordprocessingml")) {
    const { value } = await mammoth.extractRawText({ buffer });
    return value;
  }

  if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
    return buffer.toString("utf8");
  }

  throw new Error("Unsupported file type. Please upload a PDF, DOCX, TXT or paste your CV text.");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const skill of SKILL_CATALOG) {
    const pattern = new RegExp(`\\b${escapeRegExp(skill.toLowerCase())}\\b`, "i");
    if (pattern.test(lower) && !found.includes(skill)) found.push(skill);
    if (found.length >= 40) break;
  }
  return found;
}

export function extractYearsExperience(text: string): number {
  const matches = text.match(/(\d{1,2})\s*\+?\s*(?:years|yrs)\b/gi) ?? [];
  const numbers = matches.map((m) => parseInt(m, 10)).filter((n) => n > 0 && n < 50);
  if (numbers.length === 0) return 0;
  return Math.max(...numbers);
}

export function analyzeCv(text: string): CvAnalysis {
  const clean = text.replace(/\r\n/g, "\n");
  const lines = clean
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const email = clean.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] ?? null;
  const phone = clean.match(/(\+?\d[\d\s().-]{7,}\d)/)?.[0]?.trim() ?? null;

  const roleWords =
    /(engineer|developer|designer|manager|analyst|consultant|specialist|coordinator|officer|director|accountant|nurse|teacher|writer|marketer|recruiter|architect|surveyor|technician|assistant|executive|strategist|scientist|administrator|supervisor|representative|agent|editor|producer|photographer|chef|driver|officer)/i;

  let name: string | null = null;
  let headline: string | null = null;

  for (let i = 0; i < Math.min(lines.length, 12); i++) {
    const line = lines[i];
    if (name) {
      if (line.length < 80 && roleWords.test(line)) {
        headline = line;
        break;
      }
      continue;
    }
    if (
      line.length >= 3 &&
      line.length <= 45 &&
      !/[@\d]/.test(line) &&
      /^[A-Za-z][A-Za-z'’.-]+(?:\s+[A-Za-z][A-Za-z'’.-]+){1,3}$/.test(line)
    ) {
      name = line;
    }
  }

  if (!headline) {
    const candidate = lines.find((l) => l.length < 90 && roleWords.test(l));
    headline = candidate ?? null;
  }

  const skills = extractSkills(clean);
  const yearsExperience = extractYearsExperience(clean);

  const achievementPattern =
    /(\d+%|\d{1,3}(,\d{3})+|\b(?:increased|reduced|grew|saved|led|launched|built|delivered|improved|scaled|managed|raised|cut|boosted|automated|trained|mentored)\b)/i;
  const achievements = lines
    .filter((l) => l.length > 18 && l.length < 220 && achievementPattern.test(l))
    .slice(0, 8);

  const educationPattern =
    /(university|institute|college|polytechnic|bsc|msc|mba|ba\b|b\.?sc|m\.?sc|phd|diploma|certificate|a-level|o-level|wassce| higher national diploma|hnd)/i;
  const education = lines.filter((l) => educationPattern.test(l)).slice(0, 6);

  const summary = lines
    .filter((l) => l.length > 40 && l.length < 400 && !educationPattern.test(l))
    .slice(0, 3)
    .join(" ");

  return {
    name,
    email,
    phone,
    headline,
    skills,
    yearsExperience,
    achievements,
    education,
    summary,
    wordCount: clean.split(/\s+/).filter(Boolean).length,
  };
}

export function suggestKeywords(analysis: CvAnalysis): string[] {
  const out: string[] = [];
  if (analysis.headline) out.push(analysis.headline);
  for (const skill of analysis.skills) {
    if (out.length >= 6) break;
    if (!out.some((o) => o.toLowerCase().includes(skill.toLowerCase()))) out.push(skill);
  }
  return out.slice(0, 6).map((s) => s.trim());
}
