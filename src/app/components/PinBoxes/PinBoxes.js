import React, { forwardRef } from 'react';
import PinInput from '../PinInput/PinInput';

const PinBoxes = forwardRef(function PinBoxes(
  { value, onChange, disabled = false, length = 4, onComplete, error = false },
  ref
) {
  return (
    <fieldset className="kuku-pin-boxes-fieldset" disabled={disabled}>
      <PinInput
        ref={ref}
        value={value}
        onChange={onChange}
        onComplete={onComplete}
        length={length}
        secure
        error={error}
      />
    </fieldset>
  );
});

export default PinBoxes;
