import React, { useId, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Circle, LockKeyhole } from 'lucide-react';
import { SetupProgress, SetupStep, SetupTargetTab } from '../lib/setupProgress';

interface SetupGuideProps {
  progress: SetupProgress;
  onNavigate: (tab: SetupTargetTab) => void;
  onAction?: (step: SetupStep) => void;
  className?: string;
}

const stateLabel = {
  done: 'เสร็จแล้ว',
  current: 'ทำขั้นนี้ต่อ',
  locked: 'รอขั้นก่อนหน้า'
};

export const SetupGuide: React.FC<SetupGuideProps> = ({
  progress,
  onNavigate,
  onAction,
  className = ''
}) => {
  const [expanded, setExpanded] = useState(false);
  const stepsListId = useId();
  const currentStep = progress.currentStep;

  if (!currentStep) return null;

  const totalSteps = progress.steps.length;
  const currentIndex = progress.steps.findIndex((step) => step.id === currentStep.id);
  const stepNumber = currentIndex >= 0 ? currentIndex + 1 : 1;
  const completedCount = progress.steps.filter((step) => step.state === 'done').length;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  const handlePrimaryAction = () => {
    if (onAction) {
      onAction(currentStep);
      return;
    }
    onNavigate(currentStep.targetTab);
  };

  return (
    <section
      className={`rounded-2xl border border-bark/12 bg-paper px-4 py-3.5 shadow-[0_1px_2px_rgba(54,36,15,0.06)] ${className}`}
      id="setup-guide"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-sm font-bold text-ink">
            <span className="tabular-nums">
              เริ่มใช้งาน (ขั้นที่ {stepNumber}/{totalSteps}):
            </span>
            <span className="text-bark2 underline decoration-copper/60 decoration-2 underline-offset-4">
              {currentStep.label}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="ความคืบหน้าการเริ่มใช้งาน"
            aria-valuemin={0}
            aria-valuemax={totalSteps}
            aria-valuenow={completedCount}
            className="h-1.5 w-full overflow-hidden rounded-full bg-panel"
          >
            <div
              className="h-full rounded-full bg-copper transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-controls={stepsListId}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-bark/15 bg-cream px-3 text-xs font-semibold text-muted transition-colors duration-150 ease-out hover:bg-panel hover:text-ink disabled:cursor-not-allowed"
          >
            <span>{expanded ? 'ซ่อนขั้นตอน' : 'ดูทุกขั้นตอน'}</span>
            {expanded ? (
              <ChevronUp className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handlePrimaryAction}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-copper px-3.5 text-xs font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed"
          >
            <span>{currentStep.ctaLabel}</span>
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {expanded && (
        <ol
          id={stepsListId}
          className="mt-3 divide-y divide-bark/8 border-t border-bark/10 pt-2"
        >
          {progress.steps.map((step, index) => {
            const isDone = step.state === 'done';
            const isCurrent = step.state === 'current';
            const Icon = isDone ? CheckCircle2 : isCurrent ? Circle : LockKeyhole;
            const cleanDescription = step.description.replace(/WAC/g, 'ต้นทุนเฉลี่ย');

            return (
              <li
                key={step.id}
                className={`flex items-start justify-between gap-3 py-2.5 first:pt-1 last:pb-0 ${
                  isCurrent ? 'rounded-xl bg-panel/60 px-2.5 -mx-2.5' : ''
                }`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <Icon
                    className={`mt-0.5 size-4 shrink-0 ${
                      isDone ? 'text-moss' : isCurrent ? 'text-copper' : 'text-bark/30'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-bold ${
                        isCurrent || isDone ? 'text-ink' : 'text-muted'
                      }`}
                    >
                      <span className="mr-1.5 font-mono tabular-nums text-muted">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {cleanDescription}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isCurrent
                      ? 'bg-copper text-white'
                      : isDone
                        ? 'bg-moss/20 text-bark'
                        : 'bg-panel text-muted'
                  }`}
                >
                  {stateLabel[step.state]}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
