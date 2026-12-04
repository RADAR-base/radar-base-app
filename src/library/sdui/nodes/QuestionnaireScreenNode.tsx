import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HeaderBlur } from '../BlurHeader';
import { MAX_FONT_SCALE } from '../../../theme/fontScaling';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useCoreServices } from '../../../core/CoreServicesContext';
import { EVENTS } from '../../../core/EventBus';
import type { Question, QuestionnaireResult, QuestionTimestamp } from '../../../types';
import {
  DEFAULT_ACCENT,
  fontFamily,
  tracking,
  getColorTokens,
  resolveBackground,
  withAlpha,
  type ThemeMode,
} from '../../../theme/theme';
import type { NodeProps } from '../types';
import {
  QuestionRenderer,
  SCALE_TYPES,
} from './questionnaire/QuestionRenderer';
import { speechContent } from './questionnaire/speechContent';
import { infoTitle } from './questionnaire/InfoScreen';
import { TaskCompletionScreen } from './questionnaire/TaskCompletionScreen';
import {
  CollapsibleHeading,
  isReplayAllowed,
  SPEECH_DEFAULT_HEADER,
  SPEECH_REVIEW_SUBTEXT,
  SPEECH_REVIEW_SUBTEXT_NO_REPLAY,
} from './questionnaire/SpeechPanel';
import { matrixPageTitle, toQuestionPages } from './questionnaire/matrixGroups';
import { panelBehaviour } from './questionnaire/panelBehaviour';
import { EdgeFade, FADE_HEIGHT } from './questionnaire/EdgeFade';
import { QuestionError, REQUIRED_MESSAGE } from './questionnaire/QuestionError';
import type { SpeechPhase } from './questionnaire/SpeechInput';
import { evaluateBranchingLogic } from './questionnaire/branchingLogic';
import { blocksProgress } from './questionnaire/questionGate';
import { PillButton } from '../PillButton';
import { useTopInset } from '../useTopInset';
import { useBottomInset } from '../useBottomInset';
import { useLocalMetric } from '../useLocalMetric';
import { refusalHaptic } from '../useStepHaptics';
import { StepSlider } from '../StepSlider';

/**
 * What an explainer is worth on the progress bar, against 1 for a page with something to answer.
 *
 * Low enough that a run of preamble can't look like real progress, high enough that the bar still
 * visibly moves when one is dismissed. Raise it if explainers start feeling unacknowledged; lower it
 * if a task that opens with several still looks half-done before it begins.
 */
const INFO_PAGE_WEIGHT = 0.25;

/** Page-transition duration (ms). Shared by the question slide and the progress bar so they move
 *  together. Matches `StepSlider`'s own default. */
const SLIDE_DURATION = 260;

/** The screen's horizontal inset. Applied per panel, not to the body — see `questionsBody`. */
const PAGE_PADDING = 16;


/** Gap between a panel's heading block and its input. */
const PANEL_GAP = 16;

/**
 * `PillButton`'s own minimum height, pinned onto both footer halves.
 *
 * Without it the row's height is whatever its tallest child happens to be — and the Next half is
 * animated down to nothing, so its label wraps a character at a time on the way and the button grows
 * enormously tall. `alignItems: 'center'` then re-centres the row every frame, which is Back bouncing
 * up and down while Next collapses beside it. A fixed height leaves nothing for the row to re-measure.
 */
const FOOTER_BUTTON_HEIGHT = 52;

/**
 * That height at the phone's text size: the pill's 16pt padding top and bottom around its label's line.
 * Held at 52 it clipped the label once the text was made larger (testing, 30 Nov).
 */
function footerButtonHeight(fontScale: number): number {
  return Math.max(FOOTER_BUTTON_HEIGHT, Math.ceil(32 + 20 * Math.min(fontScale, MAX_FONT_SCALE)));
}

/**
 * Vertical space the footer covers: the button height plus the footer's own top padding.
 *
 * The footer is positioned over the page rather than laid out above it, so mounting or dropping it
 * can't resize the panels. Every panel reserves this much instead — whatever screen it is — which is
 * what keeps the layout identical with the footer up or down. Add the bottom inset at the call site.
 */
/** Above the buttons, where the footer's frosting fades out (`HeaderBlur`'s `fadeLength`), clear of them. */
const FOOTER_TOP_PAD = 24;

/**
 * The gap `questionsBody` leaves under the panels, between them and the screen's own bottom.
 *
 * Named because the panels' content sits above it, so anything inside one measuring itself against
 * the footer has to discount it — the footer is placed against the screen's bottom edge, not the
 * panel's. See `bottomReserve` where it is handed down.
 */
const BODY_BOTTOM_PAD = 16;

/** How the footer arrives: a short fade, lifting this far off its resting place as it comes in. */
const FOOTER_FADE_MS = 130;
const FOOTER_RISE = 12;

/** Space between the two footer buttons — the page's standard gap. */
const FOOTER_GAP = 9;



/**
 * Full-screen questionnaire (Figma "Likert Scale 4 Point", node 3273:1699). Unlike `QuestionnaireNode`
 * (a card rendered inside the task-instructions overlay), this owns the whole screen:
 *
 *   - a muted header row: the task name (left) + "N of M" item count (right)
 *   - a progress bar beneath it (position through the visible questions)
 *   - the current question's text as a large brand-colored title
 *   - the input control — reused from `QuestionRenderer` (all REDCap field types)
 *   - a footer: **Exit** (first question) / **Back** (thereafter) + **Next** / **Finish** (last)
 *
 * Colors resolve through the shared theme (`getColorTokens` / `resolveBackground`), so the screen
 * tracks the manifest `brandColors` and the light/dark scheme like the rest of the app. Questions are
 * sourced exactly as `QuestionnaireNode` does (fetched by `assessmentName`, else inline `node.questions`).
 */
