import { describe, expect, it } from 'vitest';
import { isRegistrationOpenAt, REGISTRATION_PERIOD_START, REGISTRATION_PERIOD_END } from './registrationPeriod';

describe('registrationPeriod', () => {
  const start = new Date(REGISTRATION_PERIOD_START);
  const end = new Date(REGISTRATION_PERIOD_END);

  it('retorna false antes do início do período', () => {
    const beforeStart = new Date(start.getTime() - 1000 * 60 * 60 * 24); // 1 dia antes
    expect(isRegistrationOpenAt(beforeStart)).toBe(false);
  });

  it('retorna true no início exato do período', () => {
    expect(isRegistrationOpenAt(start)).toBe(true);
  });

  it('retorna true durante o período', () => {
    const during = new Date(start.getTime() + 1000 * 60 * 60 * 12); // 12 horas depois do início
    expect(isRegistrationOpenAt(during)).toBe(true);
  });

  it('retorna true no fim exato do período (23:59:59)', () => {
    expect(isRegistrationOpenAt(end)).toBe(true);
  });

  it('retorna false após o fim do período', () => {
    const afterEnd = new Date(end.getTime() + 1000); // 1 segundo depois
    expect(isRegistrationOpenAt(afterEnd)).toBe(false);
  });

  it('período correto: 05/01/2027 a 10/01/2027', () => {
    expect(start.getFullYear()).toBe(2027);
    expect(start.getMonth()).toBe(0); // Janeiro = 0
    expect(start.getDate()).toBe(5);

    expect(end.getFullYear()).toBe(2027);
    expect(end.getMonth()).toBe(0);
    expect(end.getDate()).toBe(10);
    expect(end.getHours()).toBe(23);
    expect(end.getMinutes()).toBe(59);
    expect(end.getSeconds()).toBe(59);
  });
});