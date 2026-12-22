import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { OTPInput, REGEXP_ONLY_DIGITS } from 'input-otp';
import './PinInput.css';

/**
 * @example
 * <PinInput value={pin} onChange={setPin} onComplete={submitPin} secure />
 */
const PinInput = forwardRef(function PinInput(
  {
    length = 4,
    value = '',
    onChange,
    onComplete,
    secure = true,
    error = false,
    autoFocus = false,
    disabled = false,
    ariaLabel = 'PIN',
    autoComplete = 'one-time-code',
  },
  ref
) {
  const rootRef = useRef(null);
  const lastCompletedValueRef = useRef('');
  const normalizedValue = String(value || '').replace(/\D/g, '').slice(0, length);

  useEffect(() => {
    if (normalizedValue.length < length) {
      lastCompletedValueRef.current = '';
    }
  }, [length, normalizedValue]);

  useImperativeHandle(ref, () => ({
    focus() {
      rootRef.current?.querySelector('input')?.focus();
    },
  }), []);

  const handleChange = (nextValue) => {
    const next = String(nextValue || '').replace(/\D/g, '').slice(0, length);
    onChange?.(next);

    if (next.length === length) {
      if (next !== lastCompletedValueRef.current) {
        lastCompletedValueRef.current = next;
        onComplete?.(next);
      }
      return;
    }

    lastCompletedValueRef.current = '';
  };

  return (
    <div ref={rootRef} className="kuku-pin-input-shell">
      <OTPInput
        aria-label={ariaLabel}
        aria-invalid={Boolean(error)}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        disabled={disabled}
        inputMode="numeric"
        maxLength={length}
        pattern={REGEXP_ONLY_DIGITS}
        value={normalizedValue}
        onChange={handleChange}
        containerClassName={`kuku-pin-input${error ? ' kuku-pin-input--error' : ''}`}
        render={({ slots }) => (
          <div className="kuku-pin-input__slots" aria-hidden="true">
            {slots.map((slot, index) => (
              <div
                key={index}
                className={[
                  'kuku-pin-input__slot',
                  slot.isActive && 'is-active',
                  slot.char && 'has-value',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {slot.char ? (secure ? '•' : slot.char) : null}
                {slot.hasFakeCaret ? (
                  <span className="kuku-pin-input__caret" aria-hidden="true">
                    <span className="kuku-pin-input__caret-bar" />
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      />
    </div>
  );
});

export default PinInput;
