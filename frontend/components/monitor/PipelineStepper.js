// File: frontend/components/monitor/PipelineStepper.js

export default function PipelineStepper({ status, isStuck, errorStage }) {
  const getFailedStepIndex = (stage) => {
    if (!stage) return 1;
    if (stage.startsWith('MIDDLEWARE_')) return 0;
    if (stage.startsWith('WORKER_')) return 1;
    if (stage.startsWith('INDEXER_')) return 2;
    return 1;
  };

  const failedIdx = status === 'FAILED' ? getFailedStepIndex(errorStage) : -1;

  let step0 = { key: 'queued', label: 'Antrean', done: false, active: false, failed: false };
  let step1 = { key: 'submitted', label: 'Eksekusi', done: false, active: false, failed: false };
  let step2 = { key: 'confirmed', label: 'On-Chain', done: false, active: false, failed: false };

  if (status === 'CONFIRMED') {
    step0.done = true;
    step1.done = true;
    step2.done = true;
  } else if (status === 'SUBMITTED') {
    step0.done = true;
    step1.active = true;
  } else if (status === 'QUEUED') {
    step0.active = true;
  } else if (status === 'FAILED') {
    if (failedIdx === 0) {
      step0.failed = true;
    } else if (failedIdx === 1) {
      step0.done = true;
      step1.failed = true;
    } else if (failedIdx === 2) {
      step0.done = true;
      step1.done = true;
      step2.failed = true;
    } else {
      step0.done = true;
      step1.failed = true;
    }
  }

  const steps = [step0, step1, step2];

  // Connecting lines status
  const getLineClass = (idx) => {
    if (idx === 0) {
      if (step1.failed) return 'bg-red-400';
      if (step1.done) return 'bg-emerald-500';
      if (step1.active) {
        return isStuck ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500';
      }
      if (step0.active) {
        return isStuck ? 'bg-amber-400 animate-pulse' : 'bg-blue-400 animate-pulse';
      }
      return 'bg-gray-300 dark:bg-gray-700';
    }
    if (idx === 1) {
      if (step2.failed) return 'bg-red-400';
      if (step2.done) return 'bg-emerald-500';
      if (step1.active) {
        return isStuck ? 'bg-amber-400 animate-pulse' : 'bg-blue-400 animate-pulse';
      }
      return 'bg-gray-300 dark:bg-gray-700';
    }
    return 'bg-gray-300 dark:bg-gray-700';
  };

  return (
    <div
      className="inline-flex items-center space-x-1"
      title={`Pipeline: ${status}${isStuck ? ' (STUCK)' : ''}${errorStage ? ` (${errorStage})` : ''}`}
    >
      {steps.map((step, idx) => {
        let dotColor = 'bg-gray-300 dark:bg-gray-600 text-transparent';
        let ringEffect = '';

        if (step.failed) {
          dotColor = 'bg-red-500 text-white';
          ringEffect = 'ring-2 ring-red-400/50';
        } else if (step.done) {
          dotColor = 'bg-emerald-500 text-white';
        } else if (step.active) {
          if (isStuck) {
            dotColor = 'bg-amber-500 text-white animate-pulse';
            ringEffect = 'ring-2 ring-amber-400/50';
          } else {
            dotColor = 'bg-blue-500 text-white animate-pulse';
            ringEffect = 'ring-2 ring-blue-400/50';
          }
        }

        return (
          <div key={step.key} className="flex items-center">
            {/* Step Dot */}
            <div
              className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-bold transition-all duration-300 ${dotColor} ${ringEffect}`}
              title={`${step.label}: ${
                step.failed
                  ? 'Gagal'
                  : step.done
                  ? 'Selesai'
                  : step.active
                  ? isStuck
                    ? 'Macet (Stuck)'
                    : 'Diproses'
                  : 'Menunggu'
              }`}
            >
              {step.done && '✓'}
              {step.failed && '×'}
              {step.active && !step.done && !step.failed && '•'}
            </div>

            {/* Connecting line */}
            {idx < 2 && (
              <div
                className={`w-3.5 sm:w-4 h-0.5 mx-0.5 transition-all duration-300 ${getLineClass(idx)}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
