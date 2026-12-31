import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  Flame,
  History,
  LogOut,
  RotateCcw,
  Settings2,
  Target,
  Trophy,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { allItems, buildQueue, fallbackQueue, tenseOptions, verbBank } from "./lib/questions";
import { isAcceptedAnswer } from "./lib/normalize";
import {
  loadUserProgress,
  loadUserProgressRemote,
  markAttempt,
  saveUserProgress,
} from "./lib/progress";
import { getLearningStats } from "./lib/stats";
import { loadActiveUser, logout, upsertUserRemote } from "./lib/users";
import { ApiError } from "./lib/api";
import type { BreakdownStat } from "./lib/stats";
import type { AttemptRecord, Mode, PracticeItem, ProgressState, UserProfile } from "./types";

const modeLabels: Record<Mode, string> = {
  daily: "Daily Sprint",
  irregular: "Irregular",
  tense: "Tense Focus",
  weakness: "Weakness",
};

const genderLabels: Record<string, string> = {
  m_s: "masculine singular",
  f_s: "feminine singular",
  m_p: "masculine plural",
  f_p: "feminine plural",
};

const DAILY_TENSES_KEY = "italian-verb-sprint-daily-tenses";

type View = "practice" | "stats";
type SyncStatus = "loading" | "ready" | "offline" | "expired";

