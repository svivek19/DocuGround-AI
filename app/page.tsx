import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Terminal,
  ShieldCheck,
  Search,
  ArrowRight,
  LayoutDashboard,
  FileText,
  Sparkles,
  CheckCircle2,
  Database,
  Layers,
  FileCode,
  Building2,
  HelpCircle,
  Lock,
  ChevronRight,
} from "lucide-react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground antialiased selection:bg-primary/20 selection:text-primary">
      {/* Sticky Header */}
      <header className="h-16 border-b border-border flex items-center justify-between px-6 sm:px-12 bg-card/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-base shadow-sm">
            <Terminal className="h-5 w-5" />
          </div>
          <span className="font-bold tracking-tight text-lg text-foreground flex items-center gap-1.5">
            DocuGround <span className="text-primary font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20">AI</span>
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
          <a href="#preview" className="hover:text-foreground transition-colors">Product</a>
          <a href="#how-it-works" className="hover:text-foreground transition-colors">How It Works</a>
          <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          <a href="#faq" className="hover:text-foreground transition-colors">FAQ</a>
        </nav>

        <div className="flex items-center gap-3">
          <Suspense fallback={<div className="w-20 h-8" />}>
            <Show when="signed-out">
              <SignInButton mode="modal">
                <Button variant="ghost" size="sm">Sign In</Button>
              </SignInButton>
              <SignUpButton mode="modal">
                <Button size="sm" className="font-medium">Get Started</Button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              <Link href="/dashboard">
                <Button variant="outline" size="sm" className="gap-2">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Dashboard
                </Button>
              </Link>
              <UserButton />
            </Show>
          </Suspense>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-16 px-6 sm:px-12 text-center max-w-5xl mx-auto flex flex-col items-center">
        {/* Subtle background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-primary/10 blur-[120px] rounded-full -z-10 pointer-events-none" />

        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary mb-6 border border-primary/20">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Next-Generation Knowledge Grounding</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-foreground leading-[1.15] max-w-3xl">
          Turn complex docs into{" "}
          <span className="text-primary bg-clip-text">instant, verifiable answers</span>
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-muted-foreground max-w-2xl leading-relaxed">
          DocuGround connects your engineering specs, architecture guides, and team documents to private AI. Every single answer links directly to verified source citations—zero hallucinations, zero guesswork.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          <Suspense fallback={<Button size="lg">Loading...</Button>}>
            <Show when="signed-in">
              <Link href="/dashboard" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto font-medium gap-2 shadow-sm">
                  Go to Dashboard <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </Show>
            <Show when="signed-out">
              <SignUpButton mode="modal">
                <Button size="lg" className="w-full sm:w-auto font-medium gap-2 shadow-sm">
                  Start Grounding Documents <ArrowRight className="h-4 w-4" />
                </Button>
              </SignUpButton>
              <SignInButton mode="modal">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Sign In to Workspace
                </Button>
              </SignInButton>
            </Show>
          </Suspense>
        </div>

        <div className="mt-6 flex items-center gap-6 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Free to get started
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> 100% private & isolated
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Clickable source citations
          </span>
        </div>
      </section>

      {/* Visual Product Mockup Preview */}
      <section id="preview" className="px-6 sm:px-12 pb-20 max-w-5xl mx-auto w-full">
        <div className="rounded-xl border border-border bg-card shadow-2xl overflow-hidden">
          {/* Mock Window Header */}
          <div className="h-10 border-b border-border bg-muted/40 px-4 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-400/80" />
              <div className="w-3 h-3 rounded-full bg-amber-400/80" />
              <div className="w-3 h-3 rounded-full bg-emerald-400/80" />
              <span className="ml-2 font-mono text-[11px] text-muted-foreground/80">workspace: core-platform / search</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-[10px] text-emerald-600 bg-emerald-50 border-emerald-200">
                ● 14 Documents Grounded
              </Badge>
            </div>
          </div>

          {/* Mock Body */}
          <div className="p-6 sm:p-8 space-y-6">
            {/* User Query */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                YOU
              </div>
              <div className="bg-muted/50 rounded-lg p-3.5 text-sm font-medium border border-border/60 max-w-2xl text-foreground">
                What is our failover policy when primary database replication lag exceeds 500ms?
              </div>
            </div>

            {/* AI Synthesized Response */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 shadow-sm">
                AI
              </div>
              <div className="space-y-4 max-w-3xl">
                <div className="bg-card rounded-lg p-4 text-sm text-foreground border border-border shadow-sm space-y-3 leading-relaxed">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Grounded Synthesis
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono text-emerald-600 border-emerald-200 bg-emerald-50/50">
                      99.4% Match Confidence
                    </Badge>
                  </div>
                  <p>
                    When replication lag exceeds <strong>500ms</strong>, the connection proxy automatically switches read routing:
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-foreground/90">
                    <li>
                      Analytical and non-critical queries are diverted to the <strong>secondary read replica pool</strong>.
                    </li>
                    <li>
                      Write-dependent reads bypass replicas and route straight to the <strong>primary database</strong> to prevent dirty reads.
                    </li>
                    <li>
                      An automated telemetry alert fires to the <code>#infra-oncall</code> Slack channel with cluster health diagnostics.
                    </li>
                  </ul>
                </div>

                {/* Grounded Citation Cards */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> Verified Source Citations
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-border bg-muted/20 p-3 hover:bg-muted/40 transition-colors">
                      <div className="flex items-center justify-between text-xs font-medium text-foreground">
                        <span className="flex items-center gap-1.5 text-primary">
                          <FileText className="h-3.5 w-3.5" /> system-architecture-v2.pdf
                        </span>
                        <Badge variant="secondary" className="text-[10px] font-mono">Page 42 § 4.1</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 italic">
                        &quot;Replication lag &gt; 500ms initiates connection proxy divert to secondary pool...&quot;
                      </p>
                    </div>

                    <div className="rounded-lg border border-border bg-muted/20 p-3 hover:bg-muted/40 transition-colors">
                      <div className="flex items-center justify-between text-xs font-medium text-foreground">
                        <span className="flex items-center gap-1.5 text-primary">
                          <FileCode className="h-3.5 w-3.5" /> runbook-incident-failover.md
                        </span>
                        <Badge variant="secondary" className="text-[10px] font-mono">Lines 88-104</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 italic">
                        &quot;Telemetry alert dispatch criteria for cluster lag thresholds and channel notification...&quot;
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The Problem vs Solution (Why DocuGround) */}
      <section className="py-16 border-t border-border bg-muted/20">
        <div className="max-w-5xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Built for engineering teams who need accurate answers
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              General-purpose chatbots make things up. Ctrl+F misses context. DocuGround gives you the best of both worlds: natural language speed with 100% verifiable accuracy.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Traditional Search</div>
              <h3 className="font-semibold text-base text-foreground mb-2">Ctrl+F & Keyword Search</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Requires knowing the exact keyword. Misses conceptual matches, synonym queries, and forces engineers to manually read 100-page documents to find one sentence.
              </p>
            </div>

            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-6 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-destructive mb-2">Generic AI Chatbots</div>
              <h3 className="font-semibold text-base text-foreground mb-2">Hallucinations & Leaks</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Invents plausible-sounding answers that are dangerously incorrect. Offers no page citations, cannot be audited, and risks leaking proprietary company IP to public models.
              </p>
            </div>

            <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 shadow-sm ring-1 ring-primary/20">
              <div className="text-xs font-bold uppercase tracking-wider text-primary mb-2">DocuGround AI</div>
              <h3 className="font-semibold text-base text-foreground mb-2">Verifiable Document Grounding</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Every sentence is synthesized directly from your verified docs. Click any citation to review the source text. Strict tenant isolation keeps your data private.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 border-t border-border">
        <div className="max-w-5xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <Badge variant="outline" className="mb-3 text-primary border-primary/20">Three Simple Steps</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              How DocuGround works
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              From raw documentation to verifiable answers in seconds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="relative flex flex-col items-start">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-lg mb-4 border border-primary/20">
                1
              </div>
              <h3 className="text-base font-semibold text-foreground mb-2">Upload Your Knowledge</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Upload PDFs, Markdown files, API specs, and runbooks directly into your private workspace with secure direct storage.
              </p>
            </div>

            <div className="relative flex flex-col items-start">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 font-bold text-lg mb-4 border border-purple-500/20">
                2
              </div>
              <h3 className="text-base font-semibold text-foreground mb-2">Hybrid Semantic Indexing</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                DocuGround chunks documents and generates vector embeddings, enabling instant sub-second retrieval across thousands of pages.
              </p>
            </div>

            <div className="relative flex flex-col items-start">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 font-bold text-lg mb-4 border border-emerald-500/20">
                3
              </div>
              <h3 className="text-base font-semibold text-foreground mb-2">Grounded Answer & Citations</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Ask any question. The AI analyzes relevant chunks, generates the answer, and links every claim back to exact file and page citations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Enterprise Features */}
      <section id="features" className="py-20 border-t border-border bg-muted/10">
        <div className="max-w-5xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <Badge variant="outline" className="mb-3 text-primary border-primary/20">Enterprise-Grade</Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Engineered for security, speed, and scale
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Robust multi-tenancy and data protection designed for sensitive technical architectures.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-4">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1.5">Strict Tenant Isolation</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Database-level Row-Level Security (RLS) ensures workspace data is cryptographically isolated and never shared between teams.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center mb-4">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1.5">Granular 4-Tier RBAC</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Owner, Admin, Member, and Viewer roles with server-side validation protect workspace settings, document uploads, and member management.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center mb-4">
                <Database className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1.5">Sub-Second Vector Search</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                High-performance pgvector indexes match technical semantics and synonyms without requiring exact keyword matches.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-4">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1.5">Zero Hallucination Guardrails</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                If information is not contained within your uploaded documents, DocuGround states that clearly rather than inventing answers.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-4">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1.5">Multi-Workspace Architecture</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Create separate workspaces for Engineering, Security, Product, and Client teams with distinct members and documents.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="h-10 w-10 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center mb-4">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm text-foreground mb-1.5">Enterprise Privacy</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Your private documents, queries, and workspace interactions are never used to train public machine learning models.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-20 border-t border-border">
        <div className="max-w-4xl mx-auto px-6 sm:px-12">
          <div className="text-center max-w-xl mx-auto mb-14">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Frequently Asked Questions
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Everything you need to know about DocuGround AI.
            </p>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-card p-5">
              <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary" />
                How does DocuGround prevent AI hallucinations?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                DocuGround uses strict retrieval-augmented grounding. When you ask a question, our engine retrieves the exact text chunks from your verified documents and instructs the synthesis model to only use that factual context. Every assertion is accompanied by an exact citation link.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-5">
              <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary" />
                What file formats are supported?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                DocuGround supports PDF architecture documents, Markdown technical specs, plain text documentation, and API references. Files are parsed, chunked, and indexed with full page and section tracking.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-5">
              <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary" />
                Is my engineering data kept private?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                Yes. Your documents and queries are stored in isolated tenant databases with PostgreSQL Row-Level Security. Data is never shared between workspaces and is never used to train public AI models.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-5">
              <h4 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary" />
                Can I invite team members with different permissions?
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                Yes. DocuGround includes a 4-tier Role-Based Access Control system (Owner, Admin, Member, Viewer). You can invite engineers, contractors, or stakeholders and control who can upload, edit, or simply query documents.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="py-20 border-t border-border bg-muted/20 text-center px-6 sm:px-12">
        <div className="max-w-3xl mx-auto flex flex-col items-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            Ready to ground your engineering intelligence?
          </h2>
          <p className="mt-4 text-base text-muted-foreground max-w-xl leading-relaxed">
            Eliminate documentation silos. Give your engineering team instant, verifiable answers backed by clickable citations.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center gap-4">
            <Suspense fallback={<Button size="lg">Loading...</Button>}>
              <Show when="signed-in">
                <Link href="/dashboard">
                  <Button size="lg" className="font-medium gap-2">
                    Enter Workspace <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </Show>
              <Show when="signed-out">
                <SignUpButton mode="modal">
                  <Button size="lg" className="font-medium gap-2">
                    Get Started Free <ArrowRight className="h-4 w-4" />
                  </Button>
                </SignUpButton>
                <SignInButton mode="modal">
                  <Button variant="outline" size="lg">
                    Sign In
                  </Button>
                </SignInButton>
              </Show>
            </Suspense>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="h-16 border-t border-border flex flex-col sm:flex-row items-center justify-between px-6 sm:px-12 text-xs text-muted-foreground bg-card">
        <div>© 2026 DocuGround AI. All rights reserved.</div>
        <div className="flex items-center gap-6 mt-2 sm:mt-0">
          <Link href="/api/health" className="hover:text-foreground transition-colors">API Status</Link>
          <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          <a href="#faq" className="hover:text-foreground transition-colors">Security & Privacy</a>
        </div>
      </footer>
    </div>
  );
}