export function QuestionnaireScreenNode({ node, context }: NodeProps) {
  const { questionnaireData, eventBus } = useCoreServices();

  const assessmentName = typeof node.assessmentName === 'string' ? node.assessmentName : undefined;
  const taskName = typeof node.title === 'string' ? node.title : assessmentName ?? 'Questionnaire';
  /** The assessment's `endText` — a study-authored debrief shown on the "Well done" screen. */
  const endText = typeof node.endText === 'string' && node.endText.trim() ? node.endText : undefined;

  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  // Whether the first look for questions has finished, so an empty task isn't mistaken for a loading one.
  const [questionsLoaded, setQuestionsLoaded] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [timestamps, setTimestamps] = useState<Record<string, QuestionTimestamp>>({});
  // Reported by the speech input; drives whether this screen keeps its footer (see `showFooter`).
  const [speechPhase, setSpeechPhase] = useState<SpeechPhase>('idle');
  // An input dragging inside the panel holds it still for the length of the gesture.
  const [scrollLocked, setScrollLocked] = useState(false);
  const handleScrollLock = useCallback((locked: boolean) => setScrollLocked(locked), []);
  /**
   * Measured height of the review screen's heading, used to centre the controls on the *page* rather
   * than in the space the heading leaves below it.
   *
   * Measuring is safe now that `StepSlider` keeps neighbours mounted: a review panel is laid out while
   * parked a screen away, so this settles long before that panel slides in. It used to be measured on
   * the active panel only, which is why it once settled mid-transition.
   */
  const [reviewHeaderHeight, setReviewHeaderHeight] = useState(0);
  /** Direction for the next panel slide, armed only by a phase the participant actually triggered. */
  const pendingSlide = useRef<'forward' | 'back' | null>(null);
  const handleSpeechPhase = useCallback((phase: SpeechPhase, meta?: { transition?: boolean }) => {
    if (meta?.transition) {
      // Into the review screen pushes forward; re-record goes back the way it came.
      pendingSlide.current = phase === 'recorded' ? 'forward' : 'back';
    }
    setSpeechPhase(phase);
  }, []);
  // Set once the last question is submitted — swaps the whole screen for the "Well done" state.
  const [isComplete, setIsComplete] = useState(false);
  const questionStartTime = useRef(Date.now());
  const startTimeRef = useRef(Date.now());

  // Load questions — fetched from the QuestionnaireDataService by assessment name, else the blueprint's
  // inline `questions`. (Same resolution as `QuestionnaireNode`.)
  useEffect(() => {
    let found = false;
    const load = async () => {
      if (found) return;
      if (assessmentName && questionnaireData) {
        const qs = await questionnaireData.getQuestions(assessmentName);
        if (qs.length > 0) {
          found = true;
          setAllQuestions(qs);
          setQuestionsLoaded(true);
          return;
        }
      }
      if (Array.isArray(node.questions) && node.questions.length > 0) {
        found = true;
        setAllQuestions(node.questions as Question[]);
      }
      setQuestionsLoaded(true);
    };
    void load();
    // Definitions can land after the screen opens; the schedule fetch that loads them ends with this.
    eventBus.on(EVENTS.SCHEDULE_UPDATED, load);
    return () => eventBus.off(EVENTS.SCHEDULE_UPDATED, load);
  }, [assessmentName, questionnaireData, node.questions, eventBus]);

  // Apply REDCap branching logic to get the questions actually shown.
  const visibleQuestions = useMemo(
    () =>
      allQuestions.filter((q) => evaluateBranchingLogic(q.branching_logic ?? q.evaluated_logic, answers)),
    [allQuestions, answers],
  );

  /**
   * The questions batched into pages — what the screen actually steps through.
   *
   * All but one field type is a page to itself, exactly as before. A run of binary `matrix-radio`
   * questions collapses into a single page instead, because the matrix design answers the whole block
   * on one screen as a deck of cards. `currentIndex` counts pages from here on, not questions.
   */
  const pages = useMemo(() => toQuestionPages(visibleQuestions), [visibleQuestions]);
  const currentPage = pages[currentIndex];
  /** The page's first question — the whole of it, for every page that isn't a matrix block. */
  const currentQuestion = currentPage?.[0];
  const total = pages.length;
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === total - 1;

  /**
   * The *count* covers only the questions there are to answer.
   *
   * `info` and `descriptive` fields are preambles and explainers with no input, so counting them made
   * the header read "1 of 4" on a screen with nothing to do. They still render and are still
   * submitted — they just don't inflate the total.
   *
   * `answerable` is that total; `answeredSoFar` is how many are at or before the current page. Note
   * the progress *bar* deliberately doesn't use these — see `progress`.
   */
  const isAnswerable = (q?: Question) =>
    q?.field_type !== 'info' && q?.field_type !== 'descriptive';
  // Counted over pages, so a matrix block reads as the one screen it is rather than as its row count.
  const answerable = pages.filter((page) => isAnswerable(page[0])).length;
  const answeredSoFar = pages.slice(0, currentIndex + 1).filter((page) => isAnswerable(page[0])).length;
  /**
   * The question number shown in the header.
   *
   * On an answerable page that's the one you're on. On a preamble or explainer it's the one you're
   * heading *to* — so an opening info screen reads "1 of 2" rather than "0 of 2", and an interstitial
   * halfway through points at what's coming rather than what's done.
   */
  const questionNumber = isAnswerable(currentQuestion)
    ? answeredSoFar
    : Math.min(answeredSoFar + 1, answerable);
  /**
   * Position through every page, info screens included — but weighted, unlike the count above.
   *
   * The two answer different questions. The counter says how much there is to *do*, so an explainer
   * shouldn't inflate it. The bar says how far through the task you are, and an explainer is a page
   * you still have to get past — leaving it out froze the bar there, which read as a missed tap.
   *
   * Counting them equally had the opposite fault: a speech task opening with three explainers showed
   * three quarters of the bar filled before the participant had done anything at all. A fraction of a
   * step keeps the bar moving on every page without letting the preamble claim progress the task
   * itself has yet to earn.
   */
  const pageWeight = (page: Question[]) => (isAnswerable(page[0]) ? 1 : INFO_PAGE_WEIGHT);
  const walked = pages.slice(0, currentIndex + 1).reduce((sum, p) => sum + pageWeight(p), 0);
  const wholeTask = pages.reduce((sum, p) => sum + pageWeight(p), 0);
  const progress = wholeTask > 0 ? walked / wholeTask : 0;

  // The bar eases to its new position in step with the page slide, instead of snapping. Driven by a
  // manual shared value (not a layout animation) — see the note on entering/exiting stranding an
  // invisible touch-blocking overlay on Android.
  const progressValue = useSharedValue(0);
  useEffect(() => {
    progressValue.value = withTiming(progress, { duration: SLIDE_DURATION });
  }, [progress, progressValue]);
  const progressStyle = useAnimatedStyle(() => ({ width: `${progressValue.value * 100}%` }));

  /**
   * Records one answer by field name.
   *
   * Split out from `handleAnswer` because a matrix page answers several fields from a single screen,
   * so "the question being answered" can't be inferred from the page any more.
   */
  const handleAnswerField = useCallback((fieldName: string, value: any) => {
    setAnswers((prev) => ({ ...prev, [fieldName]: value }));
    setTimestamps((prev) => ({
      ...prev,
      [fieldName]: { startTime: questionStartTime.current, endTime: Date.now() },
    }));
  }, []);

  const handleAnswer = useCallback(
    (value: any) => {
      if (!currentQuestion?.field_name) return;
      handleAnswerField(currentQuestion.field_name, value);
    },
    [currentQuestion, handleAnswerField],
  );

  const submitResult = useCallback(async () => {
    if (!questionnaireData) return;
    const result: QuestionnaireResult = {
      assessmentName: assessmentName ?? taskName,
      answers,
      timestamps,
      startTime: startTimeRef.current,
      endTime: Date.now(),
    };
    try {
      await questionnaireData.submitResult(result);
    } catch {
      eventBus.emit('questionnaireCompleted', result);
    }
  }, [questionnaireData, assessmentName, taskName, answers, timestamps, eventBus]);

  /**
   * Whether the participant has tried to leave this question. Inputs stay in their default state
   * until then — being told an answer is wrong before you've finished giving it is just noise.
   *
   * Cleared on every move, so an error never follows them to the next question.
   */
  const [submitAttempt, setSubmitAttempt] = useState(0);
  /**
   * Whether the active panel has more content below the fold, and whether they have reached it.
   *
   * Two booleans rather than the scroll offset: a fade driven by the offset re-renders this screen on
   * every frame of every scroll, and all this needs to know is when to appear and when to stop. Both
   * are written only when the answer actually flips.
   */
  const [panelOverflows, setPanelOverflows] = useState(false);
  const [panelAtBottom, setPanelAtBottom] = useState(false);
  /** Measured as they arrive, so either one landing second still settles `panelOverflows`. */
  const panelFrame = useRef(0);
  const panelContent = useRef(0);
  const settleOverflow = useCallback(() => {
    const frame = panelFrame.current;
    const content = panelContent.current;
    // A point of slack: a content height a hair over the frame is rounding, not something to scroll.
    setPanelOverflows(frame > 0 && content > frame + 1);
  }, []);
  const handlePanelLayout = useCallback(
    (h: number) => {
      panelFrame.current = h;
      settleOverflow();
    },
    [settleOverflow],
  );
  const handlePanelContent = useCallback(
    (h: number) => {
      panelContent.current = h;
      settleOverflow();
    },
    [settleOverflow],
  );
  useEffect(() => {
    panelFrame.current = 0;
    panelContent.current = 0;
    setPanelOverflows(false);
    setPanelAtBottom(false);
  }, [currentIndex]);
  const handlePanelScroll = useCallback((offset: number) => {
    const frame = panelFrame.current;
    const content = panelContent.current;
    if (!frame || !content) return;
    // `FADE_HEIGHT` from the end counts as arrived: the fade should be gone by the time the last of
    // the content is clear of it, not still sitting over it.
    setPanelAtBottom(content - frame - offset <= FADE_HEIGHT);
  }, []);

  /** Set by the current input. A ref, not state: `goNext` only reads it when pressed. */
  const answerValid = useRef(true);
  /** Its reason, which the dock does draw — so this half has to be state. Only the text field sets it. */
  const [fieldError, setFieldError] = useState<string | null>(null);
  const handleValidityChange = useCallback((valid: boolean, reason?: string | null) => {
    answerValid.current = valid;
    setFieldError(reason ?? null);
  }, []);

  const goNext = useCallback(() => {
    // Hold them here and show why, rather than carrying a bad answer forward.
    if (!canProceed || !answerValid.current) {
      // Counted, not flagged: pressing Next again on the same answer has to register as a fresh
      // refusal so the field knocks again instead of sitting there looking inert.
      setSubmitAttempt((n) => n + 1);
      return;
    }
    setSubmitAttempt(0);
    answerValid.current = true;
    setFieldError(null);
    // Stamp info/descriptive types (no user input) so every shown question has a timestamp.
    if (currentQuestion?.field_name && timestamps[currentQuestion.field_name] == null) {
      setTimestamps((prev) => ({
        ...prev,
        [currentQuestion.field_name!]: { startTime: questionStartTime.current, endTime: Date.now() },
      }));
    }
    if (currentIndex < total - 1) {
      setCurrentIndex(currentIndex + 1);
      // Reset here, in the same batch as the index change. `speechPhase` describes the question being
      // left behind, and the incoming question's input only reports its own phase in an effect — i.e.
      // after the next paint. Without this, moving between two speech questions renders one frame with
      // the previous question's chrome (footer and title suppressed) before it corrects itself.
      setSpeechPhase('idle');
      questionStartTime.current = Date.now();
    } else {
      // Finish → submit, then show the "Well done" screen. The host marks the task complete off the
      // submission event but leaves this screen up; it's dismissed from the buttons there.
      void submitResult();
      setIsComplete(true);
    }
  }, [currentIndex, total, currentQuestion, timestamps, submitResult]);

  const goPrevious = useCallback(() => {
    setSubmitAttempt(0);
    answerValid.current = true;
    setFieldError(null);
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setSpeechPhase('idle'); // See `goNext` — the phase belongs to the question being left.
      questionStartTime.current = Date.now();
    }
  }, [currentIndex]);

  const dismiss = useCallback(() => {
    // Signal the host to dismiss the questionnaire. The shell's questionnaire overlay listens for
    // this; a standalone host can subscribe to the same event.
    eventBus.emit(EVENTS.QUESTIONNAIRE_EXIT, { assessmentName: assessmentName ?? taskName });
  }, [eventBus, assessmentName, taskName]);

  // "Well done" actions: switch to the requested tab, then dismiss so the app lands on it. Tab ids are
  // configurable because they're defined by the host's manifest, not by this node.
  const homeTabId = typeof node.homeTabId === 'string' ? node.homeTabId : 'tab_home';
  const calendarTabId = typeof node.calendarTabId === 'string' ? node.calendarTabId : 'tab_calendar';
  const finishTo = useCallback(
    (tabId: string) => {
      context.dispatch?.({ type: 'Navigate', tabId });
      dismiss();
    },
    [context, dismiss],
  );

  const mode: ThemeMode = context.colorScheme ?? 'light';
  const tokens = getColorTokens(mode, context.theme.brandColors);
  const pageBg = resolveBackground(context.theme, mode);
  // Brand color for the title + progress. Raw brand so it tracks the override in both themes (in dark
  // mode the theme's `button.background` is a fixed navy that doesn't follow the brand).
  const brand = context.theme.brandColors?.brand ?? tokens.button.background;
  const muted = withAlpha(tokens.text.primary, 0.5); // task name + "N of M"
  // Selected radio fill and the scroll-hint pill. Falls back to the sky the designs draw with
  // (Figma `color/sky/200`) rather than the hint-card surface, which is so pale that a selected
  // option was almost indistinguishable from an unselected one when a study sets no accent.
  const accent = context.theme.brandColors?.accent ?? DEFAULT_ACCENT;
  const trackColor = withAlpha(brand, 0.12); // progress-bar track

  const topInset = useTopInset();
  // The floating header's height (status bar included), measured; until then, about what it comes to.
  const [headerHeight, setHeaderHeight] = useState(0);
  /** Where a question panel's content starts: 16pt below the progress bar (the header's 12pt of frosting under it, plus 4). */
  const panelTop = (headerHeight || topInset + 68) + 4;
  // Just the home indicator / gesture bar — no extra gutter. The safe-area inset is already ~34pt on
  // a notched phone, and adding the design's 16 on top left the buttons floating clear of the edge.
  const bottomInset = useBottomInset();
  const { width, fontScale } = useWindowDimensions();
  const footerHeight = footerButtonHeight(fontScale);
  // See `FOOTER_TOP_PAD`: the footer's height plus its top padding, which every panel keeps clear.
  const FOOTER_RESERVE = footerHeight + FOOTER_TOP_PAD;

  /**
   * Completed tasks against everything still open, for the ring on the completion screen.
   *
   * Across all days rather than today alone, matching the dashboard's wheel: a participant who
   * clears today still has the week ahead, and a ring that reads "3 of 3" on a full schedule
   * overstates how far along they are.
   *
   * Read here rather than in that screen so it stays presentational, and because this hook tracks
   * `SCHEDULE_UPDATED` — the host marks the task complete off the submission event, which lands a
   * moment *after* the screen appears. The task just finished therefore arrives as an update rather
   * than being there on mount, and the ring animates to whatever has settled by the time it runs.
   */
  const openTasks = useLocalMetric('task_completed');

  // Completion is no longer a horizontal push. `TaskCompletionScreen` opens its own background
  // out of the centre of the screen and covers the questions where they stand, so there is nothing to
  // slide: the questions simply stay put underneath until they are hidden. Sliding as well would have
  // the page arriving from the right *and* growing from the middle at the same time.

  // Required-field gate for the primary button (matches QuestionnaireNode).
  /**
   * Whether this page has been answered.
   *
   * Every question on it, not just the first: a matrix block puts a run of them on one screen and is
   * not answered until each row is.
   *
   * And "answered" is stricter than `!= null` — typing into a text field and deleting it again leaves
   * `''`, and an empty multi-select leaves `[]`, either of which would otherwise satisfy a required
   * question without answering it.
   */
  const isAnswered = (q?: Question) => {
    const field = q?.field_name;
    if (!field) return false;
    const answer = answers[field];
    if (answer == null) return false;
    if (typeof answer === 'string') return answer.trim().length > 0;
    if (Array.isArray(answer)) return answer.length > 0;
    return true;
  };
  const hasAnswer = currentPage?.length ? currentPage.every(isAnswered) : false;
  /**
   * Required unless the definition explicitly opts out, and never on a page nothing can be owed on.
   *
   * The aRMT app's behaviour rather than REDCap's stricter reading: there, a blank or absent
   * `required_field` still had to be answered, and only an explicit 'n' let a question be skipped.
   * Definitions are shared between the two apps, so requiring an explicit 'y' here would quietly make
   * every question optional in questionnaires written against the old rule.
   *
   * `blocksProgress` matters more under this default than the `isInfoType` check it replaces did
   * under the old one: a blank `required_field` now reads as required, so without it every page with
   * nothing on it to answer would block Next, rather than only the few a definition had mistakenly
   * marked required. Sliders are *not* among those — see `NON_BLOCKING_TYPES`.
   */
  const isRequired = blocksProgress(currentQuestion) && currentQuestion?.required_field !== 'n';
  const canProceed = !isRequired || hasAnswer;
  /** Surfaced only once they've tried to leave — see `submitAttempt`. */
  const requiredError = submitAttempt > 0 && !canProceed ? REQUIRED_MESSAGE : null;
  /** Being empty outranks being malformed: there is nothing to be wrong about yet. */
  const pageError = requiredError ?? fieldError;

  /**
   * What every refused answer does, whatever kind of question it was.
   *
   * Just the buzz now. The message is pinned above the footer, so there is nothing to scroll to in
   * order to see it — which is what makes a refusal feel the same on every page. A matrix block still
   * moves itself to the row that is holding them up; that is about the row, not the message.
   *
   * Keyed on `submitAttempt`, not on the message, so pressing Next again on the same unanswered
   * question buzzes again — the counter exists precisely so a repeated refusal registers as a fresh
   * one rather than looking inert.
   */
  useEffect(() => {
    if (submitAttempt === 0 || !requiredError) return;
    refusalHaptic();
  }, [submitAttempt, requiredError]);

  // The speech question owns its own progression (record → stop → "Continue"), so it never shows Next.
  // It keeps the back/exit button on the idle screen as an escape hatch, but drops the footer entirely
  // once recording starts — there's no backing out mid-take or after one is captured.
  /**
   * The question the footer is dressed for — the one being *landed on*, but only once the slide has
   * landed.
   *
   * A speech question has no Next button, so moving to or from one adds or removes a footer button.
   * Both are `flex: 1`, so doing that the moment the index changes snaps Back between half and full
   * width while the panels are still moving — the glitch on every normal↔speech transition. Holding
   * the old chrome until the slide finishes turns that into one discrete change after the motion.
   */
  const [settledIndex, setSettledIndex] = useState(currentIndex);
  useEffect(() => {
    if (settledIndex === currentIndex) return;
    const id = setTimeout(() => setSettledIndex(currentIndex), SLIDE_DURATION);
    return () => clearTimeout(id);
  }, [currentIndex, settledIndex]);
  const isSpeech = pages[settledIndex]?.[0]?.field_type === 'audio';
  // The speech review screen is a new screen of the *same* question, so the whole panel slides — title
  // included. (Sliding only the input left the title to unmount separately, which read as a vertical
  // jump followed by a horizontal one.) The direction follows the journey: forward into the review
  // screen enters from the right, and re-record — going back — enters from the left, so the movement
  // matches what the participant just did.
  //
  // Held as a pixel offset rather than a 0..1 progress so the two directions are simply +width and
  // -width. `useLayoutEffect` lays the start offset in before paint, so the first frame is already
  // off-screen instead of flashing in place.
  const reviewSlide = useSharedValue(0);
  useLayoutEffect(() => {
    // Only a phase the participant just caused animates, and `pendingSlide` is set by the handler
    // that caused it — never inferred from the phase value.
    //
    // Inferring was the bug: navigating back to a finished question makes `SpeechInput` derive
    // 'recorded' on mount and report it, which is indistinguishable from having just pressed stop, so
    // the panel slid in when the participant had merely gone back. Changing question is `StepSlider`'s
    // transition anyway — ours must stay out of its way.
    const direction = pendingSlide.current;
    pendingSlide.current = null;
    if (!direction) {
      reviewSlide.value = 0;
      return;
    }
    reviewSlide.value = direction === 'forward' ? width : -width;
    reviewSlide.value = withTiming(0, { duration: SLIDE_DURATION });
  }, [speechPhase, currentIndex, reviewSlide, width]);
  const reviewSlideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: reviewSlide.value }],
  }));

  /**
   * Whether the footer is up — held still for the length of a page slide.
   *
   * Mounting or dropping the footer resizes `body`, and both panels are laid out inside it, so doing
   * that mid-slide rewraps the outgoing question's text and shifts its controls — visible as the
   * page "settling" as it leaves. It fires exactly there because `goNext` resets `speechPhase` to
   * 'idle' synchronously, flipping this the instant the slide starts.
   *
   * Deferred only across a transition. Within a question — pressing record, which drops the footer —
   * `settledIndex` already equals `currentIndex`, so it still applies immediately.
   */
  const targetShowFooter = !isSpeech || speechPhase === 'idle';
  const [showFooter, setShowFooter] = useState(targetShowFooter);
  useEffect(() => {
    if (settledIndex !== currentIndex) return;
    setShowFooter(targetShowFooter);
  }, [targetShowFooter, settledIndex, currentIndex]);
  // Not on an empty task: with no pages, Next would submit an empty questionnaire.
  const showNext = !isSpeech && total > 0;

  /**
   * Whether Next may be *pressed*, decided by the page being landed on rather than the settled one.
   *
   * `showNext` is deliberately a slide behind, so the footer doesn't resize mid-transition — but that
   * is a question about drawing, and applying it to input left a real hole: arriving at a speech
   * question, Next stayed live for the length of the slide, and a tap in that window called `goNext`
   * and skipped the task entirely. Shrinking the animation would only narrow the window; reading the
   * arriving page closes it.
   */
  const arrivingIsSpeech = pages[currentIndex]?.[0]?.field_type === 'audio';
  const nextEnabled = !arrivingIsSpeech;

  /**
   * The footer fades and rises into place rather than appearing whole.
   *
   * It comes and goes within a speech question — gone while recording, back when the take is done —
   * and a button that simply materialises under your thumb reads as a glitch rather than as an
   * invitation. Rising a little as it fades in says it arrived.
   *
   * Driven by a shared value on a permanently mounted footer, not by mounting it: `entering`/
   * `exiting` layout animations strand an invisible touch-blocking overlay on Android, and an
   * unmounted footer can't animate away at all. It costs nothing to leave up — the footer is
   * positioned over the page, and every panel reserves `FOOTER_RESERVE` whether it is there or not.
   */
  const footerProgress = useSharedValue(showFooter ? 1 : 0);
  useEffect(() => {
    footerProgress.value = withTiming(showFooter ? 1 : 0, { duration: FOOTER_FADE_MS });
  }, [showFooter, footerProgress]);
  const footerStyle = useAnimatedStyle(() => ({
    opacity: footerProgress.value,
    transform: [{ translateY: (1 - footerProgress.value) * FOOTER_RISE }],
  }));

  /**
   * Next collapses into Back rather than vanishing from under it.
   *
   * A speech question has no Next, so arriving at one used to drop that half outright and Back snapped
   * from half the row to all of it in a single frame. Growing into the space instead makes the two
   * read as one control changing shape.
   *
   * `flexGrow` and the gap are animated together: the gap is the Next half's own left margin (see
   * `footer`), so it closes as the button does and Back ends up filling the row exactly.
   */

  // --- "Well done" completion screen (Figma 3273:1821) ---------------------------------------------
  // Same header, but the count reads "Done" and the bar is full; the questions are replaced by the
  // illustration + thanks, and the footer offers Home / Calendar.
  const doneScreen = isComplete ? (
    <TaskCompletionScreen
      taskName={taskName}
      endText={endText}
      onHome={() => finishTo(homeTabId)}
      onCalendar={() => finishTo(calendarTabId)}
      tasksCompleted={openTasks?.value ?? 0}
      tasksTotal={openTasks?.target ?? 0}
      brandColor={brand}
      backgroundColor={pageBg}
      mode={mode}
      brandColors={context.theme.brandColors}
    />
  ) : null;

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      {/* The questions stay mounted and in place beneath the completion screen, which covers them as
          its background opens outward. `pointerEvents` retires them, not a transform. */}
      <Animated.View
        style={styles.screen}
        pointerEvents={isComplete ? 'none' : 'auto'}
      >
      {/* A constant box. The footer is drawn over it, so nothing here moves when the footer does. */}
      <View style={styles.questionsBody}>
        {/* Question pages. Each question is a page: advancing slides the next in from the right, going
            back slides the previous in from the left (StepSlider derives the direction from the index
            change). The header above and footer below stay put. Title is the question text; the input
            is reused from QuestionRenderer (with its own header suppressed so it isn't shown twice). */}
        {questionsLoaded && total === 0 ? (
          <View style={[styles.emptyState, { paddingTop: panelTop }]}>
            <Text style={[styles.title, { color: brand }]}>This task isn’t ready yet</Text>
            <Text style={[styles.emptyStateText, { color: muted }]}>
              Its questions haven’t downloaded. Check your connection, then sync from the home page
              and try again.
            </Text>
          </View>
        ) : (
        <StepSlider index={currentIndex} duration={SLIDE_DURATION} count={total}>
          {(stepIndex) => {
            const page = pages[stepIndex];
            const question = page?.[0];
            // The slider keeps the neighbouring steps mounted, so this runs for indices either side of
            // the current one. Branching logic can shorten `pages` under us, so a step can point at
            // nothing.
            if (!question) return null;
            // How this page's container has to behave — the rule lives with the field types it
            // describes, so the screen asks rather than switching on `field_type` itself.
            const behaviour = panelBehaviour(page);
            // A block shares one screen, so its heading is the block's rather than the first row's.
            const isBlock = page.length > 1;
            // During a transition StepSlider renders both the outgoing and incoming panel. Anything
            // derived from the *current* question has to be scoped to the active one, or the outgoing
            // panel flips its title to match the incoming question and its speech input reports a
            // phase that isn't the current screen's.
            const isActive = stepIndex === currentIndex;
            // Whether *this* panel's passage is hidden, decided by whether this question already has
            // a recording — not by the shared `speechPhase`.
            //
            // `speechPhase` belongs to the active question, so keying off it made the outgoing panel
            // flip as soon as the index moved: leaving a recorded speech question, panel A's passage
            // reappeared mid-slide and its whole layout jumped while sliding away. Reading the answer
            // keeps each panel stable through the transition, and still tracks re-record, which clears
            // the answer.
            const hideTitleHere =
              question?.field_type === 'audio' &&
              !!(question.field_name && answers[question.field_name]);
            const isSpeechPanel = question?.field_type === 'audio';
            // A scale is a short answer on a tall page — left at the top it sits under the question
            // with the rest of the screen empty beneath it. Centring gives the value and its track a
            // middle to sit in, which is also where the thumb is easiest to reach.
            const isScalePanel = SCALE_TYPES.includes(question?.field_type ?? '');
            // Drives both halves of the review screen: the play button, and which line sits under the
            // heading — a "take a listen" prompt with no way to listen would be a lie.
            const allowReplay = isReplayAllowed(question);
            // Falls back to the section header when the question has no label of its own — see the
            // note where the header is rendered.
            // A speech question's heading is whichever field isn't carrying the passage — see
            // `speechContent`. Everything else keeps its own label.
            // A matrix block's title is the block's own heading, not the first row's label — each row
            // carries its label on its card, and the heading is the one thing they share.
            // Info and descriptive pages take their title from `infoTitle`, so it never repeats the
            // card's body.
            const isInfoCard =
              question?.field_type === 'info' || question?.field_type === 'descriptive';
            const questionTitle = isBlock
              ? matrixPageTitle(page)
              : isSpeechPanel
                ? speechContent(question).heading
                : isInfoCard
                  ? infoTitle(question)
                  : question?.field_label?.trim() || question?.section_header;
            // Speech questions get a standing instruction when the study wrote no header of their
            // own; every other type shows a header only if one was authored. A matrix block has
            // already spent its header on the title above, so it shows none here.
            const sectionHeader = isBlock
              ? undefined
              : question?.field_type === 'audio'
                ? question.section_header?.trim() || SPEECH_DEFAULT_HEADER
                : question?.section_header;
            // Which types need a plain View rather than a ScrollView, and why, is `panelBehaviour`'s
            // to say — the reasons are about the field types, not about this screen.
            const isFixedPanel = !behaviour.scrolls;
            const Panel = isFixedPanel ? View : ScrollView;
            return (
              <Panel
                style={[
                  styles.scroll,
                  // Reserved on every panel, on every screen, whether or not this one shows a footer.
                  // The footer is drawn over the page, so this is what keeps its content clear of it —
                  // and reserving it unconditionally is what makes the panel the same size before,
                  // during and after a transition.
                  // A View panel carries the page inset itself. It doesn't clip, so a card thrown
                  // sideways still travels out past it to the screen edge.
                  isFixedPanel && styles.panelPad,
                  isFixedPanel && { paddingTop: panelTop },
                  isFixedPanel &&
                    behaviour.padsFooter && { paddingBottom: FOOTER_RESERVE + bottomInset },
                ]}
                contentContainerStyle={
                  isFixedPanel
                    ? undefined
                    : // On a ScrollView the inset goes on the content, leaving the scroll frame full
                      // width — otherwise its own clip would sit inside the padding again.
                      [
                        styles.scrollContent,
                        styles.panelPad,
                        { paddingTop: panelTop, paddingBottom: FOOTER_RESERVE + bottomInset },
                        // Fill the viewport so the scale below has a height to centre within. Not
                        // `justifyContent: center` — that would carry the question text down too.
                        isScalePanel && styles.scrollContentFill,
                      ]
                }
                onLayout={
                  isActive && !isFixedPanel
                    ? (e) => handlePanelLayout(e.nativeEvent.layout.height)
                    : undefined
                }
                onContentSizeChange={
                  isActive && !isFixedPanel ? (_w, h) => handlePanelContent(h) : undefined
                }
                onScroll={
                  isActive && !isFixedPanel
                    ? (e) => handlePanelScroll(e.nativeEvent.contentOffset.y)
                    : undefined
                }
                // 16ms: the handler above only calls `setState` when its answer flips, so the cost of
                // a frequent event is a comparison rather than a render.
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={false}
                scrollIndicatorInsets={{ top: panelTop }}
                // Set even on a View panel, where it is simply ignored — see `panelBehaviour`
                  // for which pages refuse to scroll and why. `&& !scrollLocked`: an input dragging
                  // inside this panel holds it still for the length of the gesture — see
                  // `handleScrollLock`.
                  scrollEnabled={behaviour.scrollEnabled && !scrollLocked}
              >
                {!question ? (
                  <Text style={[styles.emptyText, { color: muted }]}>No questions available</Text>
                ) : (
                  <Animated.View
                    style={[
                      styles.panelBody,
                      // Fill the panel only while the passage is on screen, so it has a bounded
                      // height to shrink within. On the review screen there's no passage left to
                      // squeeze, and filling would defeat the panel's `justifyContent: center` —
                      // a body that fills has nothing left to centre.
                      behaviour.fills && styles.panelBodyFill,
                      isActive && reviewSlideStyle,
                    ]}
                  >
                    {/* Section header + question text as one block, so the 16px page gap falls
                        between the text and the input rather than splitting the pair.

                        Reduced once a speech question has been recorded: an `audio` question's
                        `field_label` is the passage to read aloud, which has served its purpose by the
                        review screen and would otherwise crowd out the re-record / continue cards
                        (Figma 3528:6585 drops it too). The heading stays, so the participant can still
                        see which task they're in, with a line saying what to do here instead. */}
                    {hideTitleHere ? (
                      <View
                        style={styles.titleBlock}
                        onLayout={(e) => {
                          // Captured before the updater runs — React recycles the event.
                          const height = e.nativeEvent.layout.height;
                          setReviewHeaderHeight((current) =>
                            Math.abs(current - height) > 1 ? height : current,
                          );
                        }}
                      >
                        {/* Same pairing as an `info` screen: the task name is the small grey kicker
                            and the line telling you what to do is the heading. */}
                        <Text style={[styles.sectionHeader, { color: muted }]}>{questionTitle}</Text>
                        <Text style={[styles.title, { color: brand }]}>
                          {allowReplay ? SPEECH_REVIEW_SUBTEXT : SPEECH_REVIEW_SUBTEXT_NO_REPLAY}
                        </Text>
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.titleBlock,
                          // Deliberately not shrunk, though it used to be.
                          //
                          // The passage always goes to `SpeechInput`'s own card now, wherever the definition
                          // put it, so this block only ever holds a heading and a line of copy. Letting *that*
                          // shrink collapsed it: text has no give, so the box got shorter while its content
                          // stayed full height, and the `StepSlider` viewport — which clips, to hide the parked
                          // panels — cut off whatever spilled. That is the clipped section header. The passage
                          // card is the thing that yields here, and it can: it scrolls, so losing height costs
                          // reading room rather than words.
                        ]}
                      >
                        {/* The small grey header only earns its place when there's a distinct question
                            beneath it. Plenty of `info` fields carry their heading in `section_header`
                            and leave `field_label` empty (THINC-it's "Time for THINC-it", say) — left
                            as-is that renders a small muted line with nothing under it, so promote it
                            into the title instead. */}
                        {sectionHeader && questionTitle !== sectionHeader ? (
                          <Text style={[styles.sectionHeader, { color: muted }]}>
                            {sectionHeader}
                          </Text>
                        ) : null}
                        {isSpeechPanel ? (
                          // The passage card below is the content here, so the task name reads as a
                          // kicker above it rather than as the page's heading. Same size on idle and
                          // recording as on review, so pressing record doesn't resize it mid-task.
                          //
                          // Folds away once recording starts — see `CollapsibleHeading`.
                          <CollapsibleHeading
                            collapsed={isActive && speechPhase === 'recording'}
                            text={questionTitle ?? ''}
                            textStyle={[styles.sectionHeader, { color: muted }]}
                          />
                        ) : (
                          questionTitle ? (
                            <Text style={[styles.title, { color: brand }]}>{questionTitle}</Text>
                          ) : null
                        )}
                      </View>
                    )}
                    {/* On the review screen the heading stays put at the top and only the controls
                        below it centre in what's left — centring the panel as a whole would drag the
                        heading down into the middle with them.

                        Otherwise this is a link in the shrink chain: it sits between the bounded panel
                        and the passage card, and RN defaults `flexShrink` to 0, so leaving it unstyled
                        pins it at its natural height and the card below never gets to yield. */}
                    {/* The last link in the fill chain, for an input that scrolls itself: the panel
                        is bounded and the body fills it, but RN defaults `flex` to 0, so leaving this
                        unstyled pins it at its content's height and the scroller inside never gets a
                        viewport to scroll within. */}
                    <View
                      style={
                        hideTitleHere
                          ? styles.reviewBody
                          : isSpeechPanel
                            ? styles.speechBody
                              : isScalePanel
                                ? styles.scaleBody
                            : behaviour.fills
                              ? styles.panelBodyFill
                              : undefined
                      }
                    >
                      <QuestionRenderer
                          question={question}
                          value={question.field_name ? answers[question.field_name] : undefined}
                          onChange={handleAnswer}
                          primaryColor={brand}
                          textColor={tokens.text.primary}
                          textSecondaryColor={muted}
                          accentColor={accent}
                          surfaceColor={tokens.card.background}
                          hideHeader
                          mode={mode}
                          // Lets the speech question's "Continue" card advance the questionnaire itself.
                          onContinue={goNext}
                          onPhaseChange={isActive ? handleSpeechPhase : undefined}
                          allowReplay={allowReplay}
                          // The page, for the one type whose rows share a screen. Everything else gets
                          // a page of one and never looks at it.
                          questions={page}
                          answers={answers}
                          onAnswer={handleAnswerField}
                          // The page itself, for an input that fades its ends into it.
                          backgroundColor={pageBg}
                          // What an input that scrolls itself has to keep clear at the bottom, since
                          // its panel no longer does — see `panelBehaviour.padsFooter`.
                          //
                          // Measured from the panel's own bottom edge, which is where the input will
                          // apply it — so the body's gap under the panels comes off, or the footer
                          // gets counted twice and everything positioned against it lands that much
                          // too high.
                          bottomReserve={
                            FOOTER_RESERVE + bottomInset - (isScalePanel ? 0 : BODY_BOTTOM_PAD)
                          }
                          // The page inset, for an input whose own clipping would otherwise cut the
                          // theme's card shadow off at the padded edge.
                          pageInset={PAGE_PADDING}
                          // Only the active panel: a parked neighbour reporting its own validity
                          // would overwrite the answer this screen is actually gating on.
                          // Parked panels stay mounted, so media needs telling it is off-screen.
                          isActive={isActive}
                          submitAttempt={isActive ? submitAttempt : 0}
                          onValidityChange={isActive ? handleValidityChange : undefined}
                          // Only the active panel: a parked neighbour has no business freezing the
                          // page the participant is actually looking at.
                          onScrollLock={isActive ? handleScrollLock : undefined}
                          // Only the text field draws this itself, lined up with its own card. Every
                          // other type gets the screen's pinned row below.
                          errorMessage={isActive ? requiredError : null}
                      />
                      {hideTitleHere ? (
                        <>
                          <View style={styles.reviewSpacer} />
                          <View
                            style={[
                              styles.reviewHeaderCompensator,
                              { height: reviewHeaderHeight + PANEL_GAP },
                            ]}
                          />
                        </>
                      ) : null}
                    </View>
                  </Animated.View>
                )}
              </Panel>
            );
          }}
        </StepSlider>
        )}

        {/* Header: task name + item count, with the progress bar beneath. It floats on a frosted panel
            from the very top of the screen, and the question panels scroll under it — see `panelTop`. */}
        <View
          style={styles.floatingHeader}
          onLayout={(e) => setHeaderHeight(Math.round(e.nativeEvent.layout.height))}
        >
          <HeaderBlur mode={mode} brandColors={context.theme.brandColors} />
          <View style={[styles.headerBlock, styles.panelPad, styles.headerPad, { paddingTop: topInset + 16 }]}>
            <View style={styles.countRow}>
              <Text style={[styles.countText, { color: muted }]} numberOfLines={1}>
                {taskName}
              </Text>
              {/* Shown on every page, info screens included — the denominator excludes them, so they
                  don't inflate the total. See `questionNumber` for what a preamble displays. */}
              <Text style={[styles.countText, styles.countRight, { color: muted }]}>
                {answerable > 0 ? `${questionNumber} of ${answerable}` : ''}
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: trackColor }]}>
              <Animated.View style={[styles.progressFill, progressStyle, { backgroundColor: brand }]} />
            </View>
          </View>
        </View>
      </View>

      {/*
        * The page runs on below the fold.
        *
        * The same fade the matrix block puts on its own ends, applied to the panel — so a page that
        * scrolls says so the same way wherever the scrolling happens. It sits just above the footer's
        * reserved space rather than at the screen's edge, because that space is where the content
        * stops; a fade below it would be painting the page onto the page.
        *
        * Gone once they reach the bottom: an edge that never lifts stops meaning "there is more" and
        * becomes part of the furniture.
        */}
      {panelOverflows && !panelAtBottom && (
        <View
          style={[styles.bottomFade, { bottom: FOOTER_RESERVE + bottomInset, height: FADE_HEIGHT }]}
          pointerEvents="none"
        >
          <EdgeFade color={pageBg} width={width} height={FADE_HEIGHT} reversed />
        </View>
      )}

      {/*
        * Why the page was refused, pinned above the footer.
        *
        * Drawn here rather than inside the panel so it is on screen whatever the input is doing. In
        * the content it sat after the input, which put it below the fold on any page that overflows —
        * a long radio list — and pressing Next appeared to do nothing at all. The matrix block always
        * looked right only because its container fills the screen, so its message was already pinned;
        * this gives every type that same behaviour instead of one type scrolling to find it.
        *
        * Every type, text included — it used to draw its own under its card, which left the same
        * message in two different places depending on the question.
        */}
      <View style={[styles.errorDock, { bottom: FOOTER_RESERVE + bottomInset }]} pointerEvents="none">
        <QuestionError message={pageError} shakeKey={submitAttempt} mode={mode} />
      </View>

      {/* Footer: Exit (first) / Back (thereafter) + Next / Finish (last). The speech question shows only
          the back/exit half while idle, and no footer at all once recording starts. */}
      {/* Always mounted, shown by opacity — see `footerStyle`. `pointerEvents` is what actually takes
          it out of play, so a faded footer can't be pressed on the way out. */}
      <Animated.View
        // On the frosted panel, fading upward, as the header fades down. The footer is positioned *over*
        // the panel rather than above it, so with no ground the question's content would run straight
        // through the buttons; the frosting keeps `Next` legible while content shows faintly behind.
        style={[styles.footer, { paddingBottom: bottomInset }, footerStyle]}
        pointerEvents={showFooter ? 'auto' : 'none'}
      >
        <HeaderBlur
          mode={mode}
          brandColors={context.theme.brandColors}
          fadeEdge="top"
          // Over the padding above the buttons only, so both sit on the full frosting.
          fadeLength={FOOTER_TOP_PAD}
        />
        <View style={[styles.footerButton, { height: footerHeight }]}>
            <PillButton
              variant="outline"
              label={isFirst ? 'Exit' : 'Back'}
              onPress={isFirst ? dismiss : goPrevious}
              mode={mode}
              brandColors={context.theme.brandColors}
            />
          </View>
          {showNext && (
            /*
             * Gated on the arriving page, not the settled one — see `nextEnabled`. While the panel is
             * still sliding onto a speech question a tap here used to call `goNext` and skip the task
             * outright.
             *
             * Deliberately *only* that: extending this to `canProceed` deadlocks the screen, since a
             * required question left unanswered would stop the button responding and the message
             * explaining why is only raised by pressing it. Refusing is `goNext`'s job.
             */
            <View style={[styles.footerButton, { height: footerHeight }]} pointerEvents={nextEnabled ? 'auto' : 'none'}>
              <PillButton
                variant="primary"
                label={isLast ? 'Finish' : 'Next'}
                onPress={goNext}
                // Never disabled. `goNext` refuses instead, and the question says why — a greyed-out
                // button leaves the participant tapping a dead control with nothing to work from, and
                // is skipped by screen readers, so the reason never reaches them at all.
                mode={mode}
                brandColors={context.theme.brandColors}
              />
            </View>
          )}
        </Animated.View>
      </Animated.View>

      {doneScreen}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    // Clips the two sliding layers so neither shows past the screen edges mid-transition.
    overflow: 'hidden',
  },
  // Each full-screen layer (questions / "Well done") stacks here so they can slide past each other.
  screen: {
    ...StyleSheet.absoluteFill,
  },
  body: {
    flex: 1,
    paddingHorizontal: PAGE_PADDING,
    paddingBottom: 16,
    gap: 16,
  },
  /**
   * The questions view's body — `body` without the horizontal padding.
   *
   * `StepSlider`'s viewport clips, and it must: that clip is what hides the parked neighbouring
   * panels. Padding this container put that clip 16pt inside the screen, so a card thrown sideways was
   * sliced off there instead of leaving the screen. The padding moves inward instead — onto the header
   * and onto each panel's own content — which leaves the viewport full width and its clip where it
   * belongs, at the screen edge.
   */
  questionsBody: {
    flex: 1,
    paddingBottom: BODY_BOTTOM_PAD,
    gap: 16,
  },
  /** The page inset, applied per panel now rather than to the whole body. */
  panelPad: {
    paddingHorizontal: PAGE_PADDING,
  },
  headerBlock: {
    width: '100%',
    gap: 16,
  },
  /** Over the panels, from the top of the screen, on its frosted panel. */
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  /** A little room under the progress bar, so the frosting doesn't stop right at its edge. */
  headerPad: {
    paddingBottom: 12,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  countText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 20, // > fontSize so Android doesn't clip descenders
    fontFamily: fontFamily.regular,
    letterSpacing: tracking.regular,
    includeFontPadding: false,
  },
  countRight: {
    textAlign: 'right',
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  /** Fills the viewport, so a scale panel has a height to spread itself within. */
  scrollContentFill: {
    flexGrow: 1,
  },
  /**
   * The space below the question text, handed to the scale in full.
   *
   * The scale spreads itself within it — value at the top, track at the bottom — rather than being
   * centred as a block.
   */
  scaleBody: {
    flex: 1,
  },
  /**
   * Spacing between the question text and its input.
   *
   * It lives here, not on `scrollContent`, because this wrapper — added to slide the panel — is the
   * ScrollView's only child, so a gap on the content container has nothing to space apart.
   */
  panelBody: {
    gap: PANEL_GAP,
  },
  /**
   * The speech review screen's controls, centred in the space the heading leaves.
   *
   * In flow, not absolutely filling the panel. Filling it centres them on the page, which is nominally
   * what's wanted — but the controls are nearly as tall as the panel, so the centred group's top edge
   * rises above the heading and the waveform draws straight over it. Sitting under the heading costs a
   * little centring (there is barely any slack left to centre within anyway) and cannot overlap.
   */
  reviewBody: {
    flex: 1,
  },
  /** Equal above and below the controls — what centres them. */
  reviewSpacer: {
    flex: 1,
  },
  /** Matches the heading, below the controls, so centring is measured against the whole page. Shrinks
   *  before the spacers do, which is what stops the controls climbing over the heading. */
  reviewHeaderCompensator: {
    flexShrink: 1,
  },
  /** The idle/recording speech controls. `flexShrink: 1` passes the panel's height pressure down to
   *  the passage card, which is the one part that can afford to be smaller — without it the chain
   *  breaks here and the overflow lands on the stop button instead. */
  speechBody: {
    flexShrink: 1,
  },
  titleBlock: {
    gap: 4,
  },
  /**
   * The speech instruction's window. `flexGrow: 0` keeps it no taller than its text, `flexShrink: 1`
   * lets it give way under pressure, and `minHeight` stops it collapsing to nothing — so there is
   * always something readable, and something to scroll.
   */
  headingScroll: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 40,
  },
  /**
   * Clips the instruction while its height is settling, so a shrinking box hides the text it is
   * losing rather than letting it spill over what sits below.
   *
   * Deliberately NOT `flexShrink` — that let the panel squeeze the box under its own measured height,
   * and `overflow: hidden` then cut the last line off. The passage card is the thing that gives way
   * here; it scrolls, so losing height costs reading room rather than words.
   */
  /** Speech panels fill the viewport, giving the passage a bounded height to flex within. */
  panelBodyFill: {
    flex: 1,
  },
  sectionHeader: {
    fontSize: 14,
    // Taller than the font size so tall glyphs/descenders aren't clipped on Android.
    lineHeight: 18,
    fontFamily: fontFamily.semiBold,
    fontWeight: '600',
    letterSpacing: tracking.semiBold,
    includeFontPadding: false,
  },
  title: {
    fontSize: 24,
    // Taller than the font size so tall glyphs/descenders aren't clipped on Android.
    lineHeight: 30,
    fontFamily: fontFamily.bold,
    fontWeight: '700',
    letterSpacing: tracking.bold,
    includeFontPadding: false,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: PAGE_PADDING,
  },
  emptyStateText: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamily.regular,
    includeFontPadding: false,
  },
  emptyText: {
    fontSize: 14,
    fontStyle: 'italic',
    fontFamily: fontFamily.regular,
    includeFontPadding: false,
  },
  /**
   * Where the refusal message sits: above the footer, across the page.
   *
   * Positioned rather than laid out, for the same reason the footer is — a message appearing must not
   * resize the panels, or every page would reflow its text the moment somebody pressed Next. The
   * panels already reserve `FOOTER_RESERVE`, so this sits in space that was being kept clear anyway.
   *
   * `pointerEvents: 'none'` at the call site: it overlaps the bottom of the content, and a message is
   * not something to tap.
   */
  /** Full-bleed: the fade is the page's own colour, so it runs to the screen's edges, not the gutter's. */
  bottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  errorDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: PAGE_PADDING,
    alignItems: 'center',
  },
  footer: {
    // Over the page, not above it. Laid out in flow, the footer's appearance shortened the slider's
    // viewport, and both panels are absolutely filled inside it — so every screen that showed or hid
    // a footer rewrapped the outgoing question's text and shifted its controls mid-slide.
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    // A real `gap`, safe because Next unmounts rather than collapsing. It used to be a margin on the
    // Next half so it could shrink away with it: a gap is charged between children whatever their
    // width, so a Next animated down to nothing still left Back short of the full row. Absent
    // entirely there is only one child, and nothing is charged.
    gap: FOOTER_GAP,
    paddingHorizontal: 16,
    paddingTop: FOOTER_TOP_PAD,
  },
  // Its height is set where it's drawn, from the text size; see `footerButtonHeight`.
  footerButton: {
    flex: 1,
  },
  /**
   * The Next half, which collapses rather than unmounting.
   *
   * `flexGrow` is animated, so `flexBasis: 0` and `flexShrink: 1` are spelled out here — together they
   * are what `flex: 1` means, and the grow half has to be left free for the animation to drive.
   * `overflow: hidden` keeps the button from spilling out of the shrinking box on its way down.
   */
  footerNext: {
    flexBasis: 0,
    flexShrink: 1,
    overflow: 'hidden',
    // Fixed (with `footerButton`'s height), for the reason given on `FOOTER_BUTTON_HEIGHT`: this is the
    // half that collapses, so it is the one whose reflow would otherwise drive the row's height.
  },
});