function App() {
  const [user, setUser] = useState<UserProfile | null>(() => loadActiveUser());
  const [progress, setProgress] = useState<ProgressState>(() =>
    user ? loadUserProgress(user.name) : loadUserProgress("guest"),
  );
  const [view, setView] = useState<View>("practice");
  const [mode, setMode] = useState<Mode>("daily");
  const [tense, setTense] = useState(tenseOptions[0] ?? "presente");
  const [showOptions, setShowOptions] = useState(false);
  const [dailyTenses, setDailyTenses] = useState<string[]>(() => loadDailyTenses());
  const [queue, setQueue] = useState<PracticeItem[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [lastCorrect, setLastCorrect] = useState("");
  const [roundCorrect, setRoundCorrect] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading");
  const activeName = useRef(user?.name);
  activeName.current = user?.name;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void handleLogin("", "", false).catch(() => {
      location.replace(`https://api.miguelnogales.com/auth/login?next=${encodeURIComponent(location.href)}`);
    });
  }, []);

  const current = queue[index];
  const completed = index >= queue.length;

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const name = user.name;
    const sync = async () => {
      if (document.visibilityState === "hidden") return;
      setSyncStatus("loading");
      try {
        await loadUserProgressRemote(name);
        if (!cancelled && activeName.current === name) {
          setProgress(loadUserProgress(name));
          setSyncStatus("ready");
        }
      } catch (error) {
        if (!cancelled) setSyncStatus(error instanceof ApiError && error.status === 401 ? "expired" : "offline");
      }
    };
    const refresh = () => {
      if (cancelled) return;
      const active = loadActiveUser();
      if (active?.name !== name) {
        setUser(active);
        setProgress(loadUserProgress(active?.name ?? "guest"));
      } else setProgress(loadUserProgress(name));
    };
    void sync();
    const timer = window.setInterval(sync, 15000);
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("italian-progress", sync);
    window.addEventListener("storage", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("italian-progress", sync);
      window.removeEventListener("storage", refresh);
    };
  }, [user]);

  useEffect(() => {
    localStorage.setItem(DAILY_TENSES_KEY, JSON.stringify(dailyTenses));
    if (user) startRound(mode, tense, dailyTenses);
  }, [mode, tense, user, dailyTenses]);

  async function handleLogin(name: string, password: string, register: boolean) {
    const selected = await upsertUserRemote(name, password, register);
    setProgress(loadUserProgress(selected.name));
    setUser(selected);
    setView("practice");
    setSyncStatus("loading");
  }

  function handleLogout() {
    logout();
    setUser(null);
    setView("practice");
    setProgress(loadUserProgress("guest"));
  }

  function startRound(nextMode = mode, nextTense = tense, nextDailyTenses = dailyTenses) {
    const nextQueue = buildQueue(nextMode, progress, nextTense, nextDailyTenses);
    setQueue(nextQueue.length ? nextQueue : fallbackQueue(nextMode, nextTense, nextDailyTenses));
    setIndex(0);
    setRoundCorrect(0);
    setAnswer("");
    setFeedback(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (feedback) {
      nextQuestion();
      return;
    }
    if (!current || !answer.trim()) return;

    const wasCorrect = isAcceptedAnswer(answer, current.accepted);
    setLastCorrect(current.accepted[0]);
    setFeedback(wasCorrect ? "correct" : "wrong");
    if (wasCorrect) setRoundCorrect((value) => value + 1);
    if (user) {
      const next = markAttempt(loadUserProgress(user.name), current, wasCorrect, { answer, mode });
      saveUserProgress(user.name, next);
      setProgress(next);
      window.dispatchEvent(new Event("italian-progress"));
    }

    if (!wasCorrect) {
      setQueue((items) => {
        const retryAt = Math.min(items.length, index + 3);
        const copy = [...items];
        copy.splice(retryAt, 0, current);
        return copy;
      });
    }
  }

  function nextQuestion() {
    setIndex((value) => value + 1);
    setAnswer("");
    setFeedback(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function toggleDailyTense(option: string) {
    setDailyTenses((selected) => {
      if (!selected.includes(option)) return [...selected, option];
      return selected.length > 1 ? selected.filter((item) => item !== option) : selected;
    });
  }

  function selectAllDailyTenses() {
    setDailyTenses(tenseOptions);
  }

  // Shared sign-in is handled by the gateway. Never flash a second login
  // form or an empty completed round while the first queue is being built.
  if (!user || !queue.length) {
    return (
      <main className="app-viewport">
        <div className="login-shell mx-auto flex max-w-md flex-col justify-center">
          <header role="status">Preparing your sprint…</header>
        </div>
      </main>
    );
  }

  const roundProgress = queue.length ? Math.min(100, (index / queue.length) * 100) : 0;
  const bankCount = verbBank.length;
  const formCount = allItems.length;

  return (
    <main className="app-viewport text-slate-950">
      <div className="app-shell mx-auto flex w-full max-w-md flex-col gap-3">
        <header className="app-header flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Italian Verb Sprint</p>
            <h1 className="truncate text-2xl font-black">Ciao, {user.name}</h1>
            <p className="mt-1 text-xs font-bold text-slate-500" role="status">
              {syncStatus === "loading" ? "Syncing…" : syncStatus === "ready" ? "Synced across devices" : syncStatus === "expired" ? "Sign in again to sync · progress saved here" : "Offline · progress saved on this device"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-full bg-white px-3 py-2 text-sm font-bold shadow-sm">
              <Flame className="h-4 w-4 text-red-500" />
              {progress.currentStreak}
            </div>
            <button
              aria-label="Log out"
              onClick={handleLogout}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="view-tabs grid grid-cols-2 gap-2">
          <button
            onClick={() => setView("practice")}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-bold transition ${
              view === "practice"
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-slate-200 bg-white text-slate-700 shadow-sm"
            }`}
          >
            <Target className="h-4 w-4" />
            Practice
          </button>
          <button
            onClick={() => setView("stats")}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-bold transition ${
              view === "stats"
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-slate-200 bg-white text-slate-700 shadow-sm"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Stats
          </button>
        </div>

        {view === "stats" ? (
          <StatsPanel formCount={formCount} progress={progress} />
        ) : (
          <>
            <section className="mode-controls grid grid-cols-4 gap-2">
              {(["daily", "irregular", "tense", "weakness"] as Mode[]).map((option) => (
                <button
                  key={option}
                  onClick={() => setMode(option)}
                  className={`mode-button min-h-11 rounded-lg border px-2 text-sm font-bold leading-tight transition ${
                    mode === option
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 shadow-sm"
                  }`}
                >
                  {modeLabels[option]}
                </button>
              ))}
            </section>

            {mode === "daily" && (
              <section className="daily-settings relative rounded-lg border border-slate-200 bg-white px-3 py-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setShowOptions((value) => !value)}
                  aria-expanded={showOptions}
                  className="flex min-h-10 w-full items-center justify-between gap-3 text-left text-sm font-black text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <Settings2 className="h-4 w-4 text-teal-700" />
                    Daily tenses
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {dailyTenses.length}/{tenseOptions.length}
                  </span>
                </button>

                {showOptions && (
                  <div className="daily-options-panel space-y-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={selectAllDailyTenses}
                        className="min-h-10 flex-1 rounded-lg bg-teal-700 px-3 text-sm font-black text-white"
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOptions(false)}
                        className="min-h-10 flex-1 rounded-lg bg-slate-950 px-3 text-sm font-black text-white"
                      >
                        Done
                      </button>
                    </div>
                    <div className="daily-options-grid grid grid-cols-2 gap-2">
                      {tenseOptions.map((option) => {
                        const checked = dailyTenses.includes(option);
                        return (
                          <label
                            key={option}
                            className="flex min-h-11 items-center gap-3 rounded-lg bg-slate-100 px-3 text-sm font-bold text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDailyTense(option)}
                              className="h-4 w-4 accent-teal-700"
                            />
                            <span>{option}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}

            {mode === "tense" && (
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold shadow-sm">
                <Target className="h-4 w-4 text-teal-700" />
                <select
                  value={tense}
                  onChange={(event) => setTense(event.target.value)}
                  className="min-h-10 flex-1 bg-transparent outline-none"
                >
                  {tenseOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="progress-track h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-red-500 transition-all" style={{ width: `${roundProgress}%` }} />
            </div>

            <section className="practice-card flex min-h-0 flex-1 flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
              {completed ? (
                <div className="flex flex-1 flex-col justify-center gap-5 text-center">
                  <div>
                    <p className="text-sm font-bold uppercase tracking-[0.16em] text-teal-700">Round complete</p>
                    <h2 className="mt-2 text-4xl font-black">{queue.length} forms</h2>
                    <p className="mt-2 text-slate-600">
                      Best streak {progress.bestStreak} days. Your weaker forms are now queued sooner.
                    </p>
                  </div>
                  <button
                    onClick={() => startRound()}
                    className="flex min-h-14 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-lg font-black text-white"
                  >
                    <RotateCcw className="h-5 w-5" />
                    New round
                  </button>
                </div>
              ) : (
                current && (
                  <div className="question-layout flex min-h-0 flex-1 flex-col gap-3">
                    <div className="flex items-center justify-between text-sm font-bold text-slate-500">
                      <span>
                        {index + 1}/{queue.length}
                      </span>
                      <span>{current.irregular ? "irregular" : "regular"}</span>
                    </div>

                    <div className="question-copy flex min-h-0 flex-1 flex-col justify-center gap-4 text-center">
                      <p className="text-sm font-bold uppercase tracking-[0.16em] text-teal-700">{current.tense}</p>
                      <div>
                        <h2 className="verb-title text-4xl font-black leading-none">{current.lemma}</h2>
                        <p className="mt-1 text-sm text-slate-600">{current.english}</p>
                      </div>
                      <div className="conjugation-prompt mx-auto w-full max-w-sm rounded-lg bg-slate-100 p-3">
                        <p className="text-sm font-bold text-slate-500">Conjugate for</p>
                        <p className="mt-0.5 text-xl font-black">{current.person}</p>
                        {current.genderNumber && (
                          <p className="mt-1 text-sm font-bold text-red-600">{genderLabels[current.genderNumber]}</p>
                        )}
                      </div>
                    </div>

                    <form onSubmit={submit} className="answer-form mt-auto space-y-2">
                      <input
                        ref={inputRef}
                        value={answer}
                        onChange={(event) => setAnswer(event.target.value)}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="Answer"
                        className="answer-input min-h-12 w-full rounded-lg border-2 border-slate-200 px-4 text-xl font-black outline-none transition focus:border-teal-700"
                      />

                      {feedback && (
                        <div
                          className={`rounded-lg p-3 text-sm font-bold ${
                            feedback === "correct" ? "bg-teal-50 text-teal-800" : "bg-red-50 text-red-700"
                          }`}
                        >
                          {feedback === "correct" ? "Correct." : `Answer: ${lastCorrect}`}
                        </div>
                      )}

                      {feedback ? (
                        <button
                          type="button"
                          onClick={nextQuestion}
                          className="answer-button flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 text-base font-black text-white"
                        >
                          Next
                          <ArrowRight className="h-5 w-5" />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          className="answer-button flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-base font-black text-white disabled:opacity-50"
                          disabled={!answer.trim()}
                        >
                          Check
                          <Check className="h-5 w-5" />
                        </button>
                      )}
                    </form>
                  </div>
                )
              )}
            </section>

            <footer className="app-footer grid grid-cols-3 gap-2 text-center text-[0.7rem] font-bold text-slate-600">
              <div className="rounded-lg bg-white px-2 py-1.5 shadow-sm">
                <p className="text-base leading-tight text-slate-950">{bankCount}</p>
                verbs
              </div>
              <div className="rounded-lg bg-white px-2 py-1.5 shadow-sm">
                <p className="text-base leading-tight text-slate-950">{formCount}</p>
                forms
              </div>
              <div className="rounded-lg bg-white px-2 py-1.5 shadow-sm">
                <p className="flex items-center justify-center gap-1 text-base leading-tight text-slate-950">
                  <Check className="h-4 w-4 text-teal-700" />
                  {roundCorrect}
                </p>
                correct
              </div>
            </footer>
          </>
        )}
      </div>
    </main>
  );
}

function StatsPanel({
  formCount,
  progress,
}: {
  formCount: number;
  progress: ProgressState;
}) {
  const stats = useMemo(() => getLearningStats(progress), [progress]);
  const weakest = allItems
    .filter((item) => progress.forms[item.id]?.attempts > 0)
    .map((item) => ({ item, form: progress.forms[item.id] }))
    .sort((a, b) => a.form.mastery - b.form.mastery || b.form.attempts - a.form.attempts)
    .slice(0, 4);

  const mostMissedVerb = stats.verbs.find((item) => item.failures > 0);
  const mostMissedTense = stats.tenses.find((item) => item.failures > 0);
  const mostMissedPerson = stats.persons.find((item) => item.failures > 0);
  const irregular = stats.regularity.find((item) => item.key === "irregular");
  const regular = stats.regularity.find((item) => item.key === "regular");

  return (
    <section className="stats-panel min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
      <div className="stats-summary rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-teal-700">Stats</p>
            <h2 className="mt-1 text-3xl font-black">{stats.accuracy}% accuracy</h2>
          </div>
          <Trophy className="h-8 w-8 text-red-500" />
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-teal-700" style={{ width: `${stats.coverage}%` }} />
        </div>
        <p className="mt-2 text-sm font-bold text-slate-600">
          {stats.practicedForms}/{formCount} forms practiced
        </p>
      </div>

      <div className="stats-grid grid grid-cols-3 gap-2 text-center text-xs font-bold text-slate-600">
        <StatCard label="Attempts" value={stats.attempts} />
        <StatCard label="Correct" value={stats.correct} />
        <StatCard label="Misses" value={stats.failures} accent />
        <StatCard label="Due now" value={stats.dueForms} />
        <StatCard label="Mastered" value={stats.masteredForms} />
        <StatCard label="Best streak" value={progress.bestStreak} />
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2 px-1">
          <Activity className="h-4 w-4 text-red-500" />
          <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">Failure patterns</h3>
        </div>
        <div className="failure-patterns grid gap-2 sm:grid-cols-3">
          <PatternCard eyebrow="Verb failed most" stat={mostMissedVerb} />
          <PatternCard eyebrow="Tense failed most" stat={mostMissedTense} />
          <PatternCard eyebrow="Person failed most" stat={mostMissedPerson} />
        </div>
      </div>

      <div className="breakdown-grid grid gap-3 sm:grid-cols-2">
        <BreakdownList title="Most missed verbs" items={stats.verbs.filter((item) => item.failures > 0).slice(0, 5)} />
        <BreakdownList title="Tenses" items={stats.tenses.slice(0, 6)} />
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2 px-1">
          <History className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">Fresh signals</h3>
        </div>
        <div className="insight-grid grid gap-2 sm:grid-cols-3">
          <InsightCard
            label="Last 20"
            value={stats.recentAccuracy === null ? "—" : `${stats.recentAccuracy}%`}
            detail={formatTrend(stats.recentDelta)}
          />
          <InsightCard
            label="Recovered"
            value={stats.recoveredForms.toString()}
            detail="missed forms now correct"
          />
          <InsightCard
            label="Repeated miss"
            value={stats.commonWrongAnswer?.answer ?? "—"}
            detail={stats.commonWrongAnswer ? `${stats.commonWrongAnswer.count} times` : "tracked from now on"}
          />
        </div>
      </div>

      {(irregular || regular) && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">Regular vs irregular</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <AccuracyComparison label="Regular" stat={regular} />
            <AccuracyComparison label="Irregular" stat={irregular} />
          </div>
        </div>
      )}

      <div className="needs-practice min-h-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">Needs practice</h3>
        {weakest.length > 0 ? (
          <div className="weakest-grid mt-2 grid grid-cols-2 gap-2">
            {weakest.map(({ item, form }) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-100 p-3">
                <div className="min-w-0">
                  <p className="truncate font-black">{item.lemma}</p>
                  <p className="truncate text-sm font-bold text-slate-500">
                    {item.tense} · {item.person}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-black text-red-600">{form.mastery}%</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-lg bg-slate-100 p-3 text-sm font-bold text-slate-600">
            Practice a few forms and weak spots will appear here.
          </p>
        )}
      </div>

      {stats.recentMisses.length > 0 && <RecentMisses attempts={stats.recentMisses} />}
    </section>
  );
}

function StatCard({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="rounded-lg bg-white px-2 py-1.5 shadow-sm">
      <p className={`text-xl font-black leading-tight ${accent ? "text-red-600" : "text-slate-950"}`}>{value}</p>
      {label}
    </div>
  );
}

function PatternCard({ eyebrow, stat }: { eyebrow: string; stat?: BreakdownStat }) {
  return (
    <div className="rounded-lg border border-red-100 bg-red-50 p-3">
      <p className="text-[0.65rem] font-black uppercase leading-tight tracking-[0.12em] text-red-600">{eyebrow}</p>
      <p className="mt-2 truncate text-lg font-black text-slate-950">{stat?.label ?? "—"}</p>
      <p className="mt-0.5 text-xs font-bold text-slate-600">
        {stat ? `${stat.failures} ${stat.failures === 1 ? "miss" : "misses"} · ${stat.accuracy}% correct` : "No misses yet"}
      </p>
    </div>
  );
}

function BreakdownList({ title, items }: { title: string; items: BreakdownStat[] }) {
  const maxFailures = Math.max(1, ...items.map((item) => item.failures));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">{title}</h3>
      {items.length > 0 ? (
        <div className="mt-3 space-y-3">
          {items.map((item) => (
            <div key={item.key}>
              <div className="flex items-end justify-between gap-2 text-sm">
                <span className="truncate font-black text-slate-900">{item.label}</span>
                <span className="shrink-0 text-xs font-bold text-slate-500">
                  {item.failures} missed · {item.accuracy}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-red-500"
                  style={{ width: `${(item.failures / maxFailures) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm font-bold text-slate-500">Mistakes will appear here as you practice.</p>
      )}
    </div>
  );
}

function InsightCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-teal-100 bg-teal-50 p-3">
      <p className="text-[0.65rem] font-black uppercase tracking-[0.12em] text-teal-700">{label}</p>
      <p className="mt-1 truncate text-xl font-black text-slate-950">{value}</p>
      <p className="mt-0.5 text-xs font-bold leading-tight text-slate-600">{detail}</p>
    </div>
  );
}

