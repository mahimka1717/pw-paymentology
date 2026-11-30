import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Scenario, Score } from '../data/tracks';
import { OptionCard } from './OptionCard';
import { FeedbackPopup } from './FeedbackPopup';
import { animationMs } from '../utils/animationTiming';

interface Props {
  scenario: Scenario;
  scenarioIndex: number;
  totalScenarios: number;
  selectedOption: number | null;
  exiting: boolean;
  /** The whole game screen is cascading in with this question (from the intro or the result). */
  enteringWithScreen: boolean;
  resettingOption: boolean;
  showFeedback: boolean;
  canToggleFeedback: boolean;
  showInsight: boolean;
  exitWithFeedbackOpen: boolean;
  exitWithInsightOpen: boolean;
  onCloseFeedback: () => void;
  onToggleFeedback: () => void;
  onChoose: (index: number, delta: Score, aggressive: boolean) => void;
  onResetOption: () => void;
  onNext: () => void;
}

export function ScenarioQuestion({ scenario, scenarioIndex, totalScenarios, selectedOption, exiting, enteringWithScreen, resettingOption, showFeedback, canToggleFeedback, showInsight, exitWithFeedbackOpen, exitWithInsightOpen, onCloseFeedback, onToggleFeedback, onChoose, onResetOption }: Props) {
  const questionParagraphs = scenario.description.split(/\n\s*\n/);
  // Fixed at mount (the component is keyed per question): with the screen cascade the header rides along with it,
  // otherwise (Next / Go back) the question plays its own cascade.
  const [withScreen] = useState(enteringWithScreen);
  const hideHeaderForFeedback = showFeedback || exitWithFeedbackOpen;
  const hideHeaderForInsight = showInsight || exitWithInsightOpen;
  const hideOptionsForInsight = showInsight || exitWithInsightOpen;
  const questionContentVisibility = hideHeaderForFeedback
    ? 'opacity-10 pointer-events-none lg:opacity-0 lg:pointer-events-none'
    : hideHeaderForInsight
      ? 'opacity-20 pointer-events-none lg:opacity-100 lg:pointer-events-auto'
      : 'opacity-100';
  const optionVisibility = hideOptionsForInsight
    ? 'opacity-20 pointer-events-none lg:opacity-100 lg:pointer-events-auto'
    : 'opacity-100';

  const handleOptionKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;

    const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-option-card]:not(:disabled)'));
    const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex === -1 || options.length === 0) return;

    event.preventDefault();
    const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
    options[(currentIndex + direction + options.length) % options.length].focus();
  };

  const getPopupX = (idx: number): CSSProperties => {
    if (idx === 0) return { left: 0 };
    if (idx === 1) return { left: '50%', transform: 'translateX(-50%)' };
    return { right: 0 };
  };
  return (
    <div className="game-question-panel relative h-full flex flex-col rounded-[20px] lg:rounded-[32px] p-[20px] md:pt-[40px] md:pr-[52px] md:pb-[40px] md:pl-[48px] lg:pt-[46px] lg:pb-[20px] lg:bg-[#703ff6] lg:shadow-[5px_5px_10px_0_rgba(0,0,0,0.20)]">
      <button
        type="button"
        className="absolute right-[10px] top-[10px] z-30 grid h-8 w-8 place-items-center rounded-full border-2 border-current bg-transparent text-white transition-colors enabled:hover:text-[#D2AFFE] enabled:active:text-[#A586FF] md:right-[24px] md:top-[24px] md:h-10 md:w-10"
        aria-label="Reset answer"
        data-sound="undo"
        disabled={selectedOption === null || resettingOption}
        style={{ opacity: selectedOption === null || resettingOption ? 0.35 : 1, cursor: selectedOption === null || resettingOption ? 'default' : 'pointer' }}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={onResetOption}
      >
        <svg className="h-4 w-4 md:h-5 md:w-5" viewBox="0 0 49 49" fill="none" aria-hidden="true">
          <path d="M39.5 17.5A17 17 0 1 0 40.8 29" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <path d="M39.5 8.5V17.5H30.5" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Scenario header — single line */}
      <div
        className={`mb-[12px] flex flex-col gap-[12px] transition-opacity ease-in-out md:pl-[20px] lg:pr-14 ${questionContentVisibility}`}
        style={{
          transitionDuration: `${animationMs(200)}ms`,
          ...(exiting ? { animation: `question-dimmed-out ${animationMs(300)} cubic-bezier(0.55,0,0.78,0) forwards` } : {}),
        }}
      >
        <h2 className="game-question-title uppercase pr-[30px] md:pr-0 text-[14px] leading-[20px] md:text-[23px] md:leading-[28px] lg:text-[20px] lg:leading-[24px]" style={{ color: '#FFFFFF', fontFamily: "'PP Monument Extended'", fontWeight: 900, ...(withScreen ? {} : { opacity: 0, animation: `text-slide-in ${animationMs(400)} ease forwards` }) }}>
          {scenario.title}
        </h2>
        <div className="game-question-copy-wrap flex max-w-full flex-col gap-[19px] md:max-w-[85%] lg:max-w-[75%]" style={{ color: '#FFFFFF', fontFamily: "'Inter', sans-serif", fontWeight: 400, ...(withScreen ? {} : { opacity: 0, animation: `text-slide-in ${animationMs(400)} ease ${animationMs(100)} forwards` }) }}>
          {questionParagraphs.map((paragraph, index) => {
            const isEmphasizedLastParagraph = questionParagraphs.length > 1 && index === questionParagraphs.length - 1;

            return (
              <p
                key={index}
                className={isEmphasizedLastParagraph ? 'game-question-emphasis pt-[clamp(0px,calc(10.7143vh_-_85.714px),30px)] text-[15px] leading-[19px] md:text-[22px] md:leading-[27px] lg:pt-[30px] lg:text-[20px] lg:leading-[24px]' : 'game-question-copy text-[14px] leading-[16px] md:text-[19px] md:leading-[23px] lg:text-[16px] lg:leading-[19px]'}
                style={{ fontWeight: isEmphasizedLastParagraph ? 500 : 400 }}
              >
                {paragraph}
              </p>
            );
          })}
        </div>
      </div>

      {/* Option cards */}
      <div
        className={`relative flex-[3] min-h-0 transition-opacity ease-in-out ${optionVisibility}`}
        style={{
          transitionDuration: `${animationMs(200)}ms`,
          ...(exiting ? { animation: `question-dimmed-out ${animationMs(350)} cubic-bezier(0.55,0,0.78,0) ${animationMs(50)} forwards` } : {}),
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 md:gap-5 lg:gap-5 h-full lg:auto-rows-[1fr]" onKeyDown={handleOptionKeyDown}>
          {scenario.options.map((option, index) => (
            <div key={option.id} className="relative h-full">
              {/* Mobile/tablet feedback — above selected card */}
              {showFeedback && selectedOption === index && (
                <div
                  className="absolute z-40 pointer-events-none lg:hidden left-0 w-full"
                  style={{ bottom: 'calc(100% + 9px)' }}
                >
                  <div
                    className="pointer-events-auto"
                    style={resettingOption ? { animation: `fade-out ${animationMs(250)} ease forwards` } : undefined}
                  >
                    <FeedbackPopup
                      feedback={scenario.options[selectedOption].feedback}
                      optionIndex={selectedOption}
                      onClose={onCloseFeedback}
                    />
                  </div>
                </div>
              )}
              <OptionCard
                optionId={option.id}
                title={option.title}
                description={option.description}
                selected={selectedOption === index}
                disabled={selectedOption !== null && selectedOption !== index}
                resetting={resettingOption}
                // Stays dimmed while the question leaves with the popup open, instead of brightening first.
                showFeedback={hideHeaderForFeedback}
                animDelay={(withScreen ? 500 : 200) + index * 100}
                onSelect={() => {
                  if (selectedOption === null) {
                    onChoose(index, option.score, option.aggressive ?? false);
                  } else if (selectedOption === index && canToggleFeedback) {
                    onToggleFeedback();
                  }
                }}
              />
            </div>
          ))}
        </div>
        {/* Desktop feedback — positioned by option column */}
        {showFeedback && selectedOption !== null && (
          <div
            className="absolute z-40 pointer-events-none hidden lg:block"
            style={{ bottom: 'calc(100% + 15px)', ...getPopupX(selectedOption) }}
          >
            <div
              className="pointer-events-auto"
              style={resettingOption ? { animation: `fade-out ${animationMs(250)} ease forwards` } : undefined}
            >
              <FeedbackPopup
                feedback={scenario.options[selectedOption].feedback}
                optionIndex={selectedOption}
                onClose={onCloseFeedback}
              />
            </div>
          </div>
        )}
      </div>

      {/* Below desktop the visible dots ride on GameScreen's animated panel background; these just keep the space. */}
      <div className="invisible mt-[24px] md:mt-[40px] lg:visible lg:mt-[20px] flex justify-center flex-shrink-0">
        <ProgressDots scenarioIndex={scenarioIndex} totalScenarios={totalScenarios} />
      </div>
    </div>
  );
}

export function ProgressDots({ scenarioIndex, totalScenarios }: { scenarioIndex: number; totalScenarios: number }) {
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: totalScenarios }).map((_, i) => (
        <div
          key={i}
          className={`h-2 w-2 rounded-full transition-colors ${
            i <= scenarioIndex
              ? 'bg-[#CCB0F9]'
              : 'bg-white'
          }`}
        />
      ))}
    </div>
  );
}
