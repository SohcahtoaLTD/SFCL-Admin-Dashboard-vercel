import { describe, expect, it } from 'vitest';
import { csvEscape } from './csv';

describe('csvEscape', () => {
  it('neutralizes spreadsheet formula prefixes in string values', () => {
    expect(csvEscape('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(csvEscape('+HYPERLINK("https://evil.example","click")')).toBe(
      '"\'+HYPERLINK(""https://evil.example"",""click"")"',
    );
    expect(csvEscape('-2+3')).toBe("'-2+3");
    expect(csvEscape('@SUM(1+1)')).toBe("'@SUM(1+1)");
    expect(csvEscape('\t=1+1')).toBe("'\t=1+1");
    expect(csvEscape('\r=1+1')).toBe('"\'\r=1+1"');
  });

  it('preserves safe strings and finite numbers', () => {
    expect(csvEscape('Mary Olabode')).toBe('Mary Olabode');
    expect(csvEscape('Doe, Jane')).toBe('"Doe, Jane"');
    expect(csvEscape(200000)).toBe('200000');
    expect(csvEscape(-500)).toBe('-500');
    expect(csvEscape(Number.NaN)).toBe('');
  });
});