function AccuracyComparison({ label, stat }: { label: string; stat?: BreakdownStat }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-sm font-black">
        <span>{label}</span>
        <span>{stat ? `${stat.accuracy}%` : "—"}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-teal-700" style={{ width: `${stat?.accuracy ?? 0}%` }} />
      </div>
      <p className="mt-1 text-xs font-bold text-slate-500">
        {stat ? `${stat.failures} misses from ${stat.attempts}` : "Not practiced yet"}
      </p>
    </div>
  );
}

function RecentMisses({ attempts }: { attempts: AttemptRecord[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">Recent misses</h3>
      <div className="mt-2 divide-y divide-slate-100">
        {attempts.map((attempt, index) => (
          <div key={`${attempt.attemptedAt}:${attempt.itemId}:${index}`} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate font-black">{attempt.lemma}</p>
              <p className="truncate text-xs font-bold text-slate-500">
                {attempt.tense} · {attempt.person} · {formatAttemptDate(attempt.attemptedAt)}
              </p>
            </div>
            <p className="max-w-[48%] shrink-0 truncate text-right text-sm font-bold">
              <span className="text-red-600 line-through">{attempt.answer || "blank"}</span>
              <span className="mx-1 text-slate-400">→</span>
              <span className="text-teal-700">{attempt.expected}</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatTrend(delta: number | null): string {
  if (delta === null) return "building a baseline";
  if (delta === 0) return "same as previous 20";
  return `${delta > 0 ? "+" : ""}${delta} points vs previous 20`;
}

function formatAttemptDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "recently";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function loadDailyTenses(): string[] {
  try {
    const raw = localStorage.getItem(DAILY_TENSES_KEY);
    if (!raw) return tenseOptions;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return tenseOptions;
    const valid = saved.filter((item): item is string => tenseOptions.includes(item));
    return valid.length ? valid : tenseOptions;
  } catch {
    return tenseOptions;
  }
}

export default App;
