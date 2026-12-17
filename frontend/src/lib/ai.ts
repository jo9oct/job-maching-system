import { getIntegrations, hasOpenAi } from "./integrations";
import { translate } from "./language";
import type { Job, Experience, Education } from "./mockData";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type ProfileVector = {
  name: string;
  title: string;
  location: string;
  bio: string;
  skills: string[];
  interests: string[];
  languages: string[];
  certifications: string[];
  experience: Experience[];
  education: Education[];
};

export type JobVector = {
  title: string;
  company: string;
  location: string;
  industry: string;
  employmentType: string;
  experienceLevel: string;
  salary: string;
  requiredSkills: string[];
  description: string;
};

export type MatchResult = {
  score: number;
  matched: string[];
  missing: string[];
  reasons: string[];
};

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };

type CandidateLike = {
  name: string;
  title: string;
  location: string;
  bio?: string;
  skills: string[];
  interests?: string[];
  languages?: string[];
  certifications?: string[];
  experience: Experience[];
  education: Education[];
};

/* ------------------------------------------------------------------ */
/* Vector builders                                                     */
/* ------------------------------------------------------------------ */

export function buildProfileVector(c: CandidateLike): ProfileVector {
  return {
    name: c.name,
    title: c.title,
    location: c.location,
    bio: c.bio ?? "",
    skills: c.skills ?? [],
    interests: c.interests ?? [],
    languages: c.languages ?? [],
    certifications: c.certifications ?? [],
    experience: c.experience ?? [],
    education: c.education ?? [],
  };
}

export function buildJobVector(j: Job): JobVector {
  return {
    title: j.title,
    company: j.company,
    location: j.location,
    industry: j.industry ?? inferIndustry(j),
    employmentType: j.type,
    experienceLevel: j.experienceLevel ?? "Entry level",
    salary: j.salary,
    requiredSkills: j.skills ?? [],
    description: j.description,
  };
}

function inferIndustry(j: Job): string {
  const t = `${j.title} ${j.description}`.toLowerCase();
  if (/(design|ux|ui)/.test(t)) return "Design";
  if (/(data|analyst|analytics)/.test(t)) return "Data & Analytics";
  if (/(market|seo|content)/.test(t)) return "Marketing";
  if (/(backend|engineer|developer|frontend|mobile)/.test(t)) return "Software";
  return "Technology";
}

/* ------------------------------------------------------------------ */
/* Local (deterministic) match scoring — works without an API key      */
/* ------------------------------------------------------------------ */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#.]/g, "");

export function localMatch(c: CandidateLike, j: Job): MatchResult {
  const have = new Set((c.skills ?? []).map(norm));
  const required = j.skills ?? [];
  const matched: string[] = [];
  const missing: string[] = [];
  required.forEach((s) => (have.has(norm(s)) ? matched.push(s) : missing.push(s)));

  const skillRatio = required.length ? matched.length / required.length : 0.5;
  let score = skillRatio * 70;

  const reasons: string[] = [];
  if (matched.length) reasons.push(`You match ${matched.length}/${required.length} required skills (${matched.join(", ")}).`);
  if (missing.length) reasons.push(`Consider adding: ${missing.join(", ")}.`);

  // Location bonus
  const cLoc = (c.location ?? "").toLowerCase();
  const jLoc = (j.location ?? "").toLowerCase();
  if (jLoc.includes("remote")) {
    score += 12;
    reasons.push("This role is remote — location is not a barrier.");
  } else if (cLoc && jLoc && jLoc.split(/[,·]/)[0].trim() && cLoc.includes(jLoc.split(/[,·]/)[0].trim().slice(0, 4))) {
    score += 10;
    reasons.push("Your location aligns with the job location.");
  }

  // Experience bonus
  if ((c.experience?.length ?? 0) > 0) {
    score += Math.min(c.experience.length * 4, 12);
    reasons.push(`Your ${c.experience.length} experience entr${c.experience.length > 1 ? "ies" : "y"} strengthen your profile.`);
  }
  // Education / certs
  if ((c.education?.length ?? 0) > 0) score += 3;
  if ((c.certifications?.length ?? 0) > 0) score += 3;

  score = Math.max(5, Math.min(99, Math.round(score)));
  return { score, matched, missing, reasons };
}

/* ------------------------------------------------------------------ */
/* OpenAI chat (direct from browser, frontend-only)                    */
/* ------------------------------------------------------------------ */

