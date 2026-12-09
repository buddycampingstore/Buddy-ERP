import React from 'react';
import { ArrowRight, CheckCircle2, Circle, LockKeyhole } from 'lucide-react';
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
  const currentStep = progress.currentStep;

  if (!currentStep) return null;

  const handlePrimaryAction = () => {
    if (onAction) {
      onAction(currentStep);
      return;
    }
    onNavigate(currentStep.targetTab);
  };

  return (
    <section
      className={`space-y-4 rounded-2xl border border-bark/12 bg-paper p-4 shadow-xs md:p-5 ${className}`}
      id="setup-guide"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-sm font-bold text-ink">เริ่มใช้งานตามลำดับนี้</h2>
          <p className="mt-1 text-xs text-muted">
            สร้างข้อมูลสินค้าให้ครบก่อนรับเข้าและเปิดบิลขาย
          </p>
        </div>
        <button
          type="button"
          onClick={handlePrimaryAction}
          className="flex min-h-11 self-start items-center gap-1.5 rounded-xl bg-copper px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-bark2"
        >
          <span>{currentStep.ctaLabel}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
        {progress.steps.map((step, index) => {
          const isDone = step.state === 'done';
          const isCurrent = step.state === 'current';
          const Icon = isDone ? CheckCircle2 : isCurrent ? Circle : LockKeyhole;

          return (
            <div
              key={step.id}
              className={`min-h-24 rounded-xl border p-3.5 text-left transition-colors ${
                isCurrent
                  ? 'border-copper/45 bg-panel/80'
                  : isDone
                    ? 'border-bark/10 bg-cream'
                    : 'border-bark/8 bg-paper text-muted/75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold tabular-nums text-muted">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <Icon
                  className={`size-4 ${
                    isDone ? 'text-moss' : isCurrent ? 'text-copper' : 'text-bark/25'
                  }`}
                  aria-hidden="true"
                />
              </div>
              <div className="mt-2">
                <p className={`text-xs font-bold ${isCurrent || isDone ? 'text-ink' : 'text-muted/80'}`}>
                  {step.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {step.description}
                </p>
                <span
                  className={`mt-2.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isCurrent
                      ? 'bg-copper text-white'
                      : isDone
                        ? 'bg-moss/20 text-bark'
                        : 'bg-panel text-muted'
                  }`}
                >
                  {stateLabel[step.state]}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
