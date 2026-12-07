// All site copy lives here so sections stay presentational.

const EMAIL = "collabwithhemantgenai@gmail.com";

export const resumeRequestHref =
  `mailto:${EMAIL}?subject=${encodeURIComponent("Resume request")}` +
  `&body=${encodeURIComponent("Hello Hemant!\n\nPlease share your resume.\n\nThanks,")}`;

export const profile = {
  name: "Hemant Sudarshan",
  role: "Applied AI Engineer",
  company: "Dhumi Technologies",
  companyUrl: "https://dhumi.com/",
  location: "Bengaluru, India",
  email: EMAIL,
  tagline: ["Learn quickly.", "Adapt to uncertainty.", "Ship with AI."],
  intro:
    "I build full-stack web applications with AI inside them, fine-tune open models, and take each one from the first client call to production on Azure and AWS.",
  links: [
    { label: "GitHub", href: "https://github.com/HemantSudarshan" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/hemant-sudarshan-01633928a/" },
    { label: "Kaggle", href: "https://www.kaggle.com/hemantsudarshan" },
    { label: "Hugging Face", href: "https://huggingface.co/Hemantxai" },
  ],
};

export const stats = [
  { value: 12, suffix: "", label: "merged upstream pull requests" },
  { value: 7, suffix: "", label: "open-source projects contributed to" },
  { value: 20, suffix: "", label: "Top 20 finalist, VibeCon 2026" },
];

export const capabilities = [
  { title: "Full-stack + AI", body: "End-to-end web applications with AI layers built in, from React front ends to FastAPI and Node.js back ends." },
  { title: "Models", body: "Fine-tuning Qwen and Gemma with Unsloth on Kaggle T4 GPUs, then serving them through Microsoft Foundry." },
  { title: "Agents", body: "RAG and multi-agent systems with Microsoft Agent Framework, Foundry Agent Service and Amazon Bedrock." },
  { title: "Data pipelines", body: "Bright Data scrapers and Azure Functions with strong proxy handling, normalized into CRMs, ERPs and business systems." },
  { title: "Secure backends", body: "Identity, authentication, authorization and access control so services reach databases and cloud resources safely." },
  { title: "Delivery", body: "CI/CD, Postman API testing, Chrome DevTools security checks, and deployments on Azure and AWS." },
];

export const coreSkill = {
  lead: "I adapt to new requirements fast. New tools, domains and client requirements arrive every week, and each one challenges me to understand it quickly. When it comes to learning something new, I am always a beginner, and that mindset is what keeps me adapting.",
  clientWorkIntro: "This is how I have taken on requirements from multiple clients at Dhumi:",
  clientWork: [
    { title: "Web applications", body: "Full-stack apps and AI web apps, with the REST APIs behind them." },
    { title: "Data scrapers", body: "Bright Data scrapers with proxy handling for web data collection." },
    { title: "Data pipelines", body: "Pipelines that clean and normalize collected data before it is stored." },
    { title: "CRMs and ERPs", body: "Integrations that connect AI features to the business systems teams already use." },
    { title: "AI agents", body: "Agents on Microsoft Foundry and Amazon Bedrock, built with agent frameworks." },
    { title: "Post-train and serve models", body: "Post-train open-weight models with Unsloth on Kaggle's free T4 GPUs and serve them through Microsoft Foundry." },
  ],
  points: [
    { title: "Break it down", body: "Split an unfamiliar problem into pieces I can understand, instead of waiting to understand all of it." },
    { title: "Learn what matters", body: "Pick up a new stack or domain until I can reason about it with confidence." },
    { title: "Start shipping", body: "Get a working first version running early, then improve it with real feedback." },
    { title: "Amplify with AI", body: "Use AI to multiply output while I set the direction. Judgment is the metric I apply to every AI call." },
  ],
};

export const philosophy =
  "The people who win this era will serve many clients, adapt to every new requirement, and use AI to move fast, with full accountability and total ownership of the outcome.";

export const prediction = {
  headline: "On-premises AI is the future.",
  body: "Today's AI wrappers sit on top of someone else's model. Eventually each of them will fine-tune its own models on the customer data it already holds and run them on infrastructure it controls.",
  skills: [
    { title: "Inference engineering", body: "Serving models efficiently on your own hardware: latency, throughput, memory and quality." },
    { title: "Harness engineering", body: "The context, tools, evaluation and guardrails around a model that make it reliable in production." },
    { title: "LLM post-training", body: "Adapting open-weight models to a company's own data is how wrappers become products." },
  ],
  rust: {
    headline: "Rust is the future of that stack.",
    body: "When models run on hardware you own, every millisecond and megabyte is your cost. Rust gives C and C++ level performance with memory safety, no garbage-collector pauses and a single small binary to ship.",
    proof: [
      "Hugging Face tokenizers and Candle",
      "mistral.rs inference engine",
      "Qdrant vector database",
      "Lance columnar format (I contributed)",
      "uv, Ruff, Polars and Pydantic",
      "A permanent part of the Linux kernel",
    ],
  },
};

export const experience = [
  {
    role: "Applied AI Engineer",
    company: "Dhumi Technologies",
    period: "Mar 2026 - Present",
    summary: "Work directly with clients and own each application end to end: problem mapping, flow design, architecture, build, API testing, CI/CD, deployment and security review.",
    clientsNote: "The clients I have worked with directly, and what I built for each of them, are listed in my resume.",
  },
  { role: "AI Operations and Localization Consultant", company: "Pratilipi", period: "Aug 2025 - Mar 2026", summary: "AI-assisted localization and multilingual content operations in Hindi, Telugu and Kannada." },
  { role: "Localization Operations and Gen AI Intern", company: "Pratilipi", period: "Feb 2025 - Aug 2025", summary: "Built LLM-assisted translation tools and automated repetitive content processing." },
  { role: "Machine Learning Intern", company: "AppiVa Software", period: "Aug 2023 - Nov 2023", summary: "Data preprocessing, analytics and machine learning model development." },
];

export const work = [
  {
    title: "Small Language Model from Scratch",
    kind: "Attention study",
    year: "Kaggle",
    body: "Trained a 6-layer Transformer and compared MHA, GQA, MQA and MLA. GQA used one-third of MHA's KV cache for +0.0076 nats, but its compact kernel ran 2.69x slower than repeated KV heads on a T4.",
    tags: ["PyTorch", "Transformers", "Inference"],
    href: "https://www.kaggle.com/code/hemantsudarshan/small-language-model-from-scratch-attention-study",
  },
  {
    title: "Agentic Inventory Restocking",
    kind: "College project",
    year: "Q3 2024 - Q4 2025",
    body: "LangGraph service that calculates safety stock and reorder points, with Telegram approval for low-confidence orders.",
    tags: ["LangGraph", "FastAPI", "MongoDB"],
    href: "https://github.com/HemantSudarshan/Agentic-Inventory-Restocking-Servic",
  },
  {
    title: "Compliance-GPT",
    kind: "College project",
    year: "Q3 2024 - Q4 2025",
    body: "Regulatory document Q&A with Weaviate hybrid search, Groq generation and citation checks against retrieved text.",
    tags: ["RAG", "Weaviate", "Groq"],
    href: "https://github.com/HemantSudarshan/Compliance-GPT",
  },
  {
    title: "AudioRAG Enterprise",
    kind: "College project",
    year: "Q3 2024 - Q4 2025",
    body: "Search and Q&A over multi-speaker recordings with AssemblyAI, LlamaIndex, Qdrant and SambaNova.",
    tags: ["Speech", "Qdrant", "LlamaIndex"],
    href: "https://github.com/HemantSudarshan/AudioRaG_FTSambanova",
  },
];

export const openSource = [
  { project: "OpenClaw", detail: "Browser and CDP timeouts, gateway reliability, Telegram network errors, media and status fixes", prs: ["80147", "80143", "75481", "74549", "74543", "74534"], repo: "openclaw/openclaw" },
  { project: "Lance (Rust)", detail: "Edit-distance suggestions for missing schema fields", prs: ["5976"], repo: "lance-format/lance" },
  { project: "Keploy (Go)", detail: "Synchronized proxy-state refactor", prs: ["3895"], repo: "keploy/keploy" },
  { project: "VectorLiteDB", detail: "Crash-safe atomic writes", prs: ["3"], repo: "vectorlitedb/vectorlitedb" },
  { project: "FiftyOne", detail: "Frame-label retrieval after cache misses", prs: ["7053"], repo: "voxel51/fiftyone" },
  { project: "Docling", detail: "DOCX hyperlink parsing fix", prs: ["3022"], repo: "docling-project/docling" },
  { project: "Xberg", detail: "Migration guide fixes and Python demos", prs: ["389"], repo: "xberg-io/xberg" },
];

export const stack = [
  { area: "Models", items: ["PyTorch", "Hugging Face", "Unsloth", "Qwen", "Gemma", "Microsoft Foundry"] },
  { area: "Agents and retrieval", items: ["Microsoft Agent Framework", "Amazon Bedrock", "LangGraph", "Weaviate", "Qdrant", "LlamaIndex"] },
  { area: "Build", items: ["Python", "TypeScript", "React", "FastAPI", "Node.js", "Go", "Rust"] },
  { area: "Data and cloud", items: ["Azure Cosmos DB", "Blob Storage", "PostgreSQL", "Redis", "Azure", "AWS", "Docker"] },
  { area: "Web data", items: ["Bright Data", "Firecrawl", "Azure Functions"] },
  { area: "Test and ship", items: ["Postman", "Chrome DevTools", "GitHub"] },
];

export const honors = [
  {
    kind: "Education",
    title: "B.Tech, Computer Science and Technology",
    meta: "Dayananda Sagar University, 2021 - 2025, First Class. Department student representative and coordinator.",
  },
  {
    kind: "Recognition",
    title: "Top 20 Finalist, VibeCon 2026",
    meta: "Emergent's India event, with my team.",
    href: "https://www.linkedin.com/posts/sourish-pachiyappan_vibecon-2026-has-been-one-of-those-rare-experiences-activity-7451141632101642240-HQel",
  },
  {
    kind: "Journal article",
    title: "Survey of AI-Driven Platforms for Welfare and Emergency Services",
    meta: "GRENZE International Journal of Engineering and Technology, Vol. 11, Issue 2, 2025.",
    href: "https://thegrenze.com/abstract/journal/5567",
  },
  {
    kind: "Conference presentation",
    title: "Discovering Insights into Heart Health: A Survey of Data Mining and Machine Learning Methods",
    meta: "ICCICCT 2023.",
  },
  {
    kind: "Patent application",
    title: "Multi-factor security for IoT gadgets",
    meta: "Indian application 202341040746, co-inventor, published 2023.",
    href: "https://gmrit.edu.in/PDFs/Patents/2023-28.pdf",
  },
];