export async function aiChat(messages: ChatMsg[], opts?: { temperature?: number; json?: boolean }): Promise<string> {
  if (!hasOpenAi()) throw new Error("NO_OPENAI_KEY");
  const { openaiKey, openaiModel } = getIntegrations();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);

  let res: Response;
  try {
    res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: openaiModel || "gpt-4o-mini",
        messages,
        temperature: opts?.temperature ?? 0.5,
        ...(opts?.json ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(translate("The AI request timed out. Please try again."));
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 401) throw new Error(translate("Invalid OpenAI API key. Check it in Integrations."));
    if (res.status === 429) throw new Error(translate("OpenAI rate limit / quota reached. Try again later."));
    throw new Error(`OpenAI error (${res.status}): ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

/* ------------------------------------------------------------------ */
/* High-level AI features                                              */
/* ------------------------------------------------------------------ */

/** AI-powered match explanation. Falls back to the local result if no key. */
export async function aiMatch(c: CandidateLike, j: Job): Promise<MatchResult & { ai: boolean }> {
  const local = localMatch(c, j);
  if (!hasOpenAi()) return { ...local, ai: false };

  try {
    const out = await aiChat(
      [
        {
          role: "system",
          content:
            "You are an AI recruiter. Compare a candidate profile vector to a job vector and return ONLY JSON: {\"score\": number 0-100, \"matched\": string[], \"missing\": string[], \"reasons\": string[] (2-4 short bullet points)}.",
        },
        {
          role: "user",
          content: `CANDIDATE:\n${JSON.stringify(buildProfileVector(c))}\n\nJOB:\n${JSON.stringify(buildJobVector(j))}`,
        },
      ],
      { json: true, temperature: 0.3 },
    );
    const parsed = JSON.parse(out);
    return {
      score: Math.max(0, Math.min(100, Math.round(parsed.score ?? local.score))),
      matched: parsed.matched ?? local.matched,
      missing: parsed.missing ?? local.missing,
      reasons: parsed.reasons ?? local.reasons,
      ai: true,
    };
  } catch {
    return { ...local, ai: false };
  }
}

/** Ask AI a free-form question about a candidate (used by employers). */
export async function askAboutCandidate(c: CandidateLike, question: string, resume?: string): Promise<string> {
  return aiChat([
    {
      role: "system",
      content:
        "You are an AI hiring assistant. Answer ONLY using the provided candidate profile and resume. If the info isn't available, say so. Be concise and specific.",
    },
    {
      role: "user",
      content: `CANDIDATE PROFILE:\n${JSON.stringify(buildProfileVector(c))}${resume ? `\n\nRESUME:\n${resume}` : ""}\n\nQUESTION: ${question}`,
    },
  ]);
}

/** Deterministic local Q&A about a job listing when no OpenAI key / backend is available. */
export function localAnswerAboutJob(j: Job, c: CandidateLike, question: string): string {
  const q = question.toLowerCase();
  const m = localMatch(c, j);

  if (/(match|fit|qualif|eligible|ready|chance|score|my profile|compare)/.test(q)) {
    return [
      `Your estimated match score for ${j.title} at ${j.company} is ${m.score}%.`,
      m.matched.length
        ? `Matched skills: ${m.matched.join(", ")}.`
        : "None of the required skills are listed on your profile yet.",
      m.missing.length
        ? `Skills to strengthen: ${m.missing.join(", ")}.`
        : "You cover all listed skills for this role.",
    ].join("\n\n");
  }

  if (/(skill|tech|stack|tool|language|framework)/.test(q)) {
    return j.skills?.length
      ? `Required skills for ${j.title}: ${j.skills.join(", ")}.${m.matched.length ? `\n\nMatched from your profile: ${m.matched.join(", ")}.` : ""}`
      : `No specific skill tags were listed. Overview: ${j.description || "Not specified."}`;
  }

  if (/(require|qualification|degree|criteria|need)/.test(q) && !/responsibilit|dut|day|task/.test(q)) {
    return j.requirements?.length
      ? `Requirements for ${j.title}:\n• ${j.requirements.join("\n• ")}`
      : `No separate requirements list was specified. Role description:\n${j.description || "Not specified."}`;
  }

  if (/(responsibilit|duties|day to day|day-to-day|will i do|task)/.test(q)) {
    return j.responsibilities?.length
      ? `Responsibilities for ${j.title}:\n• ${j.responsibilities.join("\n• ")}`
      : `No separate responsibilities list was specified. Role description:\n${j.description || "Not specified."}`;
  }

  if (/(benefit|perk|insurance|bonus|allowance|leave)/.test(q)) {
    return j.benefits?.length
      ? `Benefits for ${j.title}:\n• ${j.benefits.join("\n• ")}`
      : "No separate benefits or perks were listed on this job posting.";
  }

  if (/(salary|pay|compensation|stipend|wage|how much)/.test(q)) {
    return `Compensation for ${j.title}: ${j.salary || "Not specified"}.`;
  }

  if (/(work mode|remote|hybrid|onsite|on-site|location|where|city)/.test(q)) {
    return `Work mode: ${j.workMode || "Not specified"} · Location: ${j.location || "Not specified"}.`;
  }

  if (/(deadline|close|when|apply|expire|date|applicants)/.test(q)) {
    return `Posted ${j.posted} · ${j.applicants} applicants · Application deadline: ${j.applicationDeadline ? new Date(j.applicationDeadline).toLocaleString() : "Open until filled"}.`;
  }

  if (/(company|about|employer|website|industry)/.test(q)) {
    return `${j.company}${j.industry ? ` (${j.industry})` : ""}${j.companyDescription ? `\n${j.companyDescription}` : ""}${j.companyWebsite ? `\nWebsite: ${j.companyWebsite}` : ""}`;
  }

  return [
    `${j.title} at ${j.company} (${j.type} · ${j.workMode || "onsite"} · ${j.location})`,
    j.description,
    j.skills?.length ? `Skills: ${j.skills.join(", ")}` : "",
    j.requirements?.length ? `Requirements:\n• ${j.requirements.slice(0, 4).join("\n• ")}` : "",
    j.responsibilities?.length ? `Responsibilities:\n• ${j.responsibilities.slice(0, 4).join("\n• ")}` : "",
    j.benefits?.length ? `Benefits:\n• ${j.benefits.slice(0, 4).join("\n• ")}` : "",
    `Salary: ${j.salary || "Not specified"}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Ask AI about a specific job (used by candidates). */
export async function askAboutJob(j: Job, c: CandidateLike, question: string): Promise<string> {
  return aiChat([
    {
      role: "system",
      content: "You are an AI career assistant. Use the job and the candidate's profile to answer helpfully and concisely.",
    },
    {
      role: "user",
      content: `JOB:\n${JSON.stringify(buildJobVector(j))}\n\nMY PROFILE:\n${JSON.stringify(buildProfileVector(c))}\n\nQUESTION: ${question}`,
    },
  ]);
}

/** Deterministic local fallback when OpenAI key / backend is unavailable. */
export function localTailorForJob(
  c: CandidateLike,
  j: Job,
  kind: "resume" | "cover" | "standout"
): {
  title: string;
  summary: string;
  bulletSuggestions: string[];
  keywordsToInclude: string[];
  text: string;
} {
  const m = localMatch(c, j);
  const headline = c.title || "Motivated professional";
  const matchedList = m.matched.length ? m.matched.join(", ") : (c.skills ?? []).slice(0, 4).join(", ") || "relevant core skills";
  const latestExp = c.experience?.[0];

  if (kind === "resume") {
    const summary = `${headline}${latestExp ? ` with experience as ${latestExp.role} at ${latestExp.company}` : ""} specializing in ${matchedList}. Proven ability to contribute effectively in ${j.type || "collaborative"} environments aligned with ${j.company}'s ${j.title} role.`;
    const bulletSuggestions = [
      latestExp
        ? `Lead your "${latestExp.role}" bullets with measurable outcomes demonstrating ${matchedList}.`
        : `Include a concise Projects section highlighting hands-on work with ${matchedList}.`,
      ...(j.requirements?.length
        ? [`Directly reflect key requirement "${j.requirements[0]}" using concrete examples.`]
        : []),
      ...(m.missing.length
        ? [`Address listed skill gaps (${m.missing.slice(0, 3).join(", ")}) by showcasing transferable projects or coursework.`]
        : []),
    ];
    const keywordsToInclude = Array.from(new Set([...m.matched, ...m.missing, ...(j.skills ?? [])])).slice(0, 10);
    const text = [
      `Tailored Professional Summary:\n${summary}`,
      `\nResume Bullet Improvements:\n${bulletSuggestions.map((b, i) => `${i + 1}. ${b}`).join("\n")}`,
      keywordsToInclude.length ? `\nPriority Keywords:\n${keywordsToInclude.join(" • ")}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return { title: "Tailored resume summary", summary, bulletSuggestions, keywordsToInclude, text };
  }

  if (kind === "cover") {
    const text = `Dear ${j.company} Team,\n\nI am excited to apply for the ${j.title} role. With my background as a ${headline} and practical strengths in ${matchedList}, I am eager to contribute to your team's goals.\n\nBest regards,\n${c.name || "Candidate"}`;
    return { title: "Tailored cover note", summary: text, bulletSuggestions: [], keywordsToInclude: m.matched, text };
  }

  const strategies = [
    m.matched.length
      ? `Highlight your strongest skill overlap (${m.matched.slice(0, 4).join(", ")}) at the top of your application.`
      : `Update your profile with relevant skills from ${(j.skills ?? []).slice(0, 4).join(", ")} before applying.`,
    latestExp
      ? `Quantify impact from your experience at ${latestExp.company} with concrete deliverables.`
      : `Attach a portfolio or project link showing practical execution relevant to ${j.title}.`,
    m.missing.length
      ? `Address missing skills (${m.missing.slice(0, 3).join(", ")}) directly with transferable examples or quick learning proof.`
      : `Showcase your certifications and completed work to differentiate your application.`,
    `Tailor your note to ${j.company}'s scope${j.responsibilities?.[0] ? ` (especially "${j.responsibilities[0]}")` : ""} to stand out to reviewers.`,
  ];

  return {
    title: "How to stand out",
    summary: strategies[0],
    bulletSuggestions: strategies,
    keywordsToInclude: m.missing.length ? m.missing : m.matched,
    text: strategies.map((s, i) => `${i + 1}. ${s}`).join("\n\n"),
  };
}

/** Generate a tailored resume summary or cover letter for a job. */
export async function tailorForJob(c: CandidateLike, j: Job, kind: "resume" | "cover" | "standout"): Promise<string> {
  if (!hasOpenAi()) {
    return localTailorForJob(c, j, kind).text;
  }
  const prompts: Record<typeof kind, string> = {
    resume: "Write a tailored 3-4 sentence resume professional summary positioning this candidate for the job. Highlight matching skills.",
    cover: "Write a short, warm cover letter (max 180 words) for this candidate applying to the job.",
    standout: "Give 4 concrete, specific suggestions for how this candidate can stand out for this job (skills to highlight, projects to mention, gaps to address).",
  };
  return aiChat([
    { role: "system", content: "You are an expert career coach for entry-level candidates." },
    {
      role: "user",
      content: `${prompts[kind]}\n\nCANDIDATE:\n${JSON.stringify(buildProfileVector(c))}\n\nJOB:\n${JSON.stringify(buildJobVector(j))}`,
    },
  ]);
}

/** Parse raw resume text into structured profile fields. */
export async function parseResume(text: string): Promise<{
  skills: string[];
  interests: string[];
  languages: string[];
  certifications: string[];
  summary: string;
}> {
  const out = await aiChat(
    [
      {
        role: "system",
        content:
          'Extract structured data from a resume. Return ONLY JSON: {"skills": string[], "interests": string[], "languages": string[], "certifications": string[], "summary": string}.',
      },
      { role: "user", content: text.slice(0, 12000) },
    ],
    { json: true, temperature: 0.2 },
  );
  const p = JSON.parse(out);
  return {
    skills: p.skills ?? [],
    interests: p.interests ?? [],
    languages: p.languages ?? [],
    certifications: p.certifications ?? [],
    summary: p.summary ?? "",
  };
}

/** Skill-gap analysis vs a job. */
export async function skillGap(c: CandidateLike, j: Job): Promise<string> {
  return aiChat([
    { role: "system", content: "You are a learning advisor. Provide a short, actionable skill-gap analysis with suggested resources." },
    {
      role: "user",
      content: `MY SKILLS: ${(c.skills ?? []).join(", ")}\nTARGET JOB SKILLS: ${(j.skills ?? []).join(", ")}\nJob: ${j.title} at ${j.company}.`,
    },
  ]);
}
