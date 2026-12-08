import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import PasswordInput from './PasswordInput';

describe('PasswordInput', () => {
  it('masks the value until the eye button is pressed', () => {
    render(<PasswordInput value="Secret123" onChange={() => {}} placeholder="Password" />);

    const input = screen.getByPlaceholderText('Password');
    expect(input).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(input).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: /hide password/i }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('forwards the ref to the underlying input', () => {
    const ref = React.createRef();
    render(<PasswordInput ref={ref} value="" onChange={() => {}} />);

    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });
});
