import { useState } from 'react';
import { Button, Callout, Icon, RollingText, Timer } from 'formafui/react';

const next = { waiting: 'leaving', leaving: 'waiting', sent: 'waiting' } as const;
const labels = { waiting: 'Send', leaving: 'Undo', sent: 'New' };

export default function Example() {
  const [step, setStep] = useState<keyof typeof next>('waiting');
  return (
    <div style={{ inlineSize: '26rem', maxInlineSize: '100%' }}>
      <Callout
        aria-label="Newsletter"
        layout="inline"
        icon={<Icon name="send" />}
        heading="Newsletter for 1,204 readers"
        actions={
          <Button
            size="sm"
            variant="secondary"
            style={{ minInlineSize: '4.5rem' }}
            onClick={() => setStep(next[step])}
          >
            <RollingText>{labels[step]}</RollingText>
          </Button>
        }
      >
        {step === 'sent' ? (
          'Sent. The first replies come here.'
        ) : (
          <>
            Leaves in{' '}
            <Timer
              // Another key is a fresh timer.
              key={step}
              layout="inline"
              aria-label="Time to undo"
              duration={10}
              defaultRunning={step === 'leaving'}
              onDone={() => setStep('sent')}
            />
          </>
        )}
      </Callout>
    </div>
  );
}
