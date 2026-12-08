// CRA loads this automatically before every test file.
import '@testing-library/jest-dom';
import { TextDecoder, TextEncoder } from 'util';

// React Router v7 relies on these Web APIs, which Jest's jsdom (16) lacks.
if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = TextEncoder;
}
if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = TextDecoder;
}
