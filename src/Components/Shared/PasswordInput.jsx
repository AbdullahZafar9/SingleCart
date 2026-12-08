import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Password field with an accessible show/hide toggle.
 * Shared by the admin, retailer, and password-reset screens so the
 * behaviour stays identical everywhere.
 */
const PasswordInput = forwardRef(function PasswordInput(
  {
    value,
    onChange,
    placeholder,
    autoComplete = 'current-password',
    required = false,
    autoFocus = false,
    disabled = false,
    name,
    id,
    className = 'form-input'
  },
  ref
) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password-field">
      <input
        ref={ref}
        type={visible ? 'text' : 'password'}
        id={id}
        name={name}
        className={className}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        autoFocus={autoFocus}
        disabled={disabled}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
        disabled={disabled}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
});

export default PasswordInput;
