/* eslint-disable react-hooks/rules-of-hooks -- useAction is a gameplay action handler, not a React Hook. */
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../homeNavbar";
import { apiRequest, cacheWallet, isSignedIn } from "../../services/api";
import BG from "../../assets/BG-mobile.jpg";
import OptionsGrid from "./optionGrid";
import QuestionCard from "./questionCard";
import ResultModal from "./resultModal";
import QuestionTimer from "./questionTimer";
import {
  playCorrectSound,
  playGameEndSound,
  playWrongSound,
  startBackgroundMusic,
  stopBackgroundMusic,
  unlockGameAudio,
} from "../../services/gameSounds";

export default function Quiz() {
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    levelId = params.get("level"),
    categoryId = params.get("category"),
    ageId = params.get("ageGroup"),
    learning = params.get("learning") === "1",
    programId = params.get("program"),
    topicId = params.get("topic");
  const [questions, setQuestions] = useState([]),
    [current, setCurrent] = useState(0),
    [answers, setAnswers] = useState([]),
    [selected, setSelected] = useState(null),
    [feedback, setFeedback] = useState(null),
    [magicReward, setMagicReward] = useState(0),
    [feedbackExplanation, setFeedbackExplanation] = useState(""),
    [checking, setChecking] = useState(false),
    [loading, setLoading] = useState(Boolean(levelId)),
    [submitting, setSubmitting] = useState(false),
    [error, setError] = useState(
      levelId ? "" : "Choose a level before starting the quiz.",
    ),
    [result, setResult] = useState(null),
    [nextLevelId, setNextLevelId] = useState(""),
    [status, setStatus] = useState(null),
    [actionRules, setActionRules] = useState([]),
    [actionBusy, setActionBusy] = useState(""),
    [actionError, setActionError] = useState(""),
    [hiddenIds, setHiddenIds] = useState([]),
    [revealedId, setRevealedId] = useState(null),
    [usedActions, setUsedActions] = useState([]);
  useEffect(() => {
    startBackgroundMusic();
    return stopBackgroundMusic;
  }, []);
  useEffect(() => {
    if (!levelId) return;
    if (!isSignedIn()) {
      setError("Sign in before starting a game.");
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [q, initial, actions] = await Promise.all([
          apiRequest(`/catalog/levels/${levelId}/questions`),
          apiRequest("/gameplay/status"),
          apiRequest("/gameplay/actions"),
        ]);
        let s = initial;
        if (q.gameplay) s = { ...s, lives_remaining: q.gameplay.livesRemaining, coins_count: q.gameplay.coinBalance, max_lives: q.gameplay.maxLives };
        if (q.gameplay?.refilled) { cacheWallet(s); window.dispatchEvent(new Event("cedugames:wallet-updated")); }
        if (
          Number(s.lives_remaining) <= 0 &&
          Number(s.coins_count) >= Number(s.refill_coin_cost)
        ) {
          const refill = await apiRequest("/gameplay/refill", {
            method: "POST",
          });
          s = {
            ...s,
            lives_remaining: refill.livesRemaining,
            coins_count: refill.coinBalance,
          };
          window.dispatchEvent(new Event("cedugames:wallet-updated"));
        }
        const shuffled = [...(q.questions || [])];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        setQuestions(shuffled);
        setActionRules((actions.actions || []).filter((a) => a.is_active));
        setStatus(s);
        if (Number(s.lives_remaining) <= 0)
          setError(
            `You need ${Number(s.refill_coin_cost).toLocaleString()} coins to restore your lives before playing.`,
          );
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [levelId]);
  useEffect(() => {
    if (!levelId || !isSignedIn()) return undefined;
    let live = true;
    const sync = () => {
      if (document.visibilityState === "hidden") return;
      apiRequest("/gameplay/actions")
        .then((data) => {
          if (live)
            setActionRules(
              (data.actions || []).filter((action) => action.is_active),
            );
        })
        .catch(() => undefined);
    };
    const timer = window.setInterval(sync, 60000);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      live = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [levelId]);
  const question = questions[current],
    rules = useMemo(
      () => Object.fromEntries(actionRules.map((r) => [r.event_key, r])),
      [actionRules],
    );
  useEffect(() => {
    if (!result || result.breakdown || !levelId) return;
    apiRequest("/gameplay/review", {
      method: "POST",
      body: JSON.stringify({ levelId, questionIds: questions.map((item) => item.id), answers }),
    })
      .then((review) =>
        setResult((currentResult) => ({
          ...currentResult,
          breakdown: (review.breakdown || []).map((item) => {
            const source = questions.find(
              (candidate) => candidate.id === item.questionId,
            );
            return { ...item, options: source?.options || [] };
          }),
        })),
      )
      .catch(() => undefined);
  }, [result, levelId, answers, questions]);
  const choose = async (option) => {
    if (selected || checking) return;
    unlockGameAudio();
    const nextAnswers = [
      ...answers.filter((a) => a.questionId !== question.id),
      { questionId: question.id, optionId: option.id },
    ];
    setSelected(option);
    setAnswers(nextAnswers);
    setChecking(true);
    setActionError("");
    try {
      const data = await apiRequest("/gameplay/check-answer", {
        method: "POST",
        body: JSON.stringify({
          levelId,
          questionId: question.id,
          optionId: option.id,
        }),
      });
      setFeedback(data.isCorrect);
      setMagicReward(Number(data.magicRewardCoins || 0));
      setFeedbackExplanation(data.explanation || "");
      if (data.magicRewarded) {
        setStatus((currentStatus) => ({ ...currentStatus, coins_count: data.coinBalance }));
        window.dispatchEvent(new Event("cedugames:wallet-updated"));
      }
      data.isCorrect ? playCorrectSound() : playWrongSound();
      window.setTimeout(() => {
        setFeedback(null);
        setMagicReward(0);
        setFeedbackExplanation("");
        setChecking(false);
        advance(nextAnswers);
      }, 1500);
    } catch (e) {
      if (/route not found/i.test(e.message)) {
        setFeedback("saved");
        window.setTimeout(() => {
          setFeedback(null);
          setChecking(false);
          advance(nextAnswers);
        }, 1500);
        return;
      }
      setSelected(null);
      setChecking(false);
      setActionError(e.message);
    }
  };
  const resetQuestion = () => {
    setSelected(null);
    setHiddenIds([]);
    setRevealedId(null);
    setActionError("");
  };
  const complete = async (finalAnswers) => {
    setSubmitting(true);
    try {
      const data = await apiRequest("/gameplay/attempts", {
        method: "POST",
        body: JSON.stringify({
          attemptId: crypto.randomUUID(),
          levelId,
          questionIds: questions.map((item) => item.id),
          answers: finalAnswers,
        }),
      });
      setResult(data);
      playGameEndSound(data.passed);
      setStatus({
        ...status,
        lives_remaining: data.livesRemaining,
        coins_count: data.coinBalance,
        max_lives: data.maxLives,
      });
      window.dispatchEvent(new Event("cedugames:wallet-updated"));
      if (data.passed && (categoryId || (learning && topicId))) {
        try {
          let levelData;
          if (learning) {
            levelData = await apiRequest(`/catalog/learning-items?programId=${programId}&parentId=${topicId}`);
          } else try {
            levelData = await apiRequest(
              `/gameplay/categories/${categoryId}/levels`,
            );
          } catch (e) {
            if (!/route not found/i.test(e.message)) throw e;
            levelData = await apiRequest(
              `/catalog/categories/${categoryId}/levels`,
            );
          }
          const ordered = levelData.levels || levelData.items || [],
            index = ordered.findIndex((level) => level.id === levelId);
          setNextLevelId(ordered[index + 1]?.id || "");
        } catch {
          setNextLevelId("");
        }
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };
  const advance = async (finalAnswers) => {
    if (current < questions.length - 1) {
      setCurrent((v) => v + 1);
      resetQuestion();
    } else await complete(finalAnswers);
  };
  const handleTimeout = () => {
    if (selected || checking || submitting) return;
    setChecking(true);
    setFeedback(false);
    playWrongSound();
    const finalAnswers = answers.filter((a) => a.questionId !== question.id);
    window.setTimeout(() => {
      setFeedback(null);
      setChecking(false);
      advance(finalAnswers);
    }, 1500);
  };
  const next = () => selected && !checking && advance(answers);
  const useAction = async (eventKey) => {
    if (actionBusy || !question) return;
    setActionBusy(eventKey);
    setActionError("");
    try {
      const data = await apiRequest("/gameplay/actions", {
        method: "POST",
        body: JSON.stringify({
          actionId: crypto.randomUUID(),
          eventKey,
          levelId,
          questionId: question.id,
        }),
      });
      setStatus((s) => ({ ...s, coins_count: data.coinBalance }));
      setUsedActions((list) => [...list, `${question.id}:${eventKey}`]);
      window.dispatchEvent(new Event("cedugames:wallet-updated"));
      if (data.removedOptionId)
        setHiddenIds((ids) => [...ids, data.removedOptionId]);
      if (data.correctOptionId) setRevealedId(data.correctOptionId);
      if (eventKey === "question_skipped")
        await advance(answers.filter((a) => a.questionId !== question.id));
    } catch (e) {
      setActionError(e.message);
    } finally {
      setActionBusy("");
    }
  };
  const retry = () => {
    setCurrent(0);
    setAnswers([]);
    setResult(null);
    setFeedback(null);
    setMagicReward(0);
    setUsedActions([]);
    resetQuestion();
    setError("");
  };
  const playNext = () => {
    if (!nextLevelId) return;
    setQuestions([]);
    setCurrent(0);
    setAnswers([]);
    setSelected(null);
    setFeedback(null);
    setResult(null);
    setNextLevelId("");
    setUsedActions([]);
    setError("");
    setLoading(true);
    navigate(
      learning
        ? `/quiz?level=${nextLevelId}&learning=1&program=${programId || ""}&topic=${topicId || ""}`
        : `/quiz?ageGroup=${ageId || ""}&category=${categoryId || ""}&level=${nextLevelId}`,
    );
  };
  const used = (key) => usedActions.includes(`${question?.id}:${key}`),
    visibleOptions = (question?.options || []).filter(
      (o) => !hiddenIds.includes(o.id),
    );
  return (
    <div
      className="flex min-h-screen w-full flex-col overflow-x-hidden text-white"
      style={{
        backgroundImage: `url(${BG})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <Navbar />
      <main className="w-full flex-1 px-3 pb-8 sm:px-6">
        {question && !result && !loading && !error && (
          <QuestionTimer
            key={question.id}
            seconds={question.timeLimit || 30}
            paused={
              Boolean(selected) || checking || submitting || feedback !== null
            }
            onTimeout={handleTimeout}
          />
        )}
        {loading ? (
          <State message="Loading your questions…" />
        ) : error ? (
          <State
            message={error}
            error
            action={
              Number(status?.lives_remaining) === 0
                ? () => navigate("/shop")
                : null
            }
          />
        ) : result ? (
          <Completion
            result={result}
            nextLevelId={nextLevelId}
            onNext={playNext}
            onRetry={retry}
            onHome={() => navigate(learning ? `/learn?program=${programId || ""}&parent=${topicId || ""}&type=level` : `/play?ageGroup=${ageId || ""}&category=${categoryId || ""}`)}
            onShop={() => navigate("/shop")}
          />
        ) : !question ? (
          <State message="No published questions are available for this level yet." />
        ) : (
          <>
            <div className="mx-auto mt-4 flex max-w-3xl items-center justify-between text-sm font-bold">
              <span>
                Question {current + 1} of {questions.length}
              </span>
              <span>
                {Array.from(
                  { length: Number(status?.max_lives || 3) },
                  (_, i) => (
                    <span
                      key={i}
                      className={
                        i < Number(status?.lives_remaining || 0)
                          ? "text-red-500"
                          : "text-white/60"
                      }
                    >
                      {i < Number(status?.lives_remaining || 0) ? "♥" : "♡"}
                    </span>
                  ),
                )}
              </span>
            </div>
            <QuestionCard question={question} />
            <OptionsGrid
              options={visibleOptions}
              onSelect={choose}
              selectedOption={selected}
              revealedOptionId={revealedId}
            />
            {!question.isMagic && <div className="mx-auto mt-4 flex max-w-3xl flex-wrap gap-2">
              {rules.wrong_option_removed && (
                <ActionButton
                  label="Remove wrong option"
                  rule={rules.wrong_option_removed}
                  busy={actionBusy === "wrong_option_removed"}
                  disabled={used("wrong_option_removed") || Boolean(selected)}
                  onClick={() => useAction("wrong_option_removed")}
                />
              )}{" "}
              {rules.answer_revealed && (
                <ActionButton
                  label="Reveal answer"
                  rule={rules.answer_revealed}
                  busy={actionBusy === "answer_revealed"}
                  disabled={used("answer_revealed") || Boolean(selected)}
                  onClick={() => useAction("answer_revealed")}
                />
              )}{" "}
              {rules.question_skipped && (
                <ActionButton
                  label="Skip question"
                  rule={rules.question_skipped}
                  busy={actionBusy === "question_skipped"}
                  disabled={Boolean(selected)}
                  onClick={() => useAction("question_skipped")}
                />
              )}
            </div>}
            {question.isMagic && <p className="mx-auto mt-4 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-800">{question.magicRewardClaimed ? "You have already claimed this question’s reward." : "Your first answer must be correct to claim this reward."} Help options are unavailable.</p>}
            {actionError && (
              <p className="mx-auto mt-3 max-w-3xl rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">
                {actionError}
              </p>
            )}
            {selected && (
              <div className="mx-auto mt-5 flex max-w-3xl justify-end">
                <button
                  disabled={submitting}
                  onClick={next}
                  className="rounded-xl bg-purple-600 px-6 py-3 font-bold shadow-lg disabled:opacity-60"
                >
                  {submitting
                    ? "Checking score…"
                    : current === questions.length - 1
                      ? "Finish level"
                      : "Next question →"}
                </button>
              </div>
            )}
          </>
        )}
      </main>
      {feedback !== null && (
        <ResultModal isCorrect={feedback} explanation={feedbackExplanation} magicReward={magicReward} />
      )}
    </div>
  );
}
function ActionButton({ label, rule, busy, disabled, onClick }) {
  return (
    <button
      type="button"
      disabled={busy || disabled}
      onClick={onClick}
      className="rounded-full border border-purple-200 bg-white px-4 py-2 text-sm font-bold text-purple-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-45"
    >
      {busy
        ? "Processing…"
        : `${label} · ${Number(rule.amount).toLocaleString()} coins`}
    </button>
  );
}
function State({ message, error = false, action }) {
  return (
    <div
      className={`mx-auto mt-20 max-w-xl rounded-2xl p-8 text-center font-semibold shadow-lg ${error ? "bg-red-50 text-red-700" : "bg-white text-gray-600"}`}
    >
      <p>{message}</p>
      {action && (
        <button
          onClick={action}
          className="mt-5 rounded-xl bg-purple-600 px-5 py-2 text-white"
        >
          Purchase coins
        </button>
      )}
    </div>
  );
}
function Completion({ result, nextLevelId, onNext, onRetry, onHome, onShop }) {
  return (
    <div className="mx-auto mt-12 max-w-xl rounded-3xl bg-white p-7 text-center text-slate-800 shadow-2xl">
      <div className="text-5xl">{result.passed ? "🎉" : "💜"}</div>
      <h1 className="mt-3 text-2xl font-black">
        {result.passed ? "Level passed!" : "Keep trying!"}
      </h1>
      <p className="mt-2 text-4xl font-black text-purple-600">
        {result.scorePercent}%
      </p>
      <p className="text-sm text-slate-500">
        {result.correctAnswers} of {result.totalQuestions} correct · Pass mark{" "}
        {result.passingScorePercent}%
      </p>
      {result.breakdown?.length > 0 && (
        <section className="mt-7 text-left">
          <h2 className="text-lg font-black">Review your answers</h2>
          <div className="mt-3 space-y-3">
            {result.breakdown.map((item, index) => (
              <article
                key={item.questionId}
                className={`rounded-2xl border p-4 ${item.isCorrect ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}
              >
                <div className="flex items-start gap-1 font-bold">
                  <span className="shrink-0">{index + 1}.</span>
                  <div className="rich-content min-w-0" dangerouslySetInnerHTML={{ __html: item.questionText || "Question" }} />
                </div>
                <p
                  className={`mt-1 text-sm font-bold ${item.isCorrect ? "text-emerald-700" : "text-red-700"}`}
                >
                  {item.isCorrect ? "Correct" : "Not quite"}
                </p>
                <div className="mt-3 space-y-2">
                  {(item.options || []).map((option, optionIndex) => {
                    const isSelected = option.id === item.selectedOptionId;
                    const isCorrect = option.id === item.correctOptionId;
                    return (
                      <div
                        key={option.id}
                        className={`rounded-xl border px-3 py-2 text-sm ${isCorrect ? "border-emerald-400 bg-emerald-100 text-emerald-900" : isSelected ? "border-red-300 bg-red-100 text-red-900" : "border-slate-200 bg-white text-slate-700"}`}
                      >
                        <span className="font-bold">{String.fromCharCode(65 + optionIndex)}. </span>
                        <span dangerouslySetInnerHTML={{ __html: option.text || "Option" }} />
                        {isCorrect && <span className="ml-2 font-bold">Correct answer</span>}
                        {isSelected && !isCorrect && <span className="ml-2 font-bold">Your answer</span>}
                      </div>
                    );
                  })}
                </div>
                {item.explanation && (
                  <p className="mt-2 text-sm text-slate-600">
                    {item.explanation}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {result.lifeLost && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 font-semibold text-red-700">
          One life was used. {result.livesRemaining}{" "}
          {result.livesRemaining === 1 ? "life" : "lives"} available.
        </p>
      )}
      {result.refilled && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-amber-800">
          Your last life was used. {result.refillCoinCost.toLocaleString()}{" "}
          coins restored all {result.maxLives} lives.
        </p>
      )}
      {result.needsPurchase && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-red-700">
          Your lives are empty and your coin balance is too low to refill them.
        </p>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {result.needsPurchase ? (
          <button
            onClick={onShop}
            className="rounded-xl bg-purple-600 px-5 py-3 font-bold text-white sm:col-span-2"
          >
            Purchase coins
          </button>
        ) : (
          <>
            {result.passed && nextLevelId && (
              <button
                onClick={onNext}
                className="rounded-xl bg-purple-600 px-5 py-3 font-bold text-white"
              >
                Next level →
              </button>
            )}
            <button
              onClick={onRetry}
              className="rounded-xl border border-purple-300 bg-purple-50 px-5 py-3 font-bold text-purple-700"
            >
              Play again
            </button>
          </>
        )}
        <button
          onClick={onHome}
          className="rounded-xl border border-slate-300 bg-white px-5 py-3 font-bold text-slate-700 sm:col-span-2"
        >
          Go home
        </button>
      </div>
    </div>
  );
}
