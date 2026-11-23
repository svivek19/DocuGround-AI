"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useUser, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";
import "./landing.css";

interface CodeRow {
  n: number;
  t: string;
  on: boolean;
}

interface Snippet {
  f: string;
  l: string;
  r: CodeRow[];
}

const SNIPPETS: Snippet[] = [
  {
    f: "README.md",
    l: "· line 18",
    r: [
      { n: 15, t: "npm install", on: false },
      { n: 16, t: "", on: false },
      { n: 17, t: "# create local tables", on: false },
      { n: 18, t: "npm run db:migrate", on: true },
      { n: 19, t: "npm test", on: false },
      { n: 20, t: "", on: false },
    ],
  },
  {
    f: "onboarding.pdf",
    l: "· page 4",
    r: [
      { n: 1, t: "Testing", on: false },
      { n: 2, t: "Copy .env.local.example", on: false },
      { n: 3, t: "Add your local DB password", on: false },
      { n: 4, t: "Run npm test before pushing", on: true },
      { n: 5, t: "All checks must pass", on: false },
      { n: 6, t: "", on: false },
    ],
  },
];

export default function HomePage() {
  const [activeSnippet, setActiveSnippet] = useState(0);
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { isSignedIn, isLoaded } = useUser();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const elements = containerRef.current.querySelectorAll(".mk");
    elements.forEach((el) => el.classList.add("animate-ready"));

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.5 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const currentSnippet = SNIPPETS[activeSnippet];

  return (
    <div className="landing-root" ref={containerRef}>
      {/* Header */}
      <header>
        <div className="wrap bar">
          <Link className="logo" href="#top">
            <i>✎</i>DocuGround
          </Link>

          <nav className="main-nav" aria-label="Main">
            <a href="#demo">Demo</a>
            <a href="#why">Why us</a>
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="acts">
            <button
              className="tog"
              id="theme"
              onClick={toggleTheme}
              aria-label="Toggle light or dark theme"
              title={mounted ? `Current theme: ${resolvedTheme}. Click to toggle.` : "Toggle theme"}
            >
              {mounted && resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-500 transition-transform hover:rotate-45" />
              ) : (
                <Moon className="h-4 w-4 transition-transform hover:-rotate-12" />
              )}
            </button>

            {isLoaded && isSignedIn ? (
              <>
                <Link href="/dashboard" className="btn sm pri">
                  Dashboard &rarr;
                </Link>
                <div className="user-wrap">
                  <UserButton />
                </div>
              </>
            ) : (
              <>
                <SignInButton mode="modal">
                  <button className="btn sm">Sign in</button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button className="btn sm pri">Get started free</button>
                </SignUpButton>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="hero">
          <div className="wrap hgrid">
            <div>
              <h1>
                Ask your docs.
                <span className="l2">
                  Get answers with{" "}
                  <span className="mk" style={{ "--d": ".5s" } as React.CSSProperties}>
                    proof.
                    <svg className="circ" viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true">
                      <path pathLength="1" d="M20 44C8 20 60 6 110 8c60 2 92 14 86 36-6 24-70 32-120 28C34 68 4 56 12 30" />
                    </svg>
                  </span>
                </span>
              </h1>

              <p className="lede">
                Upload your team’s PDFs and READMEs. Ask in plain English. Every answer links to the{" "}
                <span className="hl">exact page</span> it came from.
              </p>

              <div className="cta">
                {isLoaded && isSignedIn ? (
                  <Link href="/dashboard" className="btn pri">
                    Go to Dashboard &rarr;
                  </Link>
                ) : (
                  <>
                    <SignUpButton mode="modal">
                      <button className="btn pri">Try it free</button>
                    </SignUpButton>
                    <SignInButton mode="modal">
                      <button className="btn">Sign in</button>
                    </SignInButton>
                  </>
                )}
                <a className="btn" href="#demo">See it work</a>
              </div>

              <div className="proof">
                <span>Exact source links</span>
                <span>Never makes things up</span>
                <span>Private to your team</span>
              </div>
            </div>

            {/* Interactive Demo */}
            <div className="demo" id="demo">
              <div className="hand note">← it’s right here!</div>
              <div className="sheet">
                <div className="tab">
                  <b id="fname">{currentSnippet.f}</b>
                  <span id="floc">{currentSnippet.l}</span>
                </div>
                <div className="code" id="code" aria-live="polite">
                  {currentSnippet.r.map((row, idx) => (
                    <div key={idx} className={`line-row ${row.on ? "on" : ""}`}>
                      <em>{row.n}</em>
                      <span>{row.t || "\u00a0"}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="chat">
                <div className="q">How do I set up the database and run tests?</div>
                <div className="a">
                  Run <code style={{ background: "none", border: 0, padding: 0, color: "var(--hl)" }}>npm install</code>, then{" "}
                  <code style={{ background: "none", border: 0, padding: 0, color: "var(--hl)" }}>npm run db:migrate</code>, then{" "}
                  <code style={{ background: "none", border: 0, padding: 0, color: "var(--hl)" }}>npm test</code>.
                </div>
                <div className="chips">
                  <button
                    className="chip"
                    data-s="0"
                    aria-pressed={activeSnippet === 0}
                    onClick={() => setActiveSnippet(0)}
                  >
                    README.md · line 18
                  </button>
                  <button
                    className="chip"
                    data-s="1"
                    aria-pressed={activeSnippet === 1}
                    onClick={() => setActiveSnippet(1)}
                  >
                    onboarding.pdf · p.4
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Why us Section */}
        <section className="sec" id="why">
          <div className="wrap">
            <div className="head">
              <h2>Why not Ctrl+F or ChatGPT?</h2>
            </div>
            <div className="rows">
              <div className="row">
                <div className="who hand">
                  <span className="mk">
                    Ctrl+F
                    <svg className="strk" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
                      <path pathLength="1" d="M2 6C25 2 60 9 98 3" />
                    </svg>
                  </span>
                </div>
                <p>
                  You need the exact word. Search “login”, the doc says “sign in”, and you get{" "}
                  <span className="mk">
                    zero hits.
                    <svg className="und" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                      <path pathLength="1" d="M2 8C40 2 80 11 120 5S180 8 198 4" />
                    </svg>
                  </span>
                </p>
                <div className="vd">finds words, not answers</div>
              </div>

              <div className="row">
                <div className="who hand">
                  <span className="mk">
                    ChatGPT
                    <svg className="strk" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
                      <path pathLength="1" d="M2 4C30 8 60 2 98 6" />
                    </svg>
                  </span>
                </div>
                <p>
                  It doesn’t know your project, so it{" "}
                  <span className="mk">
                    invents
                    <svg className="und" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                      <path pathLength="1" d="M2 8C40 2 80 11 120 5S180 8 198 4" />
                    </svg>
                  </span>{" "}
                  commands that sound real. Then you debug something that doesn’t exist.
                </p>
                <div className="vd">sounds sure, is wrong</div>
              </div>

              <div className="row win">
                <div className="who">DocuGround</div>
                <p>
                  Answers only from <span className="hl">your files</span>. Not in there? It says so, and shows you where it looked.
                </p>
                <div className="vd">proof, every time</div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works Section */}
        <section className="sec" id="how">
          <div className="wrap">
            <div className="head">
              <h2>
                Up and asking in{" "}
                <span className="mk">
                  two minutes.
                  <svg className="und2" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                    <path pathLength="1" d="M2 8C40 2 80 11 120 5S180 8 198 4" />
                  </svg>
                </span>
              </h2>
            </div>
            <div className="steps">
              <div className="step">
                <div className="n">1</div>
                <h3>Drop in your files</h3>
                <p>PDFs, READMEs, architecture notes, API docs.</p>
              </div>
              <div className="step">
                <div className="n">2</div>
                <h3>Ask like you’d ask a teammate</h3>
                <p>No special syntax. Just type it.</p>
                <div className="say">where is the token stored?</div>
              </div>
              <div className="step">
                <div className="n">3</div>
                <h3>Click the source</h3>
                <p>A short answer, plus a link to the exact page and paragraph.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="sec" id="features">
          <div className="wrap">
            <div className="head">
              <h2>
                Small tool. <span className="hl">Zero guessing.</span>
              </h2>
            </div>
            <div className="fgrid">
              <div className="f">
                <span className="ck">✓</span>
                <h3>A source on every answer</h3>
                <p>One click to the exact page.</p>
              </div>
              <div className="f">
                <span className="ck">✓</span>
                <h3>No made-up steps</h3>
                <p>Not in your files? It tells you.</p>
              </div>
              <div className="f">
                <span className="ck">✓</span>
                <h3>Workspaces</h3>
                <p>Frontend, Backend, anything. Kept apart.</p>
              </div>
              <div className="f">
                <span className="ck">✓</span>
                <h3>Team roles</h3>
                <p>Choose who uploads, invites, or just reads.</p>
              </div>
              <div className="f">
                <span className="ck">✓</span>
                <h3>Finds meaning, not keywords</h3>
                <p>“Login” still finds “sign in”.</p>
              </div>
              <div className="f">
                <span className="ck">✓</span>
                <h3>Private by default</h3>
                <p>Your docs never train public AI.</p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="sec" id="faq">
          <div className="wrap faq">
            <div className="head">
              <h2>
                Questions,{" "}
                <span className="mk">
                  answered.
                  <svg className="und" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                    <path pathLength="1" d="M2 8C40 2 80 11 120 5S180 8 198 4" />
                  </svg>
                </span>
              </h2>
            </div>
            <details>
              <summary>How do I know an answer is right?</summary>
              <p>Every answer shows the file name and the page or line it came from. Click it and check for yourself.</p>
            </details>
            <details>
              <summary>Which files can I upload?</summary>
              <p>PDF, Markdown (<code>.md</code>) and plain text (<code>.txt</code>).</p>
            </details>
            <details>
              <summary>What if the answer isn’t in my files?</summary>
              <p>You’ll see “I couldn’t find this in your documents.” It never invents commands, settings or steps.</p>
            </details>
            <details>
              <summary>Is my documentation private?</summary>
              <p>Yes. Your workspace is isolated to your team and is never shared or used to train public AI models.</p>
            </details>
          </div>
        </section>

        {/* Final CTA Section */}
        <section className="final">
          <div className="wrap">
            <h2>
              Stop hunting.{" "}
              <span className="mk">
                Start asking.
                <svg className="und" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                  <path pathLength="1" d="M2 8C40 2 80 11 120 5S180 8 198 4" />
                </svg>
              </span>
            </h2>
            <p>Give your team instant answers, backed by links to your own files.</p>
            <div className="cta">
              {isLoaded && isSignedIn ? (
                <>
                  <Link href="/dashboard" className="btn pri">
                    Go to Dashboard &rarr;
                  </Link>
                  <a className="btn" href="#demo">See live demo</a>
                </>
              ) : (
                <>
                  <SignUpButton mode="modal">
                    <button className="btn pri">Get started free</button>
                  </SignUpButton>
                  <SignInButton mode="modal">
                    <button className="btn">Sign in</button>
                  </SignInButton>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer>
        <div className="wrap">
          <div>© 2026 DocuGround AI</div>
          <nav aria-label="Footer">
            <a href="#">API status</a>
            <a href="#features">Features</a>
            <a href="#faq">Privacy &amp; security</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
